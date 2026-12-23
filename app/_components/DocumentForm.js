"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Image as ImageIcon } from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";
import FormInput from "@/app/_components/FormInput";
import MediaLibraryPickerModal from "@/app/_components/MediaLibraryPickerModal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import UrlLinkPreviewModal, {
  extractCleanHttpUrl,
} from "@/app/_components/UrlLinkPreviewModal";
import { createDocument } from "@/app/_lib/action";
import { formatMediaFileSize } from "@/app/_lib/media-url";

const DOCUMENT_TYPES = [
  { value: "PROPERTY_DOCUMENT", label: "Property Document" },
  { value: "LEASE_AGREEMENT", label: "Lease Agreement" },
  { value: "INSPECTION_REPORT", label: "Inspection Report" },
  { value: "MAINTENANCE_DOCUMENT", label: "Maintenance Document" },
  { value: "COMPLIANCE_DOCUMENT", label: "Compliance Document" },
  { value: "RECEIPT", label: "Receipt" },
  { value: "IDENTITY_DOCUMENT", label: "Identity Document" },
  { value: "OTHER", label: "Other" },
];

const MIME_TYPE_OPTIONS = [
  { value: "", label: "Auto / Not specified" },
  { value: "application/pdf", label: "PDF (application/pdf)" },
  { value: "video/url", label: "Video Link (video/url)" },
  { value: "video/mp4", label: "MP4 Video (video/mp4)" },
  { value: "image/jpeg", label: "JPEG Image (image/jpeg)" },
  { value: "image/png", label: "PNG Image (image/png)" },
  { value: "image/webp", label: "WebP Image (image/webp)" },
  { value: "application/msword", label: "Word Document (.doc)" },
  {
    value: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    label: "Word Document (.docx)",
  },
  { value: "text/plain", label: "Plain Text (text/plain)" },
];

