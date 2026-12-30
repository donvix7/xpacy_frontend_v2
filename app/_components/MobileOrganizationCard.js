"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { SlOptions } from "react-icons/sl";
import { FaMapMarkerAlt } from "react-icons/fa";
import { ArrowUpRight, Building2, Eye, Mail, Trash2 } from "lucide-react";
import StatusChips from "./StatusChips";
import FilterMenu from "./FilterMenu";
import Modal from "./Modal";
import DeleteOrganizationButton from "./DeleteOrganizationButton";
import { OrganizationContactModal } from "./OrganizationOptionsMenu";
import {
  DEFAULT_PROPERTY_IMAGE,
  getEntityImageUrl,
  resolvePropertyImage,
} from "@/app/_lib/media-url";

function formatCreatedDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function MobileOrganizationMenuPanel({
  detailHref,
  onPreview,
  onContact,
  onDelete,
  allowDelete,
  onClose,
}) {
  return (
    <div className="flex min-w-[190px] flex-col rounded-xl bg-card p-1.5 text-ink">
      <button
        type="button"
        onClick={() => {
          onClose?.();
          onPreview();
        }}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-b border-line/60 px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
      >
        <Eye className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">Preview</span>
      </button>
      <Link
        href={detailHref}
        onClick={() => onClose?.()}
        className="flex w-full items-center gap-3 rounded-lg border-b border-line/60 px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
      >
        <ArrowUpRight className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">
          View organization
        </span>
      </Link>
      <button
        type="button"
        onClick={() => {
          onClose?.();
          onContact();
        }}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft ${
          allowDelete ? "border-b border-line/60" : ""
        }`}
      >
        <Mail className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">Contact</span>
      </button>
      {allowDelete && (
        <button
          type="button"
          onClick={() => {
            onClose?.();
            onDelete();
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <Trash2 className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span className="text-[13px] font-medium text-red-600">
            Delete organization
          </span>
        </button>
      )}
    </div>
  );
}

export default function MobileOrganizationCard({
  organization,
  basePath = "/dashboard/admin/organizations",
  allowDelete = false,
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const reactId = useId();

  const id =
    organization?.id || organization?._id || organization?.organizationId;
  const detailHref = id ? `${basePath}/${encodeURIComponent(id)}` : basePath;
  const name =
    organization?.name ||
    organization?.organizationName ||
    "Unnamed organization";
  const status =
    organization?.status ||
    (organization?.isActive === false ? "inactive" : "active");
  const locationText =
    [organization?.city, organization?.state, organization?.country]
      .filter(Boolean)
      .join(", ") ||
    organization?.address ||
    "Location unavailable";
  const typeLabel =
    organization?.type || organization?.organizationType
      ? String(organization.type || organization.organizationType).replaceAll(
          "_",
          " "
        )
      : organization?.slug
        ? `@${organization.slug}`
        : "Organization";

  const rawBanner =
    organization?.coverImage ||
    organization?.cover_image ||
    organization?.banner ||
    organization?.logo ||
    organization?.image ||
    "";
  const imageUrl =
    (rawBanner ? resolvePropertyImage(rawBanner, "") : "") ||
    getEntityImageUrl(organization, DEFAULT_PROPERTY_IMAGE);

  const members =
    organization?.memberCount ??
    organization?.membersCount ??
    organization?._count?.memberships ??
    organization?._count?.members ??
    organization?.members?.length ??
    "—";
  const properties =
    organization?._count?.properties ??
    organization?.propertyCount ??
    organization?.propertiesCount ??
    organization?.properties?.length ??
    "—";
  const email =
    organization?.email ||
    organization?.contactEmail ||
    organization?.owner?.email ||
    "—";
  const phone =
    organization?.phone ||
    organization?.phoneNumber ||
    organization?.contactPhone ||
    "";
  const description = organization?.description || organization?.about || "";
  const createdDate = formatCreatedDate(organization?.createdAt);
  const menuId = `mobile-org-menu-${id || reactId}`;

  const handleCardKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setPreviewOpen(true);
    }
  };

  return (
    <>
      <article
        role="button"
        tabIndex={0}
        onClick={() => setPreviewOpen(true)}
        onKeyDown={handleCardKeyDown}
        aria-label={`Preview ${name}`}
        className="relative flex min-h-[250px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-line bg-side text-left text-side-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-side-active"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-5% via-side/70 via-55% to-side to-90%"
        />

        {/* Top bar: status badge + options menu */}
        <div className="relative z-10 flex items-start justify-between gap-2 p-3.5">
          <StatusChips status={status} />
          <div
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <FilterMenu>
              <FilterMenu.Open name={menuId}>
                <button
                  type="button"
                  aria-label="Organization options"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-side/65 text-base text-white backdrop-blur-md transition-colors hover:bg-side/85"
                >
                  <SlOptions />
                </button>
              </FilterMenu.Open>
              <FilterMenu.Window name={menuId}>
                <MobileOrganizationMenuPanel
                  detailHref={detailHref}
                  onPreview={() => setPreviewOpen(true)}
                  onContact={() => setContactOpen(true)}
                  onDelete={() => setDeleteOpen(true)}
                  allowDelete={allowDelete && Boolean(id)}
                />
              </FilterMenu.Window>
            </FilterMenu>
          </div>
        </div>

        {/* Bottom details over gradient */}
        <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-4 pt-16">
          <span className="inline-flex w-fit items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            {typeLabel}
          </span>
          <h3
            className="truncate text-lg font-semibold leading-snug text-white"
            title={name}
          >
            {name}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-side-mute">
            <FaMapMarkerAlt
              className="h-3 w-3 shrink-0 text-white/80"
              aria-hidden="true"
            />
            <span className="truncate">{locationText}</span>
          </div>
        </div>
      </article>

      <Modal.Window
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        className="max-w-lg"
        ariaLabel={`${name} preview`}
      >
        <div className="flex max-h-[85vh] flex-col">
          {/* Preview banner with matching top-to-bottom image gradient */}
          <div className="relative flex min-h-[190px] flex-col justify-between overflow-hidden border-b border-line bg-side p-5 pr-12 text-side-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-5% via-side/70 via-55% to-side to-90%"
            />
            <div className="relative z-10 flex flex-wrap items-center gap-2">
              <StatusChips status={status} />
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                {typeLabel}
              </span>
            </div>
            <div className="relative z-10 mt-10 space-y-1">
              <h3 className="text-lg font-semibold leading-snug text-white">
                {name}
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-side-mute">
                <FaMapMarkerAlt
                  className="h-3 w-3 shrink-0 text-white/80"
                  aria-hidden="true"
                />
                <span>{locationText}</span>
              </div>
            </div>
          </div>

          {/* Extra details in scrollable single-column body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
            <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Organization Details</span>
              </div>

              <dl className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Status</dt>
                  <dd>
                    <StatusChips status={status} />
                  </dd>
                </div>
                {(organization?.slug || id) && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Slug / ID</dt>
                    <dd className="max-w-[200px] truncate font-mono font-medium text-ink">
                      {organization?.slug || id}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Email</dt>
                  <dd className="max-w-[220px] truncate font-medium text-ink">
                    {email}
                  </dd>
                </div>
                {phone && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Phone</dt>
                    <dd className="font-mono font-medium text-ink">{phone}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Members</dt>
                  <dd className="font-mono font-semibold text-ink tabular-nums">
                    {members}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Properties</dt>
                  <dd className="font-mono font-semibold text-ink tabular-nums">
                    {properties}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-mute">Address / Location</dt>
                  <dd className="text-right font-medium text-ink">
                    {organization?.address || locationText}
                  </dd>
                </div>
                {createdDate && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Created Date</dt>
                    <dd className="font-mono font-medium text-ink">
                      {createdDate}
                    </dd>
                  </div>
                )}
                {description && (
                  <div className="space-y-1 border-t border-line pt-2.5">
                    <dt className="text-mute">Description</dt>
                    <dd className="leading-relaxed text-ink">{description}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
            >
              Close
            </button>
            <Link
              href={detailHref}
              onClick={() => setPreviewOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
            >
              <span>View organization</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Modal.Window>

      <OrganizationContactModal
        organization={organization}
        open={contactOpen}
        onClose={() => setContactOpen(false)}
      />

      {allowDelete && id ? (
        <DeleteOrganizationButton
          organizationId={id}
          organizationName={name}
          organizationSlug={organization?.slug || ""}
          redirectTo={null}
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          hideTrigger
        />
      ) : null}
    </>
  );
}
