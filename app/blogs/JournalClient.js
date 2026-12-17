"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight, CheckCircle2, Search } from "lucide-react";

const PRESET_CATEGORIES = [
  "Renting in Lagos",
  "Buying a home",
  "Shortlet hosting",
  "Interiors",
  "Property care",
  "Xpacy news",
];

function isValidImageString(value) {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    Boolean(trimmed) &&
    !trimmed.startsWith("[object ") &&
    trimmed !== "null" &&
    trimmed !== "undefined"
  );
}

function resolveBlogImage(blog) {
  const rawImage =
    blog?.coverImage ||
    blog?.cover_image ||
    blog?.featuredImage ||
    blog?.thumbnail ||
    blog?.image ||
    (Array.isArray(blog?.images) ? blog.images[0] : null);

  if (!isValidImageString(rawImage)) return "/insight-image1.png";
  const trimmed = rawImage.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `https://app.xpacy.com/src/upload/blog/${trimmed}`;
}

function getExcerpt(blog) {
  const direct = blog?.excerpt || blog?.summary || blog?.description;
  if (direct && String(direct).trim()) {
    return String(direct).trim();
  }
  return String(blog?.content || blog?.body || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function estimateReadTime(blog) {
  if (blog?.readTime) return blog.readTime;
  const text = String(blog?.content || blog?.body || "")
    .replace(/<[^>]+>/g, " ")
    .trim();
  if (!text) return "3 min read";
  const words = text.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

function formatBlogDate(blog) {
  const rawDate = blog?.publishedAt || blog?.created_at || blog?.createdAt;
  const parsed = rawDate ? new Date(rawDate) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) return "Recent";
  return format(parsed, "MMM dd, yyyy");
}

function getCategoryLabel(blog) {
  if (blog?.category?.name) return String(blog.category.name).trim();
  if (typeof blog?.category === "string" && blog.category.trim()) {
    return blog.category.trim();
  }
  if (blog?.categoryName && String(blog.categoryName).trim()) {
    return String(blog.categoryName).trim();
  }
  return "Insights";
}

export default function JournalClient({ blogs = [] }) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(8);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const featuredBlog = useMemo(() => {
    if (!blogs.length) return null;
    return (
      blogs.find((b) => b?.isFeatured === true || b?.is_featured === true) ||
      blogs[0]
    );
  }, [blogs]);

  const categories = useMemo(() => {
    const seen = new Set();
    const liveCategories = [];
    for (const blog of blogs) {
      const hasExplicitCat =
        blog?.category?.name ||
        (typeof blog?.category === "string" && blog.category.trim()) ||
        (blog?.categoryName && String(blog.categoryName).trim());
      if (!hasExplicitCat) continue;
      const cat = getCategoryLabel(blog);
      const lower = cat.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        liveCategories.push(cat);
      }
    }
    return liveCategories.length > 0 ? liveCategories : PRESET_CATEGORIES;
  }, [blogs]);

  const filteredBlogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blogs.filter((blog) => {
      const cat = getCategoryLabel(blog);
      const matchesCategory =
        selectedCategory === "all" ||
        cat.toLowerCase() === selectedCategory.toLowerCase();
      const text = `${blog?.title || ""} ${getExcerpt(blog)} ${cat}`.toLowerCase();
      const matchesSearch = !q || text.includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [blogs, search, selectedCategory]);

  const displayedBlogs = filteredBlogs.slice(0, visibleCount);
  const hasMore = filteredBlogs.length > visibleCount;

  const handleSubscribe = (event) => {
    event.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribed(true);
    setNewsletterEmail("");
  };

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Warm Cream Hero + Featured Article Split Card */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div className="max-w-xl space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
                The Xpacy Journal
              </p>
              <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Guides and stories on living, renting and owning in Lagos.
              </h1>
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(8);
                }}
                placeholder="Search articles..."
                aria-label="Search articles"
                className="w-full rounded-full border border-line bg-card py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-mute shadow-xs focus:border-[#B8925A] focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          {featuredBlog && (
            <Link
              href={`/blogs/${featuredBlog.slug || featuredBlog.id || featuredBlog._id}`}
              className="group grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition hover:border-[#C8A46B]/80 md:grid-cols-2"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#EFECE4] dark:bg-soft md:aspect-auto md:min-h-[280px]">
                <img
                  src={resolveBlogImage(featuredBlog)}
                  alt={featuredBlog.title || "Featured article"}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col justify-center space-y-3 p-6 sm:p-10">
                <span className="inline-flex w-fit items-center rounded-full bg-[#0F223A] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white dark:bg-[#C8A46B] dark:text-[#0B1C31]">
                  Featured · {getCategoryLabel(featuredBlog)}
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-ink transition-colors group-hover:text-[#8A6732] dark:group-hover:text-[#E5C68E] sm:text-2xl">
                  {featuredBlog.title || "Welcome to Xpacy"}
                </h2>
                {getExcerpt(featuredBlog) && (
                  <p className="line-clamp-3 text-sm leading-relaxed text-mute">
                    {getExcerpt(featuredBlog)}
                  </p>
                )}
                <p className="pt-1 text-xs font-medium text-mute">
                  {formatBlogDate(featuredBlog)} · {estimateReadTime(featuredBlog)}
                </p>
                <div className="pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F223A] px-4 py-2 text-xs font-bold text-white transition group-hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]">
                    <span>Read article</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* 2. Category Chips + 4-Column Article Grid + Newsletter Banner */}
      <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        {/* Category Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setVisibleCount(8);
            }}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "all"
                ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                : "border border-line bg-card text-ink hover:bg-soft"
            }`}
          >
            All
          </button>
          {categories.map((cat) => {
            const active =
              selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleCount(8);
                }}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                    : "border border-line bg-card text-mute hover:bg-soft hover:text-ink"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Articles Grid */}
        {displayedBlogs.length > 0 ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {displayedBlogs.map((blog, idx) => {
                const href = `/blogs/${blog.slug || blog.id || blog._id}`;
                return (
                  <Link
                    key={blog.id || blog._id || idx}
                    href={href}
                    className="group flex flex-col space-y-3"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-line bg-[#EFECE4] dark:bg-soft">
                      <img
                        src={resolveBlogImage(blog)}
                        alt={blog.title || "Article image"}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6732] dark:text-[#C8A46B]">
                        {getCategoryLabel(blog)}
                      </p>
                      <h3 className="line-clamp-2 text-sm font-bold leading-snug text-ink transition-colors group-hover:text-[#8A6732] dark:group-hover:text-[#E5C68E]">
                        {blog.title || "Untitled article"}
                      </h3>
                      {getExcerpt(blog) && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-mute">
                          {getExcerpt(blog)}
                        </p>
                      )}
                      <p className="pt-1 text-[11px] font-medium text-mute">
                        {formatBlogDate(blog)} · {estimateReadTime(blog)}
                      </p>
                      <div className="mt-auto pt-3">
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-soft px-3.5 py-1.5 text-xs font-semibold text-ink transition group-hover:bg-[#0F223A] group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-[#0F223A]">
                          <span>Read article</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 8)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-soft"
                >
                  <span>Load more articles</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-card p-12 text-center">
            <p className="text-sm font-medium text-mute">
              No articles found matching your filter.
            </p>
            {(search || selectedCategory !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("all");
                }}
                className="mt-4 inline-flex cursor-pointer items-center rounded-full bg-[#0F223A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
              >
                Show all articles
              </button>
            )}
          </div>
        )}

        {/* 3. Dark Navy Newsletter Banner */}
        <section className="rounded-2xl bg-[#0B1C31] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-md space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8A46B]">
                Newsletter
              </p>
              <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                New homes and guides, once a month.
              </h2>
              <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                No spam. Unsubscribe any time.
              </p>
            </div>

            {subscribed ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Subscribed! Watch for our next monthly dispatch.</span>
              </div>
            ) : (
              <form
                onSubmit={handleSubscribe}
                className="flex w-full max-w-md items-center rounded-full bg-white p-1.5 shadow-sm"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Newsletter email address"
                  className="min-w-0 flex-1 bg-transparent px-4 py-1.5 text-xs text-[#0B1C31] placeholder:text-slate-500 focus:outline-none sm:text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#C8A46B] px-5 py-2 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680]"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
