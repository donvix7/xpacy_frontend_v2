"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
    Save,
    AlertCircle,
    Eye,
    EyeOff,
    Hash,
    Type,
    Image as ImageIcon,
    FileText,
    ArrowLeft,
    Quote,
    Link2,
    Upload,
    X,
} from "lucide-react";
import SpinnerMini from "../SpinnerMini";
import MediaLibraryPickerModal from "../MediaLibraryPickerModal";
import { createBlog, updateBlog, uploadMediaFile } from "../../_lib/action";
import {
    compressMediaFile,
    formatCompressionSize,
} from "../../_lib/media-compression";
import { buildAutoSlug, randomAlphaNum } from "../../_lib/slug";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function slugify(v = "") {
    return v
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
}

function Field({ label, required, hint, error, children, htmlFor }) {
    return (
        <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label
                    htmlFor={htmlFor}
                    className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-600 dark:text-slate-300"
                >
                    {label}
                    {required && <span className="ml-0.5 text-red-500">*</span>}
                </label>
                {hint && (
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400">{hint}</span>
                )}
            </div>
            {children}
            {error && (
                <p className="mt-1 flex items-center gap-1 text-[11.5px] text-red-600 dark:text-red-400">
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    {error}
                </p>
            )}
        </div>
    );
}

const inputBase =
    "w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[13px] text-slate-900 dark:text-white outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20";

