import AppHeader from "../_components/AppHeader";
import Footer from "../_components/Footer";
import { BUILT_IN_JOURNALS } from "../_lib/built-in-journals";
import { getBlogs } from "../_lib/data-services";
import JournalClient from "./JournalClient";

export const metadata = {
  title: "Journal | Xpacy",
  description:
    "Guides and stories on living, renting, shortletting, and owning property in Lagos.",
};

function unwrapBlogsList(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.blogs)) return payload.data.blogs;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.records)) return payload.data.records;
  if (Array.isArray(payload?.blogs)) return payload.blogs;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
}

export default async function BlogsPage() {
  const blogs = await getBlogs().catch(() => []);
  const fetchedList = unwrapBlogsList(blogs);
  const existingKeys = new Set(
    fetchedList.flatMap((b) => [b?.id, b?.slug].filter(Boolean).map((v) => String(v).toLowerCase()))
  );
  const extraJournals = BUILT_IN_JOURNALS.filter(
    (j) =>
      !existingKeys.has(String(j.id).toLowerCase()) &&
      !existingKeys.has(String(j.slug).toLowerCase())
  );
  const blogList = [...fetchedList, ...extraJournals];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />
      <JournalClient blogs={blogList} />
      <Footer />
    </div>
  );
}
