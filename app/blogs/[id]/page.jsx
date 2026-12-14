import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft, Calendar, Clock, FileText } from "lucide-react";
import AppHeader from "../../_components/AppHeader";
import BlogCommentsSection from "../../_components/blogs/BlogCommentsSection";
import Footer from "../../_components/Footer";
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
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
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
  const text = String(blog?.content || "")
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

export default async function BlogPage({ params }) {
  const { id } = await params;
  const [blog, cookieStore] = await Promise.all([getBlog(id), cookies()]);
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
            This blog post may have been removed or the link might be incorrect.
          </p>
          <Link
            href="/blogs"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to all articles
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
      : "Unknown Date";

  const categoryLabel = blog.category?.name || blog.category || "Insights";
  const authorName = getAuthorName(blog.author);
  const readTime = estimateReadTime(blog);
  const contentStr = String(blog.content || "");
  const hasHtml = isHtmlContent(contentStr);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-slate-900 dark:text-white">
      <AppHeader />

      <main className="grow">
        <div className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-6 sm:py-14">
          <Link
            href="/blogs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600 dark:text-slate-300 transition-colors hover:text-primary dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to articles
          </Link>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-5 lg:items-start">
            {/* ---------- Left 3 columns: description, article body & actions ---------- */}
            <div className="space-y-6 lg:col-span-3">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary dark:border-white/20 dark:bg-white/10 dark:text-white">
                    {categoryLabel}
                  </span>
                  {blog.status && String(blog.status).toUpperCase() !== "PUBLISHED" && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {String(blog.status).toLowerCase()}
                    </span>
                  )}
                </div>

                <h1 className="font-sans text-3xl font-bold leading-[1.15] tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]">
                  {blog.title || "Untitled article"}
                </h1>

                {blog.excerpt && (
                  <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                    {blog.excerpt}
                  </p>
                )}
              </div>

              <article className="rounded-2xl border border-line bg-card p-6 sm:p-8 shadow-sm">
                {hasHtml ? (
                  <div
                    className="prose prose-base max-w-none leading-8 dark:prose-invert text-slate-800 dark:text-slate-100 sm:prose-lg
                               prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-slate-900 dark:prose-headings:text-white
                               prose-h2:mt-10 prose-h2:mb-4 prose-h2:text-2xl sm:prose-h2:text-3xl
                               prose-h3:mt-8 prose-h3:mb-3 prose-p:mb-5 prose-p:text-slate-700 dark:prose-p:text-slate-200
                               prose-strong:text-slate-900 dark:prose-strong:text-white prose-li:text-slate-700 dark:prose-li:text-slate-200
                               prose-a:font-semibold prose-a:text-primary dark:prose-a:text-sky-300 prose-a:no-underline hover:prose-a:underline
                               prose-blockquote:border-l-primary prose-blockquote:bg-soft prose-blockquote:text-slate-700 dark:prose-blockquote:text-slate-200 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg
                               prose-img:rounded-xl prose-img:shadow-md
                               [&_h1]:text-slate-900 dark:[&_h1]:text-white [&_h2]:text-slate-900 dark:[&_h2]:text-white [&_h3]:text-slate-900 dark:[&_h3]:text-white
                               [&_p]:text-slate-700 dark:[&_p]:text-slate-200 [&_li]:text-slate-700 dark:[&_li]:text-slate-200 [&_strong]:text-slate-900 dark:[&_strong]:text-white"
                    dangerouslySetInnerHTML={{ __html: contentStr }}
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

              {/* Likes & comments section */}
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

              {/* Interactive action bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card px-5 py-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/blogs"
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-soft/60 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white transition-colors hover:border-primary/40 hover:bg-soft"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    All articles
                  </Link>
                  <a
                    href="#"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary dark:bg-side-active px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90"
                  >
                    Back to top
                  </a>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Published {formattedDate}
                </span>
              </div>
            </div>

            {/* ---------- Right 2 columns: cover image & blog metadata ---------- */}
            <aside className="space-y-6 lg:col-span-2 lg:sticky lg:top-24 lg:self-start">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-line bg-soft shadow-lg">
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

              <div className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary dark:bg-white/10 dark:text-white">
                    {authorName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {authorName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Author</p>
                  </div>
                </div>

                <dl className="divide-y divide-line border-t border-line pt-1 text-sm">
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Category
                    </dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {categoryLabel}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Published
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {formattedDate}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Read time
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {readTime}
                    </dd>
                  </div>
                  {blog.status && (
                    <div className="flex items-center justify-between gap-3 py-3 pb-0">
                      <dt className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Status
                      </dt>
                      <dd className="font-semibold capitalize text-slate-900 dark:text-white">
                        {String(blog.status).toLowerCase()}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