/* -------------------------------------------------------------------------- */
/* Form                                                                       */
/* -------------------------------------------------------------------------- */
export default function BlogForm({ initialData = null, isEditMode = false }) {
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const [slugSuffix] = useState(() => randomAlphaNum(5));
    const [title, setTitle] = useState(initialData?.title ?? "");
    const [slug, setSlug] = useState(initialData?.slug ?? "");
    const [excerpt, setExcerpt] = useState(initialData?.excerpt ?? "");
    const [content, setContent] = useState(initialData?.content ?? "");
    const [coverImage, setCoverImage] = useState(
        initialData?.coverImage ?? ""
    );
    const [status, setStatus] = useState(
        initialData?.status ?? "DRAFT"
    );
    const [isCompressing, setIsCompressing] = useState(false);
    const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

    const [errors, setErrors] = useState({});

    /* ---- Auto-slug from title (always derived on create; preserved on edit) ---- */
    useEffect(() => {
        if (!isEditMode || !initialData?.slug) {
            setSlug(buildAutoSlug(title, slugSuffix));
        }
    }, [title, slugSuffix, isEditMode, initialData?.slug]);

    /* ---- Cover image upload ---- */
    const handleCoverChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsCompressing(true);
        try {
            const {
                file: compressed,
                originalSize,
                compressedSize,
                compressed: didCompress,
            } = await compressMediaFile(file);
            const fd = new FormData();
            fd.append("file", compressed);
            fd.append("kind", "IMAGE");
            const uploadRes = await uploadMediaFile(fd).catch(() => null);

            if (uploadRes?.success && uploadRes?.url) {
                setCoverImage(uploadRes.url);
                setCoverFile(null);
                toast.success(
                    didCompress
                        ? `Cover uploaded (${formatCompressionSize(originalSize)} → ${formatCompressionSize(compressedSize)})`
                        : "Cover image uploaded"
                );
            } else {
                const previewUrl = URL.createObjectURL(compressed);
                setCoverImage(previewUrl);
                setCoverFile(compressed);
                toast.success("Cover image ready");
            }
        } catch (err) {
            console.error("Compression error:", err);
            toast.error("Failed to process image");
        } finally {
            setIsCompressing(false);
        }
    };

    const [coverFile, setCoverFile] = useState(null);

    const removeCover = () => {
        setCoverImage("");
        setCoverFile(null);
        toast.success("Cover removed");
    };

    /* ---- Submit ---- */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrors({});

        /* Build JSON payload exactly as specified */
        const payload = {
            title,
            slug,
            excerpt,
            content,
            coverImage: coverFile ? undefined : coverImage || undefined,
            status,
        };

        /* If coverFile exists, we need multipart. Otherwise JSON. */
        const submit = async () => {
            try {
                let result;
                if (coverFile) {
                    const fd = new FormData();
                    fd.append("title", title);
                    fd.append("slug", slug);
                    fd.append("excerpt", excerpt);
                    fd.append("content", content);
                    fd.append("status", status);
                    fd.append("coverImage", coverFile);

                    result =
                        isEditMode && initialData?.id
                            ? await updateBlog(initialData.id, fd)
                            : await createBlog(fd);
                } else {
                    result =
                        isEditMode && initialData?.id
                            ? await updateBlog(initialData.id, payload)
                            : await createBlog(payload);
                }

                if (result?.error) {
                    if (typeof result.error === "string") {
                        toast.error(result.error);
                    } else {
                        toast.error("Please check the fields.");
                        setErrors(result.error);
                    }
                    return;
                }

                toast.success(
                    isEditMode
                        ? "Post updated successfully"
                        : status === "PUBLISHED"
                        ? "Post published"
                        : "Draft saved"
                );
                router.push("/dashboard/admin/blogs");
            } catch (err) {
                console.error("Submit error:", err);
                toast.error(err?.message ?? "Something went wrong.");
            }
        };

        startTransition(submit);
    };

    /* ---- Derived ---- */
    const isPublished = status === "PUBLISHED";
    const coverPreview = coverImage || "";

    /* ---- Render ---- */
    return (
        <form onSubmit={handleSubmit} className="mx-auto max-w-6xl pb-24">
            {/* ---------- Top bar ---------- */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => router.back()}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300 transition-colors hover:text-primary dark:hover:text-white"
                >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back
                </button>
                <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${
                        isPublished
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60"
                            : "bg-amber-50 text-amber-700 ring-1 ring-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60"
                    }`}
                >
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {isPublished ? "Published" : "Draft"}
                </span>
            </div>

            {/* ---------- Main grid ---------- */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-start">
                {/* =============================================== */}
                {/* LEFT — Writing area & actions (3 columns)        */}
                {/* =============================================== */}
                <div className="space-y-6 lg:col-span-3">
                    {/* Title */}
                    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
                        <Field
                            label="Title"
                            required
                            hint={`${title.length}/70`}
                            error={errors.title?.message}
                            htmlFor="title"
                        >
                            <input
                                id="title"
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                                placeholder="Give your story a compelling title…"
                                className={`${inputBase} !border-0 !bg-transparent !px-0 !py-1 !text-[22px] !font-semibold !ring-0 focus:!ring-0`}
                            />
                        </Field>
                    </div>

                    {/* Excerpt / Description */}
                    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
                        <Field
                            label="Excerpt"
                            hint={`${excerpt.length} chars`}
                            error={errors.excerpt?.message}
                            htmlFor="excerpt"
                        >
                            <textarea
                                id="excerpt"
                                value={excerpt}
                                onChange={(e) => setExcerpt(e.target.value)}
                                rows={2}
                                placeholder="A short summary shown in listings and social previews…"
                                className={`${inputBase} resize-none`}
                            />
                        </Field>
                    </div>

                    {/* Content */}
                    <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                        <header className="flex items-center gap-2 border-b border-line bg-soft/60 px-5 py-3 sm:px-6">
                            <FileText
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                            />
                            <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                                Content
                            </h2>
                            <span className="ml-auto text-[10.5px] text-slate-500 dark:text-slate-400">
                                HTML or Markdown
                            </span>
                        </header>
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            required
                            rows={20}
                            placeholder="Write your story…"
                            className="block w-full resize-y border-0 bg-card px-5 py-4 font-mono text-[13px] leading-relaxed text-slate-900 dark:text-white outline-none placeholder:text-slate-400 focus:ring-0 sm:px-6"
                        />
                        <div className="flex items-center justify-between border-t border-line bg-soft/40 px-5 py-2.5 sm:px-6">
                            {errors.content?.message ? (
                                <p className="flex items-center gap-1 text-[11.5px] text-red-600 dark:text-red-400">
                                    <AlertCircle
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                    />
                                    {errors.content.message}
                                </p>
                            ) : (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Content supports inline HTML.
                                </span>
                            )}
                            <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                                {content.length.toLocaleString()} chars
                            </span>
                        </div>
                    </div>

                    {/* Interactive action bar */}
                    <div className="sticky bottom-4 z-20">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card/95 px-4 py-3 shadow-lg shadow-black/5 backdrop-blur-sm sm:px-5">
                            <p className="hidden text-[11.5px] text-slate-500 dark:text-slate-400 sm:block">
                                {isEditMode
                                    ? "Changes are applied on save."
                                    : isPublished
                                    ? "The post will be visible to readers immediately."
                                    : "The post will be saved as a draft."}
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => router.back()}
                                    className="inline-flex items-center justify-center rounded-lg border border-line bg-soft/60 px-3.5 py-2 text-[12.5px] font-semibold text-slate-900 dark:text-white transition-colors hover:bg-soft"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isPending || isCompressing}
                                    className="inline-flex items-center gap-2 rounded-lg bg-primary dark:bg-side-active px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary-800 dark:hover:bg-[#4d7ba1] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {isPending ? (
                                        <>
                                            <SpinnerMini />
                                            Saving…
                                        </>
                                    ) : (
                                        <>
                                            <Save
                                                className="h-3.5 w-3.5"
                                                aria-hidden="true"
                                            />
                                            {isEditMode
                                                ? "Save changes"
                                                : isPublished
                                                ? "Publish post"
                                                : "Save draft"}
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* =============================================== */}
                {/* RIGHT — Cover image & metadata (2 columns)       */}
                {/* =============================================== */}
                <aside className="space-y-6 lg:col-span-2 lg:sticky lg:top-4 lg:self-start">
                    {/* Cover image */}
                    <section className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                        <header className="flex items-center gap-2 border-b border-line bg-soft/60 px-4 py-3">
                            <ImageIcon
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                            />
                            <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                                Cover image
                            </h3>
                        </header>

                        <div className="space-y-3 p-4">
                            {coverPreview ? (
                                <div className="group relative aspect-[1200/630] overflow-hidden rounded-lg border border-line bg-soft">
                                    <img
                                        src={coverPreview}
                                        alt="Cover"
                                        className="h-full w-full object-cover"
                                    />
                                    <button
                                        type="button"
                                        onClick={removeCover}
                                        aria-label="Remove cover"
                                        className="absolute right-2 top-2 rounded-full bg-red-500/90 p-1.5 text-white opacity-0 shadow-lg backdrop-blur-md transition-all hover:scale-110 active:scale-95 group-hover:opacity-100"
                                    >
                                        <X className="h-3 w-3" strokeWidth={3} />
                                    </button>
                                    {coverFile ? (
                                        <span className="absolute left-2 top-2 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white shadow-sm">
                                            New
                                        </span>
                                    ) : (
                                        <span className="absolute left-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white shadow-sm">
                                            Current
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <label className="group flex aspect-[1200/630] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line bg-soft/40 transition-all hover:border-primary/40 hover:bg-primary/5">
                                    {isCompressing ? (
                                        <SpinnerMini />
                                    ) : (
                                        <>
                                            <Upload className="h-7 w-7 text-slate-400 transition-colors group-hover:text-primary" />
                                            <span className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 transition-colors group-hover:text-primary">
                                                Upload cover
                                            </span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/gif,image/webp"
                                        onChange={handleCoverChange}
                                        className="hidden"
                                        disabled={isCompressing}
                                    />
                                </label>
                            )}

                            {coverPreview && (
                                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-[11.5px] font-semibold text-slate-900 dark:text-white transition-colors hover:bg-soft">
                                    <ImageIcon
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    Replace from device
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/gif,image/webp"
                                        onChange={handleCoverChange}
                                        className="hidden"
                                        disabled={isCompressing}
                                    />
                                </label>
                            )}

                            <button
                                type="button"
                                onClick={() => setMediaPickerOpen(true)}
                                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 dark:border-white/20 dark:bg-white/10 px-3 py-2 text-[11.5px] font-semibold text-primary dark:text-white transition-colors hover:bg-primary/10 dark:hover:bg-white/15"
                            >
                                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                Choose from Media Library
                            </button>

                            <MediaLibraryPickerModal
                                open={mediaPickerOpen}
                                onClose={() => setMediaPickerOpen(false)}
                                accept="image"
                                title="Select Cover Image from Media Library"
                                onSelect={(item) => {
                                    setCoverImage(item.url || "");
                                    setCoverFile(null);
                                    toast.success("Cover image selected from Media Library");
                                }}
                            />

                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Recommended 1200×630 · max 5 MB
                            </p>
                        </div>
                    </section>

                    {/* Details */}
                    <section className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                        <header className="flex items-center gap-2 border-b border-line bg-soft/60 px-4 py-3">
                            <Hash
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                            />
                            <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                                Details
                            </h3>
                        </header>

                        <div className="space-y-4 p-4">
                            {/* Slug */}
                            <Field
                                label="Slug"
                                required
                                error={errors.slug?.message}
                                htmlFor="slug"
                            >
                                <div className="flex overflow-hidden rounded-lg border border-line bg-soft/60">
                                    <span className="flex items-center border-r border-line bg-soft px-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                        /blog/
                                    </span>
                                    <input
                                        id="slug"
                                        type="text"
                                        value={slug}
                                        disabled
                                        placeholder="blog-title-a1b2c"
                                        className="min-w-0 flex-1 cursor-not-allowed border-0 bg-transparent px-3 py-2.5 font-mono text-[12px] text-slate-600 dark:text-slate-300 outline-none placeholder:text-slate-400"
                                    />
                                </div>
                            </Field>

                            {/* Status */}
                            <Field
                                label="Status"
                                required
                                error={errors.status?.message}
                                htmlFor="status"
                            >
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setStatus("DRAFT")}
                                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border-[1.5px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                                            status === "DRAFT"
                                                ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
                                                : "border-line bg-card text-slate-600 dark:text-slate-300 hover:bg-soft"
                                        }`}
                                    >
                                        <EyeOff
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        Draft
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatus("PUBLISHED")}
                                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border-[1.5px] px-3 py-2 text-[12px] font-semibold transition-colors ${
                                            status === "PUBLISHED"
                                                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                : "border-line bg-card text-slate-600 dark:text-slate-300 hover:bg-soft"
                                        }`}
                                    >
                                        <Eye
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        Publish
                                    </button>
                                </div>
                            </Field>
                        </div>
                    </section>

                    {/* Payload preview */}
                    <section className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                        <header className="flex items-center gap-2 border-b border-line bg-soft/60 px-4 py-2.5">
                            <Quote
                                className="h-3.5 w-3.5 text-primary"
                                aria-hidden="true"
                            />
                            <h3 className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-slate-900 dark:text-white">
                                Payload preview
                            </h3>
                        </header>
                        <pre className="overflow-x-auto px-4 py-3 font-mono text-[10.5px] leading-relaxed text-slate-700 dark:text-slate-300">
{JSON.stringify(
    {
        title: title || "…",
        slug: slug || "…",
        excerpt: excerpt || "…",
        content: content ? `${content.slice(0, 24)}…` : "…",
        coverImage: coverFile ? "(file)" : coverImage || "…",
        status,
    },
    null,
    2
)}
                        </pre>
                    </section>
                </aside>
            </div>
        </form>
    );
}