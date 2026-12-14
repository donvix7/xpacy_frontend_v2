"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock3, Filter, ShieldAlert, UserX, X } from "lucide-react";
import AdminPropertyOwnersList from "@/app/_components/AdminPropertyOwnersList";
import AdminUsersList from "@/app/_components/AdminUsersList";
import DashboardGridItem from "@/app/_components/DashboardGridItems";

function matchesStatusFilter(user, filter) {
  if (!filter || filter === "all") return true;
  if (!user) return false;

  if (filter === "active") return user.isActive === true;
  if (filter === "inactive") return user.isActive === false;
  if (filter === "kyc_processing") {
    const kyc = String(
      user.kyc_status ?? user.kycStatus ?? user.kyc?.status ?? ""
    ).toLowerCase();
    return kyc === "processing";
  }
  if (filter === "unverified") {
    return !(user.email_verified_at ?? user.emailVerifiedAt);
  }
  return true;
}

export default function AdminUsersDirectory({
  usersList = [],
  organizationOwnersList = [],
  facilityManagersList = [],
  stats = {},
}) {
  const [activeFilter, setActiveFilter] = useState("all");

  const statusItems = [
    {
      id: "active",
      label: "Active",
      value: stats.activeUsers ?? 0,
      hint: "Enabled accounts",
      icon: CheckCircle2,
      badgeClass:
        "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    },
    {
      id: "inactive",
      label: "Inactive",
      value: stats.inactiveUsers ?? 0,
      hint: "Disabled or inactive accounts",
      icon: UserX,
      badgeClass:
        "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    },
    {
      id: "kyc_processing",
      label: "KYC Processing",
      value: stats.processedKyc ?? 0,
      hint: "Verification under review",
      icon: Clock3,
      badgeClass:
        "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    },
    {
      id: "unverified",
      label: "Unverified",
      value: stats.unverifiedUsers ?? 0,
      hint: "Email not yet verified",
      icon: ShieldAlert,
      badgeClass: "bg-soft text-ink",
    },
  ];

  const activeItem = statusItems.find((item) => item.id === activeFilter);
  const titleSuffix = activeItem ? ` · ${activeItem.label}` : "";

  const filteredUsers = useMemo(
    () => usersList.filter((u) => matchesStatusFilter(u, activeFilter)),
    [usersList, activeFilter]
  );

  const filteredOwners = useMemo(
    () => organizationOwnersList.filter((u) => matchesStatusFilter(u, activeFilter)),
    [organizationOwnersList, activeFilter]
  );

  const filteredManagers = useMemo(
    () => facilityManagersList.filter((u) => matchesStatusFilter(u, activeFilter)),
    [facilityManagersList, activeFilter]
  );

  return (
    <>
      {/* ---------- Status list ---------- */}
      <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
            Account Status
          </h2>
          {activeItem ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-line bg-soft px-2.5 py-1 font-mono text-xs font-medium text-ink">
                {activeItem.label}
              </span>
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-soft/50 px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filter
              </button>
            </div>
          ) : (
            <span className="shrink-0 font-mono text-xs font-medium text-mute">
              4 statuses
            </span>
          )}
        </div>

        <div className="flex flex-col divide-y divide-line">
          {statusItems.map((item) => {
            const Icon = item.icon;
            const isSelected = activeFilter === item.id;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-4 py-3.5 transition-colors first:pt-0 last:pb-0 ${
                  isSelected
                    ? "-mx-2.5 rounded-xl bg-primary/5 px-2.5 dark:bg-side-active/15"
                    : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.badgeClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-mute">{item.hint}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-xl font-bold tabular-nums text-ink">
                    {Number(item.value ?? 0).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setActiveFilter((prev) =>
                        prev === item.id ? "all" : item.id
                      )
                    }
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-white dark:border-side-active dark:bg-side-active"
                        : "border-line bg-soft/50 text-ink hover:border-primary/40 hover:text-primary"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <span>Filtered</span>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Filter</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Lists ---------- */}
      <DashboardGridItem>
        <AdminUsersList
          users={filteredUsers}
          title={`All Users List${titleSuffix}`}
          variant="tenant"
        />
      </DashboardGridItem>

      <DashboardGridItem>
        <AdminPropertyOwnersList
          owners={filteredOwners}
          title={`Organization Owners List${titleSuffix}`}
        />
      </DashboardGridItem>

      <DashboardGridItem>
        <AdminUsersList
          users={filteredManagers}
          title={`Facility Managers List${titleSuffix}`}
          variant="tenant"
        />
      </DashboardGridItem>
    </>
  );
}