function inferMimeTypeFromUrl(rawUrl) {
  const cleanUrl = extractCleanHttpUrl(rawUrl);
  if (!cleanUrl) return "";
  try {
    const parsed = new URL(cleanUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const baseHost = host.replace(/^(?:www|m)\./, "");
    if (
      baseHost === "youtu.be" ||
      baseHost === "youtube.com" ||
      baseHost === "youtube-nocookie.com" ||
      baseHost === "vimeo.com" ||
      host === "player.vimeo.com" ||
      baseHost === "instagram.com" ||
      baseHost === "instagr.am" ||
      baseHost === "tiktok.com" ||
      host.endsWith(".tiktok.com") ||
      baseHost === "facebook.com" ||
      host.endsWith(".facebook.com") ||
      baseHost === "fb.watch" ||
      baseHost === "x.com" ||
      baseHost === "twitter.com" ||
      baseHost === "dailymotion.com" ||
      baseHost === "dai.ly" ||
      baseHost === "loom.com" ||
      baseHost === "streamable.com" ||
      baseHost === "snapchat.com" ||
      host.endsWith(".snapchat.com") ||
      baseHost === "threads.net" ||
      baseHost === "threads.com" ||
      baseHost === "twitch.tv" ||
      host.endsWith(".twitch.tv")
    ) {
      return "video/url";
    }
    if (/\.(mp4|webm|mov|m4v)$/.test(path)) return "video/mp4";
    if (/\.pdf$/.test(path)) return "application/pdf";
    if (/\.jpe?g$/.test(path)) return "image/jpeg";
    if (/\.png$/.test(path)) return "image/png";
    if (/\.webp$/.test(path)) return "image/webp";
    if (/\.doc$/.test(path)) return "application/msword";
    if (/\.docx$/.test(path)) {
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    }
    if (/\.txt$/.test(path)) return "text/plain";
  } catch {
    return "";
  }
  return "";
}

const inputClass = (hasError) =>
  `rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink ${
    hasError ? "border-error" : "border-line"
  }`;

const selectClass =
  "rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink border-line";

export default function DocumentForm({
  properties = [],
  organizations = [],
  defaultPropertyId = "",
  organizationId = "",
  defaultReturnTo = "",
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawReturnTo = defaultReturnTo || searchParams?.get("returnTo") || "";
  const backHref =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo
      : "/dashboard/property-owner/documents";

  const propertiesList = Array.isArray(properties) ? properties : [];
  const organizationsList = Array.isArray(organizations) ? organizations : [];
  const [isPending, setIsPending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: {
      name: "",
      type: "PROPERTY_DOCUMENT",
      url: "",
      propertyId: defaultPropertyId || "",
      organizationId: organizationId || "",
      mimeType: "",
      fileSize: "",
    },
  });

  const onSubmit = (data) => {
    if (isPending) return;

    const cleanUrl = extractCleanHttpUrl(data.url);
    if (!cleanUrl) {
      toast.error("Please enter a valid HTTP or HTTPS document URL.");
      return;
    }

    const docType = String(data.type || "PROPERTY_DOCUMENT").trim().toUpperCase();
    const resolvedOrgId = String(data.organizationId || organizationId || "").trim();
    const resolvedMime =
      String(data.mimeType || "").trim() || inferMimeTypeFromUrl(cleanUrl);
    const hasFileSize =
      data.fileSize !== "" &&
      data.fileSize !== null &&
      data.fileSize !== undefined &&
      Number.isFinite(Number(data.fileSize)) &&
      Number(data.fileSize) >= 0;

    const payload = {
      name: String(data.name || "").trim(),
      type: docType,
      url: cleanUrl,
      ...(data.propertyId ? { propertyId: String(data.propertyId).trim() } : {}),
      ...(resolvedOrgId ? { organizationId: resolvedOrgId } : {}),
      ...(hasFileSize ? { fileSize: Number(data.fileSize) } : {}),
      ...(resolvedMime ? { mimeType: resolvedMime } : {}),
    };

    const displayType =
      DOCUMENT_TYPES.find((t) => t.value === docType)?.label || docType;
    const matchedProp = payload.propertyId
      ? propertiesList.find(
          (p) => String(p.id || p._id) === String(payload.propertyId)
        )
      : null;
    const propertyName = matchedProp
      ? matchedProp.name || matchedProp.property_name || "Property"
      : "Organization-wide";
    const matchedOrg = payload.organizationId
      ? organizationsList.find(
          (o) => String(o.id || o._id) === String(payload.organizationId)
        )
      : null;
    const orgName = matchedOrg?.name || (payload.organizationId ? "Selected organization" : "");

    setPendingSubmission({
      payload,
      displayType,
      propertyName,
      orgName,
    });
  };

  const confirmCreateDocument = () => {
    if (!pendingSubmission?.payload || isPending) return;

    setIsPending(true);
    toast.promise(createDocument(pendingSubmission.payload), {
      loading: "Saving document...",
      success: (res) => {
        setIsPending(false);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to save document.");
        }
        setPendingSubmission(null);
        reset();
        router.refresh();
        setTimeout(() => {
          router.push(backHref);
        }, 600);
        return res?.message || "Document saved successfully!";
      },
      error: (err) => {
        setIsPending(false);
        return err?.message || "Failed to save document.";
      },
    });
  };

  const currentMimeType = watch("mimeType");
  const mimeOptions =
    currentMimeType && !MIME_TYPE_OPTIONS.some((m) => m.value === currentMimeType)
      ? [{ value: currentMimeType, label: currentMimeType }, ...MIME_TYPE_OPTIONS]
      : MIME_TYPE_OPTIONS;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
      <AdminHeader title="Add Document" backHref={backHref} />

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
        <header className="flex flex-col items-center justify-center text-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
            Add New Document
          </h1>
          <p className="font-mono text-sm text-mute">
            Store and organize leases, deeds, inspection reports, receipts, video links, and other property records using a URL link.
          </p>
        </header>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
        >
          <div className="flex flex-col gap-6">
            <p className="text-base font-semibold text-ink border-b border-line pb-3">
              Document Details
            </p>

            <FormInput label="Document Name *" id="name">
              <input
                {...register("name", {
                  required: "Document name is required",
                })}
                type="text"
                id="name"
                placeholder="e.g. Unit 2B Lease Agreement 2026"
                className={inputClass(errors.name)}
              />
              {errors.name && (
                <span className="-mt-2 text-xs text-error">
                  {errors.name.message}
                </span>
              )}
            </FormInput>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormInput label="Document Type" id="type">
                <select
                  {...register("type")}
                  id="type"
                  className={selectClass}
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </FormInput>

              {propertiesList.length > 0 && (
                <FormInput label="Linked Property (Optional)" id="propertyId">
                  <select
                    {...register("propertyId")}
                    id="propertyId"
                    className={selectClass}
                  >
                    <option value="">Organization-wide</option>
                    {propertiesList.map((p) => (
                      <option key={p.id || p._id} value={p.id || p._id}>
                        {p.name || p.property_name || "Property"}
                      </option>
                    ))}
                  </select>
                </FormInput>
              )}
            </div>

            {organizationsList.length > 0 ? (
              <FormInput label="Organization (Optional)" id="organizationId">
                <select
                  {...register("organizationId")}
                  id="organizationId"
                  className={selectClass}
                >
                  <option value="">No specific organization</option>
                  {organizationsList.map((org) => {
                    const oid = String(org.id || org._id);
                    return (
                      <option key={oid} value={oid}>
                        {org.name || oid}
                      </option>
                    );
                  })}
                </select>
              </FormInput>
            ) : (
              <input type="hidden" {...register("organizationId")} />
            )}

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="url" className="text-sm font-medium text-ink">
                  Document URL *
                </label>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Choose from Media Library
                </button>
              </div>
              <input
                {...register("url", {
                  required: "Document URL is required",
                  onChange: (event) => {
                    const inferred = inferMimeTypeFromUrl(event.target.value);
                    if (inferred && !watch("mimeType")) {
                      setValue("mimeType", inferred, { shouldDirty: true });
                    }
                  },
                })}
                type="url"
                id="url"
                placeholder="https://storage.example.com/documents/lease.pdf or https://youtube.com/..."
                className={`font-mono ${inputClass(errors.url)}`}
              />
              {errors.url && (
                <span className="text-xs text-error">
                  {errors.url.message}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormInput label="MIME Type (Optional)" id="mimeType">
                <select
                  {...register("mimeType")}
                  id="mimeType"
                  className={selectClass}
                >
                  {mimeOptions.map((m) => (
                    <option key={m.value || "auto"} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </FormInput>

              <FormInput label="File Size (bytes, optional)" id="fileSize">
                <input
                  {...register("fileSize", {
                    min: { value: 0, message: "File size must be 0 or greater" },
                  })}
                  type="number"
                  min="0"
                  step="1"
                  id="fileSize"
                  placeholder="e.g. 245760"
                  className={`font-mono ${inputClass(errors.fileSize)}`}
                />
                {errors.fileSize && (
                  <span className="-mt-2 text-xs text-error">
                    {errors.fileSize.message}
                  </span>
                )}
              </FormInput>
            </div>

            <MediaLibraryPickerModal
              open={pickerOpen}
              onClose={() => setPickerOpen(false)}
              accept="all"
              title="Choose File from Media Library"
              onSelect={(item) => {
                setValue("url", item.url || "", { shouldDirty: true });
                if (item.fileName && !watch("name")) {
                  setValue("name", item.fileName, { shouldDirty: true });
                }
                if (item.mimeType) {
                  setValue("mimeType", item.mimeType, { shouldDirty: true });
                }
                if (item.fileSize != null && Number.isFinite(Number(item.fileSize))) {
                  setValue("fileSize", String(item.fileSize), { shouldDirty: true });
                }
                toast.success("Selected from Media Library");
              }}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-line pt-6">
            <Link
              href={backHref}
              className="w-full sm:w-auto text-center rounded-lg border border-line px-6 py-3 font-mono text-sm font-medium text-ink hover:bg-canvas transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isPending}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-8 py-3 font-mono text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isPending ? (
                <SpinnerMini />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isPending ? "Saving..." : "Save Document"}</span>
            </button>
          </div>
        </form>
      </main>

      <UrlLinkPreviewModal
        open={Boolean(pendingSubmission)}
        onClose={() => {
          if (!isPending) setPendingSubmission(null);
        }}
        onContinue={confirmCreateDocument}
        url={pendingSubmission?.payload?.url || ""}
        title="Preview Document Link"
        subtitle="Review the document link preview before saving."
        metadata={[
          { label: "Name", value: pendingSubmission?.payload?.name || "" },
          { label: "Type", value: pendingSubmission?.displayType || "" },
          { label: "Property", value: pendingSubmission?.propertyName || "" },
          ...(pendingSubmission?.orgName
            ? [{ label: "Organization", value: pendingSubmission.orgName }]
            : []),
          ...(pendingSubmission?.payload?.mimeType
            ? [{ label: "MIME Type", value: pendingSubmission.payload.mimeType }]
            : []),
          ...(pendingSubmission?.payload?.fileSize !== undefined
            ? [
                {
                  label: "File Size",
                  value: formatMediaFileSize(pendingSubmission.payload.fileSize),
                },
              ]
            : []),
        ]}
        isSubmitting={isPending}
        continueLabel="Continue"
        submittingLabel="Uploading..."
      />
    </div>
  );
}
