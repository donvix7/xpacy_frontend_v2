import Link from "next/link";
import { Building2 } from "lucide-react";

export default function CreateOrganizationButton({ canCreate, onHero = false }) {
  const styles = onHero
    ? "inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-white/20"
    : "xp-btn xp-btn-fill inline-flex items-center gap-2 text-sm";
  const content = <><Building2 className="h-4 w-4" aria-hidden="true" /> Create organization</>;

  if (canCreate) {
    return <Link href="/admin/add-new-organization" className={styles}>{content}</Link>;
  }

  return (
    <span className="group relative inline-flex" tabIndex={0} aria-label="Create organization. Subscribe to create an organization.">
      <button type="button" disabled className={`${styles} cursor-not-allowed opacity-55`}>{content}</button>
      <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden w-56 rounded-lg bg-side px-3 py-2 text-xs font-medium text-white shadow-lg group-hover:block group-focus-within:block">
        Subscribe to create an organization.
      </span>
    </span>
  );
}
