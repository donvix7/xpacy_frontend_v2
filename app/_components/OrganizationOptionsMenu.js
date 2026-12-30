"use client";

import { useState } from "react";
import {
  Building2,
  Eye,
  Mail,
  MapPin,
  Phone,
  Trash2,
  User,
  X,
} from "lucide-react";
import TableItemOptionsMenu from "./TableItemOptionsMenu";
import DeleteOrganizationButton from "./DeleteOrganizationButton";
import Modal from "./Modal";
import CopyButton from "./CopyButton";

function getOrganizationId(organization) {
  return (
    organization?.id || organization?._id || organization?.organizationId || ""
  );
}

function getOrganizationEmail(organization) {
  return (
    organization?.email ||
    organization?.contactEmail ||
    organization?.owner?.email ||
    ""
  );
}

function getOrganizationPhone(organization) {
  return (
    organization?.phone ||
    organization?.phoneNumber ||
    organization?.contactPhone ||
    organization?.owner?.phone ||
    ""
  );
}

function getOrganizationOwnerName(organization) {
  const owner = organization?.owner;
  if (!owner) return organization?.ownerName || "";
  if (typeof owner === "string") return owner;
  const fullName = [
    owner.firstName || owner.first_name,
    owner.lastName || owner.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || owner.name || owner.email || "";
}

function getOrganizationLocation(organization) {
  return [
    organization?.address,
    organization?.city,
    organization?.state,
    organization?.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export function OrganizationContactModal({ organization, open, onClose }) {
  if (!organization) return null;

  const name =
    organization?.name ||
    organization?.organizationName ||
    "Unnamed organization";
  const email = getOrganizationEmail(organization);
  const phone = getOrganizationPhone(organization);
  const ownerName = getOrganizationOwnerName(organization);
  const locationText = getOrganizationLocation(organization);
  const hasAnyContact = Boolean(email || phone || ownerName || locationText);

  return (
    <Modal.Window
      open={open}
      onClose={onClose}
      hideCloseButton
      className="max-w-md"
      ariaLabel={`Contact ${name}`}
    >
      <div className="bg-card text-ink">
        {/* Header */}
        <div className="relative flex items-start gap-3 border-b border-line bg-soft/50 px-5 py-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-primary">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 pr-6">
            <h3 className="truncate text-[15px] font-semibold text-ink">
              Contact {name}
            </h3>
            <p className="mt-0.5 text-xs text-mute">
              Reach out directly using the details below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-5 text-sm">
          {!hasAnyContact ? (
            <p className="rounded-xl border border-dashed border-line bg-soft/30 px-4 py-6 text-center text-xs text-mute">
              No contact details are on file for this organization.
            </p>
          ) : (
            <div className="space-y-2.5">
              {ownerName ? (
                <div className="flex items-center gap-3 rounded-xl border border-line bg-soft/40 p-3">
                  <User
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                      Owner / Contact
                    </p>
                    <p className="truncate text-xs font-medium text-ink">
                      {ownerName}
                    </p>
                  </div>
                </div>
              ) : null}

              {email ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-soft/40 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Mail
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                        Email
                      </p>
                      <a
                        href={`mailto:${email}`}
                        className="block truncate text-xs font-medium text-ink hover:text-primary hover:underline"
                      >
                        {email}
                      </a>
                    </div>
                  </div>
                  <CopyButton value={String(email)} label="Email" />
                </div>
              ) : null}

              {phone ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-soft/40 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Phone
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                        Phone
                      </p>
                      <a
                        href={`tel:${phone}`}
                        className="block truncate font-mono text-xs font-medium text-ink hover:text-primary hover:underline"
                      >
                        {phone}
                      </a>
                    </div>
                  </div>
                  <CopyButton value={String(phone)} label="Phone" />
                </div>
              ) : null}

              {locationText ? (
                <div className="flex items-start gap-3 rounded-xl border border-line bg-soft/40 p-3">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                      Location
                    </p>
                    <p className="text-xs leading-relaxed text-ink">
                      {locationText}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-soft/30 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
          >
            Close
          </button>
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Call
            </a>
          ) : null}
          {email ? (
            <a
              href={`mailto:${email}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Send email
            </a>
          ) : null}
        </div>
      </div>
    </Modal.Window>
  );
}

export default function OrganizationOptionsMenu({
  organization,
  basePath = "/dashboard/admin/organizations",
  allowDelete = false,
}) {
  const [contactOpen, setContactOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const id = getOrganizationId(organization);
  const detailHref = id ? `${basePath}/${encodeURIComponent(id)}` : basePath;

  const actions = [
    {
      label: "View",
      icon: <Eye className="h-4 w-4" aria-hidden="true" />,
      href: detailHref,
    },
    {
      label: "Contact",
      icon: <Mail className="h-4 w-4" aria-hidden="true" />,
      onClick: () => setContactOpen(true),
    },
    ...(allowDelete && id
      ? [
          {
            label: "Delete organization",
            icon: (
              <Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />
            ),
            onClick: () => setDeleteOpen(true),
          },
        ]
      : []),
  ];

  return (
    <>
      <TableItemOptionsMenu
        menuId={`organization-menu-${id || "row"}`}
        actions={actions}
      />

      <OrganizationContactModal
        organization={organization}
        open={contactOpen}
        onClose={() => setContactOpen(false)}
      />

      {allowDelete && id ? (
        <DeleteOrganizationButton
          organizationId={id}
          organizationName={
            organization?.name || organization?.organizationName || ""
          }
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
