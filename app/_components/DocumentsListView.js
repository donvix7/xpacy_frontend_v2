"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ChevronLeft,
    FileText,
    Film,
    Image as ImageIcon,
    Plus,
    Search,
} from "lucide-react";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataTable from "@/app/_components/DataTable";
import DocumentOptionsMenu from "@/app/_components/DocumentOptionsMenu";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import UrlLinkPreviewModal from "@/app/_components/UrlLinkPreviewModal";

const DOCUMENT_TYPE_OPTIONS = [
    { value: "ALL", label: "All" },
    { value: "PROPERTY_DOCUMENT", label: "Property Document" },
    { value: "LEASE_AGREEMENT", label: "Lease Agreement" },
    { value: "INSPECTION_REPORT", label: "Inspection Report" },
    { value: "MAINTENANCE_DOCUMENT", label: "Maintenance Document" },
    { value: "COMPLIANCE_DOCUMENT", label: "Compliance Document" },
    { value: "RECEIPT", label: "Receipt" },
    { value: "IDENTITY_DOCUMENT", label: "Identity Document" },
    { value: "OTHER", label: "Other" },
];

const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("en-NG", {
              day: "numeric",
              month: "short",
              year: "numeric",
          });
};

const titleCase = (value) =>
    !value
        ? "Other"
        : String(value)
              .replace(/[_-]+/g, " ")
              .toLowerCase()
              .replace(/\b\w/g, (c) => c.toUpperCase());

