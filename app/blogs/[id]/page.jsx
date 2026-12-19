import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronRight,
  Clock,
  FileText,
} from "lucide-react";
import AppHeader from "../../_components/AppHeader";
import BlogCommentsSection from "../../_components/blogs/BlogCommentsSection";
import Footer from "../../_components/Footer";
import { getBuiltInJournal } from "../../_lib/built-in-journals";
import { getBlog } from "../../_lib/data-services";
import insightImg1 from "../../../public/insight-image1.png";

function resolveCoverImage(blog) {
  const rawImage =
    blog?.coverImage ||
    blog?.cover_image ||
    blog?.image ||
    (Array.isArray(blog?.images) ? blog.images[0] : null);

  if (!rawImage || typeof rawImage !== "string") return null;
  const trimmed = rawImage.trim();
  if (
    !trimmed ||
    trimmed.startsWith("[object ") ||
    trimmed === "null" ||
    trimmed === "undefined"
  ) {
    return null;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  const baseImageUrl = "https://app.xpacy.com/src/upload/blog";
  return `${baseImageUrl}/${trimmed}`;
}

function getAuthorName(author) {
  if (!author) return "Xpacy Editorial";
  const full = [author.firstName, author.lastName].filter(Boolean).join(" ").trim();
  return full || author.name || "Xpacy Editorial";
}

function estimateReadTime(blog) {
  if (blog?.readTime) return blog.readTime;
  const sectionText = Array.isArray(blog?.sections)
    ? blog.sections
        .map((s) => `${s?.heading || ""} ${(s?.paragraphs || []).join(" ")}`)
        .join(" ")
    : "";
  const text = (String(blog?.content || "") + " " + sectionText)
    .replace(/<[^>]+>/g, " ")
    .trim();
  if (!text) return "3 min read";
  const words = text.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

function isHtmlContent(content) {
  return /<[a-z][\s\S]*>/i.test(String(content || ""));
}

function slugifyHeading(text, usedIds) {
  const base =
    String(text || "")
      .toLowerCase()
      .replace(/&[a-z0-9#]+;/gi, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section";

  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function extractHtmlHeadingsAndInjectIds(html) {
  const headings = [];
  const usedIds = new Set();

  const processedHtml = String(html || "").replace(
    /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (fullMatch, tag, attrs, inner) => {
      const plainText = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!plainText) return fullMatch;

      const idMatch = /\bid\s*=\s*["']([^"']+)["']/i.exec(attrs || "");
      let headingId = idMatch?.[1]?.trim() || "";
      if (!headingId || usedIds.has(headingId)) {
        headingId = slugifyHeading(plainText, usedIds);
        const strippedAttrs = (attrs || "").replace(/\s*\bid\s*=\s*["'][^"']*["']/gi, "");
        headings.push({ id: headingId, heading: plainText });
        return `<${tag} id="${headingId}"${strippedAttrs}>${inner}</${tag}>`;
      }

      usedIds.add(headingId);
      headings.push({ id: headingId, heading: plainText });
      return fullMatch;
    }
  );

  return { processedHtml, headings };
}

export default async function BlogPage({ params }) {
  const { id } = await params;
  const [fetchedBlog, cookieStore] = await Promise.all([
    getBlog(id).catch(() => null),
    cookies(),
  ]);
  const blog = fetchedBlog || getBuiltInJournal(id);
  const userEmail = cookieStore.get("userEmail")?.value || "";
  const isLoggedIn = Boolean(cookieStore.get("token")?.value);
  const currentUserName = userEmail
    ? userEmail
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : isLoggedIn
      ? "You"
      : "Reader";

  if (!blog) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <AppHeader />
        <main className="mx-auto flex w-full max-w-xl grow flex-col items-center justify-center px-6 py-24 text-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-card text-mute shadow-sm">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Article not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            This journal article may have been removed or the link might be incorrect.
          </p>
          <Link
            href="/journal"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Journal
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const externalImage = resolveCoverImage(blog);
  const rawDate = blog.publishedAt || blog.created_at || blog.createdAt;
  const parsedDate = rawDate ? new Date(rawDate) : null;
  const formattedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? format(parsedDate, "dd MMMM yyyy")
      : "Recent";

  const categoryLabel = blog.category?.name || blog.category || "Insights";
  const authorName = getAuthorName(blog.author);
  const readTime = estimateReadTime(blog);
  const contentStr = String(blog.content || "");
  const hasStructuredSections =
    Array.isArray(blog.sections) && blog.sections.length > 0;
  const hasHtml = !hasStructuredSections && isHtmlContent(contentStr);
  const { processedHtml, headings: htmlHeadings } = hasHtml
    ? extractHtmlHeadingsAndInjectIds(contentStr)
    : { processedHtml: "", headings: [] };

  const tocItems = hasStructuredSections
    ? blog.sections
        .filter((s) => s?.id && s?.heading)
        .map((s) => ({ id: s.id, heading: s.heading }))
    : htmlHeadings;

  const breadcrumbs =
    Array.isArray(blog.breadcrumbs) && blog.breadcrumbs.length > 0
      ? blog.breadcrumbs
      : [
          { label: "Home", href: "/" },
          { label: "Journal", href: "/journal" },
          { label: categoryLabel },
          { label: blog.title || "Untitled article" },
        ];

  const leadText = blog.summary || blog.excerpt || "";

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />

      <main className="mx-auto w-full max-w-6xl grow px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-mute"
          >
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span
                  key={`${crumb.label}-${index}`}
                  className="inline-flex items-center gap-1.5"
                >
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="transition-colors hover:text-ink hover:underline"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={isLast ? "font-medium text-ink" : ""}>
                      {crumb.label}
                    </span>
                  )}
                  {!isLast && (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 opacity-70"
                      aria-hidden="true"
                    />
                  )}
                </span>
              );
            })}
          </nav>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Main left column */}
          <div className="space-y-8 lg:col-span-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary dark:border-white/20 dark:bg-white/10 dark:text-white">
                  {blog.badgeLabel || categoryLabel}
                </span>
                {blog.status &&
                  String(blog.status).toUpperCase() !== "PUBLISHED" && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {String(blog.status).toLowerCase()}
                    </span>
                  )}
              </div>

              <h1 className="font-sans text-3xl font-bold leading-[1.15] tracking-tight text-ink sm:text-4xl lg:text-[42px]">
                {blog.title || "Untitled article"}
              </h1>

              {leadText && (
                <p className="text-base leading-relaxed text-mute sm:text-lg">
                  {leadText}
                </p>
              )}
            </div>

            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-line bg-soft shadow-sm">
              {externalImage ? (
                <img
                  src={externalImage}
                  alt={blog.title || "Article cover"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Image
                  src={insightImg1}
                  alt={blog.title || "Article cover"}
                  fill
                  className="object-cover"
                  priority
                />
              )}
            </div>

            {tocItems.length > 0 && (
              <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
                <h2 className="text-sm font-semibold text-mute">
                  In this article
                </h2>
                <ul className="mt-4 space-y-3">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="group inline-flex items-start gap-2.5 text-sm font-semibold text-ink underline decoration-ink/40 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
                      >
                        <Bookmark
                          className="mt-0.5 h-4 w-4 shrink-0 fill-current text-ink transition-colors group-hover:text-primary"
                          aria-hidden="true"
                        />
                        <span>{item.heading}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <article className="rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
              {hasStructuredSections ? (
                <div className="space-y-10">
                  {blog.sections.map((section) => (
                    <section
                      key={section.id}
                      id={section.id}
                      className="scroll-mt-24 border-b border-line/70 pb-8 last:border-b-0 last:pb-0"
                    >
                      <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                        {section.heading}
                      </h2>
                      <div className="mt-3 space-y-3 text-base leading-relaxed text-mute">
                        {(section.paragraphs || []).map((paragraph, pIdx) => (
                          <p key={pIdx}>{paragraph}</p>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : hasHtml ? (
                <div
                  className="prose prose-base max-w-none leading-8 text-slate-800 dark:prose-invert dark:text-slate-100 sm:prose-lg
                             prose-headings:scroll-mt-24 prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-slate-900 dark:prose-headings:text-white
                             prose-h2:mt-10 prose-h2:mb-4 prose-h2:text-2xl sm:prose-h2:text-3xl
                             prose-h3:mt-8 prose-h3:mb-3 prose-p:mb-5 prose-p:text-slate-700 dark:prose-p:text-slate-200
                             prose-strong:text-slate-900 dark:prose-strong:text-white prose-li:text-slate-700 dark:prose-li:text-slate-200
                             prose-a:font-semibold prose-a:text-primary dark:prose-a:text-sky-300 prose-a:no-underline hover:prose-a:underline
                             prose-blockquote:rounded-r-lg prose-blockquote:border-l-primary prose-blockquote:bg-soft prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:text-slate-700 dark:prose-blockquote:text-slate-200
                             prose-img:rounded-xl prose-img:shadow-md
                             [&_h1]:text-slate-900 dark:[&_h1]:text-white [&_h2]:text-slate-900 dark:[&_h2]:text-white [&_h3]:text-slate-900 dark:[&_h3]:text-white
                             [&_p]:text-slate-700 dark:[&_p]:text-slate-200 [&_li]:text-slate-700 dark:[&_li]:text-slate-200 [&_strong]:text-slate-900 dark:[&_strong]:text-white"
                  dangerouslySetInnerHTML={{ __html: processedHtml }}
                />
              ) : (
                <div className="space-y-6 text-base leading-8 text-slate-800 dark:text-slate-100 sm:text-lg">
                  {contentStr
                    .split(/\r?\n\s*\r?\n/)
                    .map((para) => para.trim())
                    .filter(Boolean)
                    .map((para, idx) => (
                      <p key={idx} className="whitespace-pre-line">
                        {para}
                      </p>
                    ))}
                </div>
              )}
            </article>

            <BlogCommentsSection
              blogKey={String(blog.id || blog._id || blog.slug || id)}
              initialLikes={Number(
                blog.likesCount ??
                  blog._count?.likes ??
                  (Array.isArray(blog.likes) ? blog.likes.length : blog.likes) ??
                  0
              )}
              initialLiked={Boolean(blog.isLiked)}
              initialComments={Array.isArray(blog.comments) ? blog.comments : []}
              currentUserName={currentUserName}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card px-5 py-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/journal"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-soft/60 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-soft"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to Journal
                </Link>
                <a
                  href="#"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90 dark:bg-side-active"
                >
                  Back to top
                </a>
              </div>
              <span className="text-xs text-mute">
                Published {formattedDate}
              </span>
            </div>
          </div>

          {/* Sticky right sidebar */}
          <aside className="space-y-6 lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <div className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary dark:bg-white/10 dark:text-white">
                  {authorName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {authorName}
                  </p>
                  <p className="text-xs text-mute">Author</p>
                </div>
              </div>

              <dl className="divide-y divide-line border-t border-line pt-1 text-sm">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-mute">
                    Category
                  </dt>
                  <dd className="font-semibold text-ink">{categoryLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-mute">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Published
                  </dt>
                  <dd className="font-medium text-ink">{formattedDate}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-mute">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Read time
                  </dt>
                  <dd className="font-medium text-ink">{readTime}</dd>
                </div>
                {blog.status && (
                  <div className="flex items-center justify-between gap-3 py-3 pb-0">
                    <dt className="text-xs font-medium uppercase tracking-wider text-mute">
                      Status
                    </dt>
                    <dd className="font-semibold capitalize text-ink">
                      {String(blog.status).toLowerCase()}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
              <h2 className="text-lg font-bold tracking-tight text-ink">
                Get specialized support
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                Questions about a property, shortlet reservation, inspection date, or policy? Reach out to the Xpacy Support team directly.
              </p>

              <div className="mt-5">
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center rounded-xl bg-soft px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-primary hover:text-white dark:bg-slate-800 dark:hover:bg-primary"
                >
                  Contact us
                </Link>
              </div>

              <p className="mt-4 text-xs text-mute">
                You can also{" "}
                <Link
                  href="/contact"
                  className="font-medium text-ink underline underline-offset-4 hover:text-primary"
                >
                  give us feedback.
                </Link>
              </p>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
