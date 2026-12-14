"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  Eye,
  IdCard,
  Mail,
  Pencil,
  Phone,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  User,
  UserCheck,
  X,
} from "lucide-react";
import StatusChips from "./StatusChips";
import CopyButton from "./CopyButton";
import EmptyState from "./EmptyState";
import Modal from "./Modal";
import TableItemOptionsMenu from "./TableItemOptionsMenu";
import { formatCurrency } from "@/app/_lib/utils";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function formatTenantName(t) {
  if (!t) return "Tenant";
  const name = [t.firstName, t.lastName].filter(Boolean).join(" ");
  return name || t.name || t.email || "Tenant";
}

function formatIdType(type) {
  if (!type) return "—";
  const map = {
    "drivers-license": "Driver's License",
    nin: "National ID (NIN)",
    passport: "International Passport",
    voters: "Voter's Card",
  };
  return (
    map[type.toLowerCase()] ||
    type.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function formatDate(val) {
  if (!val) return "—";
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-NG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function TenantsManager({
  tenants = [],
  basePath = "/dashboard/property-owner/tenants",
  canManage = true,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL, ACTIVE, EMPLOYED, VERIFIED_ID, HAS_LEASES
  const [sortBy, setSortBy] = useState("newest"); // newest, oldest, name
  const [previewTenant, setPreviewTenant] = useState(null);

  const filteredTenants = useMemo(() => {
    return tenants
      .filter((t) => {
        if (statusFilter === "ACTIVE") {
          if ((t.status || "").toUpperCase() !== "ACTIVE") return false;
        } else if (statusFilter === "EMPLOYED") {
          const emp = t.employmentInformation || t.employmentInfo || {};
          const hasEmp = Boolean(emp.employer || emp.jobTitle || t.occupation);
          if (!hasEmp) return false;
        } else if (statusFilter === "VERIFIED_ID") {
          const idNum = t.identification?.number || t.idNumber;
          if (!idNum) return false;
        } else if (statusFilter === "HAS_LEASES") {
          const leaseCount = t._count?.leases ?? (t.leases?.length || 0);
          if (leaseCount <= 0) return false;
        }

        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();

        const name = formatTenantName(t).toLowerCase();
        const email = (t.email || "").toLowerCase();
        const phone = (t.phone || t.phoneNumber || "").toLowerCase();
        const idType = (t.identification?.type || "").toLowerCase();
        const idNum = (t.identification?.number || "").toLowerCase();
        const emp = t.employmentInformation || t.employmentInfo || {};
        const employer = (emp.employer || "").toLowerCase();
        const jobTitle = (emp.jobTitle || "").toLowerCase();
        const occupation = (t.occupation || "").toLowerCase();
        const emergencyName = (t.emergencyContact?.name || "").toLowerCase();

        return (
          name.includes(q) ||
          email.includes(q) ||
          phone.includes(q) ||
          idType.includes(q) ||
          idNum.includes(q) ||
          employer.includes(q) ||
          jobTitle.includes(q) ||
          occupation.includes(q) ||
          emergencyName.includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") {
          return formatTenantName(a).localeCompare(formatTenantName(b));
        }
        if (sortBy === "oldest") {
          return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
        }
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
  }, [tenants, searchTerm, statusFilter, sortBy]);

  const activeCount = useMemo(
    () => tenants.filter((t) => (t.status || "").toUpperCase() === "ACTIVE").length,
    [tenants]
  );
  const employedCount = useMemo(
    () =>
      tenants.filter((t) => {
        const emp = t.employmentInformation || t.employmentInfo || {};
        return Boolean(emp.employer || emp.jobTitle || t.occupation);
      }).length,
    [tenants]
  );
  const verifiedIdCount = useMemo(
    () =>
      tenants.filter((t) => Boolean(t.identification?.number || t.idNumber)).length,
    [tenants]
  );
  const withLeasesCount = useMemo(
    () =>
      tenants.filter((t) => (t._count?.leases ?? (t.leases?.length || 0)) > 0)
        .length,
    [tenants]
  );

  const buildTenantActions = (tenant, detailHref, editHref) => [
    {
      label: "Preview details",
      icon: <Eye className="h-4 w-4 text-mute" aria-hidden="true" />,
      onClick: () => setPreviewTenant(tenant),
    },
    {
      label: "View profile",
      href: detailHref,
      icon: <ArrowUpRight className="h-4 w-4 text-mute" aria-hidden="true" />,
    },
    ...(canManage
      ? [
          {
            label: "Edit tenant",
            href: editHref,
            icon: <Pencil className="h-4 w-4 text-mute" aria-hidden="true" />,
          },
        ]
      : []),
  ];

  const previewDetails = useMemo(() => {
    if (!previewTenant) return null;
    const name = formatTenantName(previewTenant);
    const detailHref = `${basePath}/${previewTenant.id}`;
    const editHref = `/admin/add-new-tenant?tenantId=${encodeURIComponent(
      previewTenant.id
    )}&returnTo=${encodeURIComponent(detailHref)}`;
    const phone = previewTenant.phone || previewTenant.phoneNumber || "";
    const idInfo = previewTenant.identification || {};
    const empInfo =
      previewTenant.employmentInformation || previewTenant.employmentInfo || {};
    const emg = previewTenant.emergencyContact || {};
    const leasesList = Array.isArray(previewTenant.leases)
      ? previewTenant.leases.filter(Boolean)
      : [];
    const leaseCount =
      previewTenant._count?.leases ?? leasesList.length;

    return {
      name,
      detailHref,
      editHref,
      phone,
      idInfo,
      empInfo,
      emg,
      leasesList,
      leaseCount,
    };
  }, [previewTenant, basePath]);

  return (
    <div className="space-y-8">
      {/* Standalone Search and Sort Section */}
      <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, email, phone, ID, employer or occupation..."
              className="w-full rounded-xl border border-line bg-card py-2.5 pl-10 pr-9 text-xs font-medium text-ink placeholder:text-mute focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-mute hover:text-ink"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 text-xs text-mute">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sort:</span>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-ink focus:border-primary focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Standalone Filter Tenants Section */}
      <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
            Filter Tenants
          </h2>
          <div className="flex shrink-0 items-center gap-2.5">
            {statusFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className="cursor-pointer rounded-lg border border-line bg-soft/60 px-2.5 py-1 text-xs font-semibold text-mute transition-colors hover:bg-soft hover:text-ink"
              >
                Reset
              </button>
            )}
            <span className="font-mono text-xs font-medium text-mute">
              {filteredTenants.length} of {tenants.length} shown
            </span>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-line">
          {[
            {
              key: "ALL",
              label: "All Tenants",
              hint: "Show every tenant record",
              count: tenants.length,
              icon: User,
              badgeClass:
                "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
            },
            {
              key: "ACTIVE",
              label: "Active",
              hint: "Tenants with active status",
              count: activeCount,
              icon: UserCheck,
              badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
            },
            {
              key: "EMPLOYED",
              label: "Employed",
              hint: "Verified occupation or employer",
              count: employedCount,
              icon: Briefcase,
              badgeClass:
                "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
            },
            {
              key: "VERIFIED_ID",
              label: "Verified ID",
              hint: "Submitted identification document",
              count: verifiedIdCount,
              icon: IdCard,
              badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
            },
            {
              key: "HAS_LEASES",
              label: "With Leases",
              hint: "Linked to one or more leases",
              count: withLeasesCount,
              icon: Building2,
              badgeClass:
                "bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
            },
          ].map((tab) => {
            const isSelected = statusFilter === tab.key;
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                aria-pressed={isSelected}
                className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition-colors ${
                  isSelected
                    ? "bg-primary/5 dark:bg-side-active/15"
                    : "hover:bg-soft/60"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tab.badgeClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {tab.label}
                    </p>
                    <p className="truncate text-xs text-mute">{tab.hint}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="font-mono text-base font-bold tabular-nums text-ink">
                    {tab.count}
                  </span>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      isSelected
                        ? "bg-primary text-white dark:bg-side-active"
                        : "border border-line bg-soft/60 text-mute"
                    }`}
                  >
                    {isSelected ? "Selected" : "Filter"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Standalone Tenant Directory Table Section */}
      <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
            Tenant Directory ({filteredTenants.length})
          </h2>
        </div>

        {/* Directory Content */}
      {filteredTenants.length === 0 ? (
        <EmptyState
          compact
          message="No tenants found"
          description={
            searchTerm || statusFilter !== "ALL"
              ? "No tenants matched your search query or active filter. Try resetting filters."
              : canManage
                ? "No tenants recorded yet. You can add new tenants using the button above."
                : "No tenants recorded yet."
          }
          cta={searchTerm || statusFilter !== "ALL" ? "Clear all filters" : undefined}
          onAction={
            searchTerm || statusFilter !== "ALL"
              ? () => {
                  setSearchTerm("");
                  setStatusFilter("ALL");
                }
              : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto rounded-xl border border-line bg-card lg:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-soft/50 text-[11px] font-semibold uppercase tracking-wider text-mute">
                <tr className="border-b border-line">
                  <th className="px-4 py-3.5">Tenant</th>
                  <th className="px-4 py-3.5">Phone</th>
                  <th className="px-4 py-3.5">Registered</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink">
                {filteredTenants.map((tenant) => {
                  const name = formatTenantName(tenant);
                  const detailHref = `${basePath}/${tenant.id}`;
                  const editHref = `/admin/add-new-tenant?tenantId=${encodeURIComponent(
                    tenant.id
                  )}&returnTo=${encodeURIComponent(detailHref)}`;
                  const phone = tenant.phone || tenant.phoneNumber || "";
                  const actions = buildTenantActions(tenant, detailHref, editHref);

                  return (
                    <tr
                      key={tenant.id}
                      className="group transition-colors hover:bg-soft/40"
                    >
                      {/* Tenant Identity */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-bold text-primary">
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={detailHref}
                              className="block truncate font-semibold text-ink transition-colors hover:text-primary hover:underline"
                            >
                              {name}
                            </Link>
                          </div>
                        </div>
                      </td>

                      {/* Phone */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-ink">
                            {phone || "—"}
                          </span>
                          {phone && (
                            <CopyButton
                              value={phone}
                              label="Phone number"
                              className="h-5 w-5 opacity-0 transition-opacity group-hover:opacity-100"
                              iconSize={11}
                            />
                          )}
                        </div>
                      </td>

                      {/* Registered */}
                      <td className="px-4 py-3.5 text-mute">
                        {formatDate(tenant.createdAt)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center">
                        <StatusChips
                          status={(tenant.status || "active").toLowerCase()}
                        />
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex justify-end">
                          <TableItemOptionsMenu
                            actions={actions}
                            menuId={`tenant-menu-${tenant.id}`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="grid grid-cols-1 gap-3 lg:hidden">
            {filteredTenants.map((tenant) => {
              const name = formatTenantName(tenant);
              const detailHref = `${basePath}/${tenant.id}`;
              const editHref = `/admin/add-new-tenant?tenantId=${encodeURIComponent(
                tenant.id
              )}&returnTo=${encodeURIComponent(detailHref)}`;
              const phone = tenant.phone || tenant.phoneNumber || "";
              const actions = buildTenantActions(tenant, detailHref, editHref);

              return (
                <div
                  key={tenant.id}
                  className="space-y-3 rounded-xl border border-line bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-bold text-primary">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={detailHref}
                          className="block truncate text-sm font-semibold text-ink hover:text-primary hover:underline"
                        >
                          {name}
                        </Link>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusChips
                        status={(tenant.status || "active").toLowerCase()}
                      />
                      <TableItemOptionsMenu
                        actions={actions}
                        menuId={`tenant-mobile-menu-${tenant.id}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-line pt-2.5 text-xs">
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-mute">
                        Phone
                      </span>
                      <p className="mt-0.5 truncate font-mono text-ink">
                        {phone || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-mute">
                        Registered
                      </span>
                      <p className="mt-0.5 truncate text-ink">
                        {formatDate(tenant.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      </section>

      {/* Tenant Details Preview Modal */}
      <Modal.Window
        open={Boolean(previewTenant)}
        onClose={() => setPreviewTenant(null)}
        className="max-w-lg"
        ariaLabel="Tenant details preview"
      >
        {previewTenant && previewDetails && (
          <div className="flex max-h-[85vh] flex-col">
            {/* Header */}
            <div className="flex items-start gap-3.5 border-b border-line bg-soft/40 px-5 py-4 pr-12 sm:px-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary">
                {previewDetails.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-semibold text-ink">
                    {previewDetails.name}
                  </h3>
                  <StatusChips
                    status={(previewTenant.status || "active").toLowerCase()}
                  />
                  {previewTenant.userId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <UserCheck className="h-3 w-3" />
                      Linked account
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Registered {formatDate(previewTenant.createdAt)}
                  </span>
                  {previewTenant.dateOfBirth && (
                    <span>DOB: {formatDate(previewTenant.dateOfBirth)}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
              <div className="space-y-4">
                {/* Contact & Emergency */}
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                    <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Contact & Emergency</span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <p className="text-[11px] text-mute">Account Link</p>
                      <div className="mt-0.5">
                        {previewTenant.userId ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Linked to user account
                          </span>
                        ) : (
                          <span className="text-mute">Not linked</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] text-mute">Email</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-ink">
                          {previewTenant.email || "—"}
                        </span>
                        {previewTenant.email && (
                          <CopyButton
                            value={previewTenant.email}
                            label="Email"
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-card text-mute transition-colors hover:border-primary/40 hover:text-primary"
                            iconSize={12}
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] text-mute">Phone</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-ink">
                          {previewDetails.phone || "—"}
                        </span>
                        {previewDetails.phone && (
                          <CopyButton
                            value={previewDetails.phone}
                            label="Phone number"
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-card text-mute transition-colors hover:border-primary/40 hover:text-primary"
                            iconSize={12}
                          />
                        )}
                      </div>
                    </div>

                    <div className="border-t border-line/70 pt-2.5">
                      <p className="flex items-center gap-1 text-[11px] font-medium text-mute">
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        Emergency Contact
                      </p>
                      {previewDetails.emg?.name ||
                      previewDetails.emg?.phone ||
                      previewDetails.emg?.email ? (
                        <div className="mt-1 space-y-0.5 text-ink">
                          <p className="font-semibold">
                            {previewDetails.emg.name || "—"}
                            {previewDetails.emg.relationship
                              ? ` (${previewDetails.emg.relationship})`
                              : ""}
                          </p>
                          {previewDetails.emg.phone && (
                            <p className="flex items-center gap-1 font-mono text-[11px] text-mute">
                              <Phone className="h-3 w-3" aria-hidden="true" />
                              {previewDetails.emg.phone}
                            </p>
                          )}
                          {previewDetails.emg.email && (
                            <p className="truncate text-[11px] text-mute">
                              {previewDetails.emg.email}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 italic text-mute">
                          No emergency contact provided
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Identity / Document */}
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                    <IdCard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Identity & Document</span>
                  </div>

                  {previewDetails.idInfo.type || previewDetails.idInfo.number ? (
                    <div className="space-y-2.5">
                      <div>
                        <p className="text-[11px] text-mute">Document Type</p>
                        <p className="mt-0.5 font-semibold text-ink">
                          {formatIdType(previewDetails.idInfo.type)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-mute">Document Number</p>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-ink">
                            {previewDetails.idInfo.number || "—"}
                          </span>
                          {previewDetails.idInfo.number && (
                            <CopyButton
                              value={previewDetails.idInfo.number}
                              label="Document number"
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-card text-mute transition-colors hover:border-primary/40 hover:text-primary"
                              iconSize={12}
                            />
                          )}
                        </div>
                      </div>
                      <div className="space-y-2.5 border-t border-line/70 pt-2.5">
                        <div>
                          <p className="text-[11px] text-mute">Issued Date</p>
                          <p className="mt-0.5 font-medium text-ink">
                            {formatDate(previewDetails.idInfo.issuedDate)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-mute">Expiry Date</p>
                          <p className="mt-0.5 font-medium text-ink">
                            {formatDate(previewDetails.idInfo.expiryDate)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="italic text-mute">No document on file</p>
                  )}
                </div>

                {/* Occupation & Employment */}
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                    <Briefcase className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Occupation & Employment</span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <p className="text-[11px] text-mute">Occupation</p>
                      <p className="mt-0.5 font-semibold text-ink">
                        {previewTenant.occupation || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-mute">Job Title</p>
                      <p className="mt-0.5 font-medium text-ink">
                        {previewDetails.empInfo.jobTitle || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-mute">Employer</p>
                      <p className="mt-0.5 font-medium text-ink">
                        {previewDetails.empInfo.employer || "—"}
                      </p>
                    </div>

                    {previewDetails.empInfo.monthlyIncome != null &&
                      Number(previewDetails.empInfo.monthlyIncome) > 0 && (
                        <div>
                          <p className="text-[11px] text-mute">Monthly Income</p>
                          <p className="mt-0.5 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                            {formatCurrency(previewDetails.empInfo.monthlyIncome)}/mo
                          </p>
                        </div>
                      )}

                    {(previewDetails.empInfo.workEmail ||
                      previewDetails.empInfo.workPhone ||
                      previewDetails.empInfo.workAddress) && (
                      <div className="space-y-0.5 border-t border-line/70 pt-2 text-[11px] text-mute">
                        {previewDetails.empInfo.workEmail && (
                          <p className="truncate">
                            Work email: {previewDetails.empInfo.workEmail}
                          </p>
                        )}
                        {previewDetails.empInfo.workPhone && (
                          <p className="font-mono">
                            Work phone: {previewDetails.empInfo.workPhone}
                          </p>
                        )}
                        {previewDetails.empInfo.workAddress && (
                          <p className="line-clamp-2">
                            Work address: {previewDetails.empInfo.workAddress}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Leases */}
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                      <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Leases</span>
                    </div>
                    <span className="rounded-full border border-line bg-card px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      {previewDetails.leaseCount}{" "}
                      {previewDetails.leaseCount === 1 ? "lease" : "leases"}
                    </span>
                  </div>

                  {previewDetails.leasesList.length > 0 ? (
                    <div className="space-y-2">
                      {previewDetails.leasesList.map((lease, idx) => {
                        const unitLabel =
                          lease.unit?.name ||
                          lease.unit?.unitNumber ||
                          lease.unitName ||
                          lease.property?.title ||
                          lease.property?.name ||
                          `Lease #${idx + 1}`;
                        return (
                          <div
                            key={lease.id || idx}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-ink">
                                {unitLabel}
                              </p>
                              {(lease.startDate || lease.endDate) && (
                                <p className="text-[11px] text-mute">
                                  {formatDate(lease.startDate)} –{" "}
                                  {formatDate(lease.endDate)}
                                </p>
                              )}
                            </div>
                            {lease.status && (
                              <StatusChips
                                status={String(lease.status).toLowerCase()}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="italic text-mute">
                      {previewDetails.leaseCount > 0
                        ? `${previewDetails.leaseCount} lease record(s) linked. Open full profile to inspect lease details.`
                        : "No active leases attached to this tenant."}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setPreviewTenant(null)}
                className="cursor-pointer rounded-lg border border-line bg-card px-3.5 py-2 text-xs font-semibold text-mute transition-colors hover:bg-soft hover:text-ink"
              >
                Close
              </button>
              {canManage && (
                <Link
                  href={previewDetails.editHref}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit tenant
                </Link>
              )}
              <Link
                href={previewDetails.detailHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                View full profile
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </Modal.Window>
    </div>
  );
}
