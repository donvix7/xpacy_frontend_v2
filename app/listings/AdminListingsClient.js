import { Suspense } from "react";
import ListingsDirectoryTab from "./ListingsDirectoryTab";

export default function AdminListingsClient({
  listings = [],
  pagination = null,
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-mute">Loading listings...</div>}>
      <ListingsDirectoryTab
        listings={listings}
        pagination={pagination}
      />
    </Suspense>
  );
}
