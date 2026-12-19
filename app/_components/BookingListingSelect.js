"use client";

import { useEffect, useState } from "react";
import { getBookingListingOptions } from "@/app/_lib/action";

export default function BookingListingSelect({ propertyId, value, onChange }) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setOptions([]);
    setError("");
    if (!propertyId) { setLoading(false); return () => { active = false; }; }
    setLoading(true);
    getBookingListingOptions(propertyId).then((items) => {
      if (active) setOptions(items);
    }).catch(() => {
      if (active) setError("Could not load listings for this property.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [propertyId]);

  return (
    <label className="flex flex-col gap-2 text-sm text-ink">
      Listing and unit
      <select value={value?.listingId || ""} onChange={(event) => onChange(options.find((item) => item.listingId === event.target.value) || null)} disabled={loading || !options.length} className="rounded-lg border border-line bg-card px-3 py-2.5">
        <option value="">{loading ? "Loading listings…" : options.length ? "Select a listing" : "No published listings with units"}</option>
        {options.map((item) => <option key={item.listingId} value={item.listingId}>{item.label}</option>)}
      </select>
      {error && <span className="text-xs text-error">{error}</span>}
    </label>
  );
}
