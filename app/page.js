import AdminListingsPage from "./listings/page";

export const metadata = {
  title: "Xpacy — Find your next stay in Lagos",
  description:
    "Verified homes, shortlets, rentals, and properties for sale across Lagos. Experience Ease.",
};

export default async function Home({ searchParams }) {
  return <AdminListingsPage searchParams={searchParams} />;
}
