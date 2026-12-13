import { CheckCircle2, AlertTriangle, IdCard, ShieldCheck } from "lucide-react";
import DashboardGridItem from "./DashboardGridItems";
import CopyButton from "./CopyButton";

function formatIdType(type) {
    if (!type) return "Identification Document";
    const map = {
        "drivers-license": "Driver's License",
        nin: "National ID (NIN)",
        passport: "International Passport",
        voters: "Voter's Card",
    };
    return (
        map[String(type).toLowerCase()] ||
        String(type)
            .replace(/[-_]+/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase())
    );
}

function formatDate(val) {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString("en-NG", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function getInitials(name) {
    const parts = String(name || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (parts.length === 0) return "TN";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TenantIdentityCard({
    tenantName = "Tenant",
    idDoc = {},
    dateOfBirth,
    occupation,
    status,
}) {
    const docType = idDoc?.type || idDoc?.idType;
    const docNumber = idDoc?.number || idDoc?.idNumber;
    if (!docType && !docNumber) return null;

    const issuedDate = idDoc?.issuedDate;
    const expiryDate = idDoc?.expiryDate;

    const expiryTime = expiryDate ? new Date(expiryDate).getTime() : NaN;
    const isExpired =
        Boolean(expiryDate) &&
        !Number.isNaN(expiryTime) &&
        expiryTime < Date.now();

    const docLabel = formatIdType(docType);
    const initials = getInitials(tenantName);
    const mrzNumber = String(docNumber || "0000000000")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase();
    const mrzName = String(tenantName || "TENANT")
        .replace(/[^a-zA-Z0-9 ]/g, "")
        .trim()
        .replace(/\s+/g, "<")
        .toUpperCase();

    const detailRows = [
        {
            label: "Document Type",
            value: docLabel,
        },
        {
            label: "Document Number",
            value: docNumber || "—",
            mono: true,
            copyValue: docNumber || null,
        },
        {
            label: "Issued Date",
            value: formatDate(issuedDate),
        },
        {
            label: "Expiry Date",
            value: formatDate(expiryDate),
            badge: expiryDate
                ? {
                      text: isExpired ? "Expired" : "Valid",
                      tone: isExpired
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
                  }
                : null,
        },
        {
            label: "Verification Status",
            value: isExpired ? "Document expired" : "Verified on file",
            isStatus: true,
        },
    ];

    return (
        <DashboardGridItem title="Identity Verification">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-5">
                {/* Left — Physical Identity Card */}
                <div className="relative w-full  overflow-hidden lg:col-span-3 rounded-2xl border border-white/15 bg-gradient-to-br from-side via-side-2 to-primary-900 text-side-ink shadow-lg">
                    {/* Top metallic accent stripe */}
                    <div className="h-1.5 w-full bg-gradient-to-r from-secondary via-secondary-500 to-emerald-400" />

                    {/* Subtle ambient corner glow */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-secondary/20 blur-2xl"
                    />

                    <div className="relative z-10 flex flex-col gap-4 p-5">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-secondary-100">
                                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-side-mute">
                                        Official Identity Card
                                    </p>
                                    <p className="truncate text-sm font-semibold text-white">
                                        {docLabel}
                                    </p>
                                </div>
                            </div>

                            {isExpired ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                    Expired
                                </span>
                            ) : (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                    Verified
                                </span>
                            )}
                        </div>

                        {/* Card Body: Portrait frame + Chip & Holder Metadata */}
                        <div className="flex items-stretch gap-4">
                            <div className="flex shrink-0 flex-col items-center gap-2">
                              
                            </div>

                            <div className="min-w-0 flex-1 space-y-2.5">
                                <div>
                                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-side-mute">
                                        Holder Name
                                    </p>
                                    <p className="mt-0.5 truncate text-[15px] font-semibold text-white capitalize">
                                        {tenantName}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-side-mute">
                                        Document Number
                                    </p>
                                    <div className="mt-0.5 w-full  flex justify-between items-center gap-2">
                                        <span className=" truncate font-mono text-md font-semibold tracking-[0.5em] text-white">
                                            {docNumber || "—"}
                                        </span>
                                        {docNumber && (
                                            <CopyButton
                                                value={docNumber}
                                                label="Document number"
                                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                                                iconSize={11}
                                            />
                                        )}
                                    </div>
                                </div>

                                {(dateOfBirth || occupation) && (
                                    <div className="grid grid-cols-2 gap-2">
                                        {dateOfBirth && (
                                            <div>
                                                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-side-mute">
                                                    Date of Birth
                                                </p>
                                                <p className="mt-0.5 truncate text-xs font-medium text-white/90">
                                                    {formatDate(dateOfBirth)}
                                                </p>
                                            </div>
                                        )}
                                     
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Card Footer */}
                        <div className="space-y-2 border-t border-white/15 pt-3">
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <div>
                                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                        Issued
                                    </p>
                                    <p className="mt-0.5 font-medium text-white">
                                        {formatDate(issuedDate)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                        Expires
                                    </p>
                                    <p className="mt-0.5 font-medium text-white">
                                        {formatDate(expiryDate)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                        Status
                                    </p>
                                    <p className="mt-0.5 font-semibold text-white capitalize">
                                        {isExpired ? "Expired" : status || "Valid"}
                                    </p>
                                </div>
                            </div>

               
                        </div>
                    </div>
                </div>

                {/* Right — Verification Summary Rows */}
                <div className="flex flex-col divide-y divide-line rounded-xl border border-line bg-soft/30 p-4 lg:col-span-2">
                    {detailRows.map((row) => (
                        <div
                            key={row.label}
                            className="flex items-center justify-between gap-4 py-3 text-xs"
                        >
                            <span className="font-medium text-mute">{row.label}</span>
                            <div className="flex min-w-0 items-center gap-2">
                                {row.isStatus ? (
                                    <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                            isExpired
                                                ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        }`}
                                    >
                                        {isExpired ? (
                                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                        ) : (
                                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                        )}
                                        {row.value}
                                    </span>
                                ) : (
                                    <>
                                        <span
                                            className={`truncate font-semibold text-ink ${
                                                row.mono ? "font-mono" : ""
                                            }`}
                                        >
                                            {row.value}
                                        </span>
                                        {row.badge && (
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${row.badge.tone}`}
                                            >
                                                {row.badge.text}
                                            </span>
                                        )}
                                        {row.copyValue && (
                                            <CopyButton
                                                value={row.copyValue}
                                                label={row.label}
                                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-card text-mute transition-colors hover:border-primary/40 hover:text-primary"
                                                iconSize={12}
                                            />
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </DashboardGridItem>
    );
}