function formatFileSize(bytes) {
    const num = Number(bytes);
    if (!Number.isFinite(num) || num <= 0) return null;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function isVideoDoc(doc) {
    const mime = String(doc?.mimeType || "").toLowerCase();
    return (
        mime.startsWith("video/") ||
        /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(String(doc?.url || ""))
    );
}

function isImageDoc(doc) {
    if (isVideoDoc(doc)) return false;
    const mime = String(doc?.mimeType || "").toLowerCase();
    const url = String(doc?.url || "");
    return (
        mime.startsWith("image/") ||
        /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(url)
    );
}

export default function DocumentsListView({
    documents = [],
    basePath = "/dashboard/property-owner",
    propertyId = null,
    propertyName = null,
    dataErrorMessages = [],
    canManage = true,
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [previewDoc, setPreviewDoc] = useState(null);

    const list = useMemo(() => (Array.isArray(documents) ? documents : []), [documents]);

    const documentsHref = propertyId
        ? `${basePath}/properties/${encodeURIComponent(propertyId)}/documents`
        : `${basePath}/documents`;
    const propertyHref = propertyId
        ? `${basePath}/properties/${encodeURIComponent(propertyId)}`
        : null;
    const addHref = propertyId
        ? `/admin/add-new-document?propertyId=${encodeURIComponent(propertyId)}&returnTo=${encodeURIComponent(documentsHref)}`
        : `/admin/add-new-document?returnTo=${encodeURIComponent(documentsHref)}`;

    const propertyAndLeaseCount = list.filter((d) =>
        ["PROPERTY_DOCUMENT", "LEASE_AGREEMENT", "LEASE", "CONTRACT", "DEED"].includes(
            String(d?.type || "").toUpperCase()
        )
    ).length;
    const reportsAndComplianceCount = list.filter((d) =>
        ["INSPECTION_REPORT", "MAINTENANCE_DOCUMENT", "COMPLIANCE_DOCUMENT"].includes(
            String(d?.type || "").toUpperCase()
        )
    ).length;
    const receiptsIdsOtherCount = Math.max(
        0,
        list.length - propertyAndLeaseCount - reportsAndComplianceCount
    );

    const typeCounts = useMemo(() => {
        const counts = { ALL: list.length };
        for (const opt of DOCUMENT_TYPE_OPTIONS) {
            if (opt.value === "ALL") continue;
            counts[opt.value] = 0;
        }
        for (const doc of list) {
            const t = String(doc?.type || "OTHER").trim().toUpperCase();
            if (counts[t] !== undefined) counts[t] += 1;
            else counts.OTHER = (counts.OTHER || 0) + 1;
        }
        return counts;
    }, [list]);

    const filteredList = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return list.filter((doc) => {
            const docType = String(doc?.type || "OTHER").trim().toUpperCase();
            if (typeFilter !== "ALL" && docType !== typeFilter) return false;
            if (!query) return true;
            const hay = [
                doc?.name,
                doc?.url,
                doc?.mimeType,
                doc?.property?.name,
                doc?.propertyName,
                doc?.organization?.name,
                doc?.organizationName,
                doc?.type,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
            return hay.includes(query);
        });
    }, [list, searchQuery, typeFilter]);

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const columns = [
        {
            heading: "Document",
            render: (doc) => {
                const docId = doc.id || doc._id;
                const sizeText = formatFileSize(doc.fileSize);
                const meta = [doc.mimeType, sizeText].filter(Boolean).join(" · ");
                const vid = isVideoDoc(doc);
                const img = isImageDoc(doc);
                const Icon = vid ? Film : img ? ImageIcon : FileText;

                return (
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            {docId ? (
                                <Link
                                    href={`${documentsHref}/${encodeURIComponent(docId)}`}
                                    className="block truncate font-semibold text-ink hover:text-primary hover:underline"
                                >
                                    {doc.name || "Untitled Document"}
                                </Link>
                            ) : (
                                <p className="truncate font-semibold text-ink">
                                    {doc.name || "Untitled Document"}
                                </p>
                            )}
                            {meta && (
                                <p className="truncate font-mono text-xs text-mute">
                                    {meta}
                                </p>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            heading: "Type",
            render: (doc) => (
                <span className="inline-flex items-center rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
                    {titleCase(doc.type)}
                </span>
            ),
        },
        {
            heading: "Property",
            className: "text-xs text-ink",
            render: (doc) =>
                doc.property?.name || doc.propertyName || "Organization-wide",
        },
        {
            heading: "Added",
            className: "font-mono text-xs text-mute",
            render: (doc) => formatDate(doc.createdAt),
        },
        {
            heading: "",
            align: "right",
            render: (doc) => {
                const docId = doc.id || doc._id;
                return (
                    <div className="flex items-center justify-end">
                        <DocumentOptionsMenu
                            documentId={docId}
                            documentName={doc.name || "this document"}
                            documentUrl={doc.url || null}
                            detailHref={
                                docId
                                    ? `${documentsHref}/${encodeURIComponent(docId)}`
                                    : null
                            }
                            onPreview={doc.url ? () => setPreviewDoc(doc) : null}
                            canManage={canManage}
                        />
                    </div>
                );
            },
        },
    ];

    return (
        <div className="space-y-8 p-2 sm:p-4">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            {propertyHref && (
                <Link
                    href={propertyHref}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 transition-colors hover:text-primary"
                >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to {propertyName || "property"}
                </Link>
            )}

            <HeroBand
                tagline={`Documents vault · ${today}`}
                title={propertyName ? `${propertyName} — Documents` : "Documents"}
                description={
                    propertyName
                        ? `${canManage ? "Manage" : "View"} leases, deeds, inspection reports, video links, and records linked to ${propertyName}.`
                        : `${canManage ? "Manage" : "View"} leases, deeds, inspection reports, receipts, video links, and organization records in one place.`
                }
                stats={[
                    { label: "Total Documents", value: list.length, hint: "All records" },
                    {
                        label: "Property & Leases",
                        value: propertyAndLeaseCount,
                        hint: "Deeds & agreements",
                    },
                    {
                        label: "Reports & Compliance",
                        value: reportsAndComplianceCount,
                        hint: "Inspection & maintenance",
                    },
                    {
                        label: "Receipts, IDs & Other",
                        value: receiptsIdsOtherCount,
                        hint: "Invoices, IDs & links",
                    },
                ]}
                badge={
                    canManage ? (
                        <Link
                            href={addHref}
                            className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Add document
                        </Link>
                    ) : null
                }
            />

            {/* Standalone Search */}
            <div className="rounded-2xl border border-line bg-card p-4 shadow-sm">
                <div className="relative">
                    <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute"
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by document name, URL, MIME type, property, or organization..."
                        className="w-full rounded-xl border border-line bg-canvas py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-mute focus:border-primary focus:outline-none"
                    />
                </div>
            </div>

            {/* Standalone Filter Tabs */}
            <div className="rounded-2xl border border-line bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                    {DOCUMENT_TYPE_OPTIONS.map((opt) => {
                        const active = typeFilter === opt.value;
                        const count = typeCounts[opt.value] ?? 0;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setTypeFilter(opt.value)}
                                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                    active
                                        ? "bg-primary text-white"
                                        : "border border-line bg-soft/60 text-mute hover:text-ink"
                                }`}
                            >
                                {opt.label} ({count})
                            </button>
                        );
                    })}
                </div>
            </div>

            <DashboardGridItem title={`All Documents (${filteredList.length})`}>
                {filteredList.length === 0 ? (
                    <EmptyState
                        icon={<FileText className="h-10 w-10 text-primary" aria-hidden="true" />}
                        title={
                            list.length === 0
                                ? "No documents yet"
                                : "No matching documents"
                        }
                        message={
                            list.length === 0
                                ? canManage
                                    ? "Upload or link your first property or organization document."
                                    : "No documents have been added yet."
                                : "Try adjusting your search or selected document type filter."
                        }
                        cta={canManage && list.length === 0 ? "Add document" : undefined}
                        link={canManage && list.length === 0 ? addHref : undefined}
                    />
                ) : (
                    <DataTable
                        data={filteredList}
                        showPagination={filteredList.length > 10}
                        className="p-0! border-none shadow-none"
                        rowKey={(doc, idx) => doc.id ?? doc._id ?? idx}
                        columns={columns}
                    />
                )}
            </DashboardGridItem>

            <UrlLinkPreviewModal
                open={Boolean(previewDoc)}
                onClose={() => setPreviewDoc(null)}
                url={previewDoc?.url || ""}
                title={previewDoc?.name || "Document Preview"}
                subtitle="Document link preview and metadata."
                metadata={
                    previewDoc
                        ? [
                              { label: "Type", value: titleCase(previewDoc.type) },
                              {
                                  label: "Property",
                                  value:
                                      previewDoc.property?.name ||
                                      previewDoc.propertyName ||
                                      "Organization-wide",
                              },
                              ...(previewDoc.organization?.name ||
                              previewDoc.organizationName ||
                              previewDoc.organizationId
                                  ? [
                                        {
                                            label: "Organization",
                                            value:
                                                previewDoc.organization?.name ||
                                                previewDoc.organizationName ||
                                                previewDoc.organizationId,
                                        },
                                    ]
                                  : []),
                              ...(previewDoc.mimeType
                                  ? [{ label: "MIME Type", value: previewDoc.mimeType }]
                                  : []),
                              ...(formatFileSize(previewDoc.fileSize)
                                  ? [
                                        {
                                            label: "File Size",
                                            value: formatFileSize(previewDoc.fileSize),
                                        },
                                    ]
                                  : []),
                          ]
                        : []
                }
            />
        </div>
    );
}
