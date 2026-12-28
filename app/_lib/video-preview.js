export function parseVideoUrl(rawUrl) {
  const input = String(rawUrl || "").trim();
  if (!input) {
    return {
      isValid: false,
      url: "",
      provider: "",
      embedUrl: "",
      isDirectVideo: false,
    };
  }

  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return {
      isValid: false,
      url: input,
      provider: "",
      embedUrl: "",
      isDirectVideo: false,
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      isValid: false,
      url: input,
      provider: "",
      embedUrl: "",
      isDirectVideo: false,
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const path = parsed.pathname;

  // YouTube
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    let id = parsed.searchParams.get("v") || "";
    if (!id) {
      const match = path.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
      if (match) id = match[1];
    }
    if (id) {
      return {
        isValid: true,
        url: input,
        provider: "youtube",
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}`,
        isDirectVideo: false,
      };
    }
  }
  if (host === "youtu.be") {
    const id = path.split("/").filter(Boolean)[0] || "";
    if (id) {
      return {
        isValid: true,
        url: input,
        provider: "youtube",
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}`,
        isDirectVideo: false,
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = path.match(/\/(?:video\/)?(\d+)/);
    if (match) {
      return {
        isValid: true,
        url: input,
        provider: "vimeo",
        embedUrl: `https://player.vimeo.com/video/${encodeURIComponent(match[1])}`,
        isDirectVideo: false,
      };
    }
  }

  // TikTok
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    const match = path.match(/\/video\/(\d+)/);
    if (match) {
      return {
        isValid: true,
        url: input,
        provider: "tiktok",
        embedUrl: `https://www.tiktok.com/embed/v2/${encodeURIComponent(match[1])}`,
        isDirectVideo: false,
      };
    }
  }

  // Instagram
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const match = path.match(/^\/(reel|p|tv)\/([^/?#]+)/i);
    if (match) {
      return {
        isValid: true,
        url: input,
        provider: "instagram",
        embedUrl: `https://www.instagram.com/${match[1].toLowerCase()}/${encodeURIComponent(match[2])}/embed`,
        isDirectVideo: false,
      };
    }
  }

  // Direct video file
  if (/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(path)) {
    return {
      isValid: true,
      url: input,
      provider: "direct",
      embedUrl: "",
      isDirectVideo: true,
    };
  }

  // Generic external video link
  return {
    isValid: true,
    url: input,
    provider: "external",
    embedUrl: "",
    isDirectVideo: false,
  };
}
