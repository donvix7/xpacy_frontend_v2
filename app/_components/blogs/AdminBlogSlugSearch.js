"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Search } from "lucide-react";
import { searchAdminBlogsBySlug } from "@/app/_lib/action";

function normalizeBlogs(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.blogs)) return result.blogs;
  if (Array.isArray(result?.items)) return result.items;
  if (Array.isArray(result?.results)) return result.results;
  return [];
}

export default function AdminBlogSlugSearch() {
  const [slug, setSlug] = useState("");
  const [blogs, setBlogs] = useState(null);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await searchAdminBlogsBySlug(slug);
      if (!result?.success) {
        setBlogs(null);
        setMessage(result?.message || "Could not search blogs.");
        return;
      }
      setBlogs(normalizeBlogs(result.blogs));
    });
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Find a blog by slug</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Search the blog service for an exact slug.</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Blog slug</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="Enter blog slug"
            className="w-full rounded-lg border border-line bg-card py-3 pl-10 pr-3 text-sm text-slate-900 dark:text-white outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 placeholder:text-slate-400"
          />
        </label>
        <button disabled={isPending || !slug.trim()} className="rounded-lg bg-primary dark:bg-side-active px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {isPending ? "Searching…" : "Search by slug"}
        </button>
      </form>

      {message && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{message}</p>}
      {blogs && blogs.length === 0 && <p className="rounded-lg bg-soft px-4 py-5 text-sm text-slate-600 dark:text-slate-300">No blog found with that slug.</p>}
      {blogs?.length > 0 && (
        <div className="divide-y divide-line rounded-xl border border-line">
          {blogs.map((blog, index) => {
            const blogSlug = blog.slug || slug.trim();
            const blogId = blog.id || blog._id || index;
            return (
              <div key={blogId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-white">{blog.title || "Untitled blog"}</p>
                  <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">{blogSlug}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/blogs/${blogSlug}`} className="rounded-lg border border-line bg-soft/50 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white hover:bg-soft">View</Link>
                  <Link href={`/dashboard/admin/blogs/${blogSlug}`} className="rounded-lg bg-primary-50 dark:bg-side-active/20 px-3 py-2 text-sm font-medium text-primary dark:text-white hover:bg-primary-100 dark:hover:bg-side-active/30">Edit</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
