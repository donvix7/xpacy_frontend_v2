import { compressImages } from "./image-compression";

const SKIP_IMAGE_TYPES = new Set(["image/svg+xml", "image/gif"]);

const VIDEO_MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
];

export function formatCompressionSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "0 B";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function makeEvenDimension(value) {
  const rounded = Math.max(2, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

function replaceExtension(fileName, ext) {
  const base = String(fileName || "media")
    .replace(/\.[^.]+$/, "")
    .trim();
  return `${base || "media"}.${ext}`;
}

/**
 * Compresses an image File client-side while preserving filename and falling back
 * to the original file if compression offers no size reduction or fails.
 */
export async function compressImageFile(file, options = {}) {
  if (!file || typeof window === "undefined") return file;
  const mime = String(file.type || "").toLowerCase();
  if (!mime.startsWith("image/") || SKIP_IMAGE_TYPES.has(mime)) {
    return file;
  }

  try {
    const compressed = await compressImages(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      ...options,
    });

    if (!compressed || compressed.size >= file.size) {
      return file;
    }

    if (compressed instanceof File && compressed.name) {
      return compressed;
    }

    return new File([compressed], file.name || "image.jpg", {
      type: compressed.type || file.type || "image/jpeg",
      lastModified: Date.now(),
    });
  } catch (error) {
    console.warn("Image compression skipped:", error);
    return file;
  }
}

/**
 * Compresses a video File client-side using Canvas + MediaRecorder downscaling.
 * Falls back cleanly to the original file when unsupported, small, too long, or larger after encode.
 */
export async function compressVideoFile(file, options = {}) {
  const {
    maxWidth = 1280,
    maxHeight = 720,
    videoBitsPerSecond = 1_500_000,
    audioBitsPerSecond = 96_000,
    skipBelowBytes = 2 * 1024 * 1024,
    maxDurationSeconds = 180,
    fps = 30,
    onProgress,
  } = options;

  if (
    !file ||
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof MediaRecorder === "undefined"
  ) {
    return file;
  }

  const mime = String(file.type || "").toLowerCase();
  if (!mime.startsWith("video/") || file.size <= skipBelowBytes) {
    return file;
  }

  if (typeof HTMLCanvasElement?.prototype?.captureStream !== "function") {
    return file;
  }

  const supportedMime = VIDEO_MIME_CANDIDATES.find((candidate) => {
    try {
      return MediaRecorder.isTypeSupported(candidate);
    } catch {
      return false;
    }
  });

  if (!supportedMime) {
    return file;
  }

  return new Promise((resolve) => {
    let settled = false;
    let rafId = null;
    let safetyTimer = null;
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    const streamsToStop = [];

    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";

    const cleanup = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        // ignore cleanup errors
      }
      for (const stream of streamsToStop) {
        try {
          stream.getTracks().forEach((track) => track.stop());
        } catch {
          // ignore
        }
      }
      URL.revokeObjectURL(objectUrl);
    };

    const finish = (resultFile) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(resultFile);
    };

    video.onerror = () => finish(file);

    video.onloadedmetadata = async () => {
      const duration = video.duration;
      const srcWidth = video.videoWidth;
      const srcHeight = video.videoHeight;

      if (
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > maxDurationSeconds ||
        !srcWidth ||
        !srcHeight
      ) {
        finish(file);
        return;
      }

      const scale = Math.min(1, maxWidth / srcWidth, maxHeight / srcHeight);
      const targetWidth = makeEvenDimension(srcWidth * scale);
      const targetHeight = makeEvenDimension(srcHeight * scale);

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        finish(file);
        return;
      }

      let canvasStream;
      try {
        canvasStream = canvas.captureStream(fps);
        streamsToStop.push(canvasStream);
      } catch {
        finish(file);
        return;
      }

      const tracks = [...canvasStream.getVideoTracks()];
      try {
        const videoStream =
          typeof video.captureStream === "function"
            ? video.captureStream()
            : typeof video.mozCaptureStream === "function"
              ? video.mozCaptureStream()
              : null;
        if (videoStream) {
          streamsToStop.push(videoStream);
          tracks.push(...videoStream.getAudioTracks());
        }
      } catch {
        // Audio track capture may be blocked or unavailable; continue with video only
      }

      const combinedStream = new MediaStream(tracks);
      let recorder;
      try {
        recorder = new MediaRecorder(combinedStream, {
          mimeType: supportedMime,
          videoBitsPerSecond,
          audioBitsPerSecond,
        });
      } catch {
        finish(file);
        return;
      }

      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => finish(file);

      recorder.onstop = () => {
        if (chunks.length === 0) {
          finish(file);
          return;
        }
        const cleanMime = supportedMime.split(";")[0] || "video/webm";
        const blob = new Blob(chunks, { type: cleanMime });
        if (blob.size <= 0 || blob.size >= file.size) {
          finish(file);
          return;
        }
        const ext = cleanMime.includes("mp4") ? "mp4" : "webm";
        const compressedFile = new File(
          [blob],
          replaceExtension(file.name, ext),
          { type: cleanMime, lastModified: Date.now() }
        );
        onProgress?.(100);
        finish(compressedFile);
      };

      // Guard against stalled playback/encoding
      safetyTimer = setTimeout(() => {
        try {
          if (recorder.state === "recording") recorder.stop();
          else finish(file);
        } catch {
          finish(file);
        }
      }, Math.ceil((duration + 15) * 1000));

      const drawFrame = () => {
        if (settled || video.ended || video.paused) return;
        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        if (duration > 0) {
          const pct = Math.min(99, Math.round((video.currentTime / duration) * 100));
          onProgress?.(pct);
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      video.onended = () => {
        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        try {
          if (recorder.state === "recording") {
            recorder.stop();
          } else {
            finish(file);
          }
        } catch {
          finish(file);
        }
      };

      try {
        recorder.start(250);
        await video.play();
        drawFrame();
      } catch {
        try {
          if (recorder.state === "recording") recorder.stop();
        } catch {
          // ignore
        }
        finish(file);
      }
    };

    video.src = objectUrl;
  });
}

/**
 * Compresses images and videos before upload and returns size reduction metadata.
 * Non-media files (PDF, DOCX, etc.) pass through unchanged.
 */
export async function compressMediaFile(file, options = {}) {
  if (!file) {
    return {
      file,
      originalSize: 0,
      compressedSize: 0,
      compressed: false,
      savedPercent: 0,
    };
  }

  const mime = String(file.type || "").toLowerCase();
  let resultFile = file;

  if (mime.startsWith("image/")) {
    resultFile = await compressImageFile(file, options.imageOptions);
  } else if (mime.startsWith("video/")) {
    resultFile = await compressVideoFile(file, {
      ...options.videoOptions,
      onProgress: options.onProgress,
    });
  }

  const originalSize = Number(file.size) || 0;
  const compressedSize = Number(resultFile?.size) || originalSize;
  const compressed = compressedSize < originalSize;
  const savedPercent =
    compressed && originalSize > 0
      ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
      : 0;

  return {
    file: resultFile,
    originalSize,
    compressedSize,
    compressed,
    savedPercent,
  };
}
