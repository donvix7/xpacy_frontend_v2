"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import { saveAs } from "file-saver";
import toast from "react-hot-toast";
import Invoice from "./Invoice";
import {
  createInvoice,
  getPropertyUnitsAction,
  issueInvoice as issueInvoiceAction,
  updateInvoice as updateInvoiceAction,
} from "../_lib/action";

const INVOICE_TYPES = [
  { value: "RENT", label: "Rent" },
  { value: "BOOKING", label: "Booking" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "SERVICE_CHARGE", label: "Service Charge" },
  { value: "UTILITY", label: "Utility" },
  { value: "OTHER", label: "Other" },
];

const CURRENCY_OPTIONS = ["USD", "NGN", "GBP", "EUR"];

function unwrapRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  return raw?.data?.booking || raw?.data?.service || raw?.data || raw;
}

function getUserId(u) {
  return String(u?.id || u?._id || "").trim();
}

function getUserDisplayName(u) {
  const full = [
    u?.firstName || u?.firstname || u?.first_name,
    u?.lastName || u?.lastname || u?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  return full || u?.name || u?.email || getUserId(u);
}

function getPropertyId(p) {
  return String(p?.id || p?._id || "").trim();
}

function getPropertyLabel(p) {
  return (
    p?.name ||
    p?.property_name ||
    p?.title ||
    p?.address ||
    getPropertyId(p)
  );
}

function getDefaultDueDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date.toISOString().split("T")[0];
}

function extractInvoiceId(record) {
  return String(
    record?.id ||
      record?._id ||
      record?.invoiceId ||
      record?.invoice?.id ||
      record?.invoice?._id ||
      record?.data?.id ||
      record?.data?._id ||
      record?.data?.invoice?.id ||
      ""
  ).trim();
}

export default function IssueInvoice({
  token,
  users = [],
  booking = null,
  service = null,
  properties = [],
  existingInvoice = null,
  redirectAfterIssue = "",
}) {
  const router = useRouter();
  const targetRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const normalizedBooking = useMemo(() => unwrapRecord(booking), [booking]);
  const normalizedService = useMemo(() => unwrapRecord(service), [service]);
  const usersList = useMemo(
    () => (Array.isArray(users) ? users : Array.isArray(users?.data) ? users.data : []),
    [users]
  );
  const propertiesList = useMemo(
    () =>
      Array.isArray(properties)
        ? properties
        : Array.isArray(properties?.data)
          ? properties.data
          : [],
    [properties]
  );

  const initialPropertyId = String(
    normalizedBooking?.propertyId ||
      normalizedBooking?.property?.id ||
      normalizedBooking?.property?._id ||
      normalizedService?.propertyId ||
      normalizedService?.property?.id ||
      normalizedService?.property?._id ||
      ""
  ).trim();

  const initialUnitId = String(
    normalizedBooking?.unitId ||
      normalizedBooking?.unit?.id ||
      normalizedBooking?.unit?._id ||
      normalizedService?.unitId ||
      normalizedService?.unit?.id ||
      normalizedService?.unit?._id ||
      ""
  ).trim();

  const initialCustomerId = String(
    normalizedBooking?.guestId ||
      normalizedBooking?.guest?.id ||
      normalizedBooking?.userId ||
      normalizedBooking?.user_id ||
      normalizedBooking?.user?.id ||
      normalizedBooking?.user?._id ||
      normalizedService?.userId ||
      normalizedService?.user_id ||
      normalizedService?.requesterId ||
      normalizedService?.customerId ||
      normalizedService?.user?.id ||
      normalizedService?.user?._id ||
      ""
  ).trim();

  const initialUser =
    usersList.find((u) => getUserId(u) === initialCustomerId) ||
    normalizedBooking?.guest ||
    normalizedBooking?.user ||
    normalizedService?.user ||
    {};

  const rawAmount =
    normalizedBooking?.subtotal ??
    normalizedBooking?.total ??
    normalizedBooking?.amount ??
    normalizedBooking?.property?.property_price ??
    normalizedBooking?.property?.price ??
    normalizedService?.estimatedCost ??
    normalizedService?.amount ??
    normalizedService?.price ??
    0;
  const parsedAmount =
    typeof rawAmount === "string"
      ? Number(rawAmount.replace(/,/g, ""))
      : Number(rawAmount);
  const initialAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const initialDescription = normalizedBooking
    ? `Booking for ${
        normalizedBooking?.property_name ||
        normalizedBooking?.property_title ||
        normalizedBooking?.property?.name ||
        normalizedBooking?.property?.property_name ||
        normalizedBooking?.property?.title ||
        "Property"
      }`
    : normalizedService
      ? `Maintenance: ${
          normalizedService?.title ||
          normalizedService?.service_name ||
          normalizedService?.name ||
          normalizedService?.service_type ||
          "Service request"
        }`
      : "Standard Invoice";

  const initialType = normalizedService
    ? "MAINTENANCE"
    : normalizedBooking
      ? "BOOKING"
      : "RENT";

  const initialCurrency = String(
    normalizedBooking?.currency || normalizedService?.currency || "USD"
  )
    .trim()
    .toUpperCase();

  const [invoice, setInvoice] = useState(() => ({
    propertyId: initialPropertyId,
    unitId: initialUnitId,
    customerId: initialCustomerId,
    type: initialType,
    currency: CURRENCY_OPTIONS.includes(initialCurrency) ? initialCurrency : "USD",
    dueDate: getDefaultDueDate(),
    status: "Pending",
    user: {
      firstname:
        initialUser?.firstName || initialUser?.firstname || initialUser?.first_name || "",
      lastname:
        initialUser?.lastName || initialUser?.lastname || initialUser?.last_name || "",
      address:
        normalizedBooking?.property?.address ||
        normalizedService?.address ||
        initialUser?.address ||
        "",
      email: initialUser?.email || "",
      phone: initialUser?.phone || initialUser?.phone_number || "",
    },
    items: [
      {
        description: initialDescription,
        quantity: 1,
        unitPrice: initialAmount,
      },
    ],
    subtotal: initialAmount,
    tax: 0,
    discount: 0,
    total: initialAmount,
  }));

  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [loadingAction, setLoadingAction] = useState("");
  const [savedInvoiceId, setSavedInvoiceId] = useState(() =>
    String(existingInvoice?.id || existingInvoice?._id || "").trim()
  );
  const [isIssued, setIsIssued] = useState(
    () => String(existingInvoice?.status || "").toUpperCase() === "ISSUED"
  );

  useEffect(() => {
    const propId = String(invoice.propertyId || "").trim();
    if (!propId) {
      setUnits([]);
      return;
    }
    let active = true;
    setLoadingUnits(true);
    getPropertyUnitsAction(propId)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.units)
          ? res.units
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
        setUnits(list);
      })
      .catch(() => {
        if (active) setUnits([]);
      })
      .finally(() => {
        if (active) setLoadingUnits(false);
      });
    return () => {
      active = false;
    };
  }, [invoice.propertyId]);

  const selectedOrganizationId = useMemo(() => {
    const matched = propertiesList.find(
      (p) => getPropertyId(p) === String(invoice.propertyId || "").trim()
    );
    return String(
      matched?.organizationId ||
        matched?.organization?.id ||
        matched?.organization?._id ||
        normalizedBooking?.organizationId ||
        normalizedService?.organizationId ||
        ""
    ).trim();
  }, [propertiesList, invoice.propertyId, normalizedBooking, normalizedService]);

  const updateInvoice = useCallback((path, value) => {
    setInvoice((prev) => {
      if (path.startsWith("user.")) {
        const key = path.split(".")[1];
        return { ...prev, user: { ...prev.user, [key]: value } };
      }

      if (path.startsWith("items.")) {
        const [, indexStr, key] = path.split(".");
        const idx = Number(indexStr);
        const newItems = prev.items.map((item, i) =>
          i === idx ? { ...item, [key]: value } : item
        );
        return { ...prev, items: newItems };
      }

      if (path === "propertyId") {
        return { ...prev, propertyId: value, unitId: "" };
      }

      return { ...prev, [path]: value };
    });
  }, []);

  const handleCustomerChange = (customerId) => {
    const selectedUser = usersList.find((u) => getUserId(u) === customerId);
    setInvoice((prev) => ({
      ...prev,
      customerId,
      user: selectedUser
        ? {
            firstname:
              selectedUser?.firstName ||
              selectedUser?.firstname ||
              selectedUser?.first_name ||
              "",
            lastname:
              selectedUser?.lastName ||
              selectedUser?.lastname ||
              selectedUser?.last_name ||
              "",
            address: selectedUser?.address || prev.user?.address || "",
            email: selectedUser?.email || "",
            phone: selectedUser?.phone || selectedUser?.phone_number || "",
          }
        : prev.user,
    }));
  };

  const handleAddItem = useCallback(() => {
    setInvoice((prev) => ({
      ...prev,
      items: [...prev.items, { description: "", quantity: 1, unitPrice: 0 }],
    }));
  }, []);

  const handleRemoveItem = useCallback((targetIdx) => {
    setInvoice((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((_, idx) => idx !== targetIdx),
      };
    });
  }, []);

  const buildInvoiceDto = () => {
    const propertyId = String(invoice.propertyId || "").trim();
    const unitId = String(invoice.unitId || "").trim();
    const customerId = String(invoice.customerId || "").trim();
    const type = String(invoice.type || "").trim().toUpperCase();
    const currency = String(invoice.currency || "USD").trim().toUpperCase();
    const dueDate = String(invoice.dueDate || "").trim();

    if (!propertyId) {
      toast.error("Select a property before continuing.");
      return null;
    }
    if (!customerId) {
      toast.error("Select a customer before continuing.");
      return null;
    }
    if (!INVOICE_TYPES.some((t) => t.value === type)) {
      toast.error("Select a valid invoice type.");
      return null;
    }
    if (!dueDate) {
      toast.error("Select a due date.");
      return null;
    }

    const cleanItems = invoice.items.map((item) => ({
      description: String(item?.description || "").trim(),
      quantity: Number(item?.quantity),
      unitPrice: Number(item?.unitPrice),
    }));

    if (
      cleanItems.length === 0 ||
      cleanItems.some(
        (item) =>
          !item.description ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice < 0
      )
    ) {
      toast.error(
        "Each invoice item requires a description, positive quantity, and non-negative unit price."
      );
      return null;
    }

    const subtotal = cleanItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const tax = Math.max(0, Number(invoice.tax ?? 0) || 0);
    const discount = Math.max(0, Number(invoice.discount ?? 0) || 0);
    const total = Math.max(0, subtotal + tax - discount);

    return {
      propertyId,
      ...(unitId ? { unitId } : {}),
      customerId,
      type,
      items: cleanItems,
      subtotal,
      tax,
      discount,
      total,
      currency,
      dueDate,
    };
  };

  const handleSaveOrUpdate = async () => {
    const dto = buildInvoiceDto();
    if (!dto) return;

    try {
      setLoadingAction("save");
      if (savedInvoiceId) {
        const updated = await updateInvoiceAction(savedInvoiceId, dto);
        if (updated?.success === false) {
          toast.error(updated.message || "Failed to update invoice.");
          return;
        }
        const nextStatus = updated?.status || updated?.data?.status || invoice.status;
        setInvoice((prev) => ({
          ...prev,
          status: nextStatus,
          invoiceNumber:
            updated?.invoiceNumber ||
            updated?.data?.invoiceNumber ||
            prev.invoiceNumber,
        }));
        toast.success("Invoice updated successfully");
      } else {
        const created = await createInvoice(dto, selectedOrganizationId || undefined);
        if (created?.success === false) {
          toast.error(created.message || "Failed to create invoice.");
          return;
        }
        const createdId = extractInvoiceId(created);
        if (createdId) setSavedInvoiceId(createdId);
        setInvoice((prev) => ({
          ...prev,
          status: created?.status || created?.data?.status || "DRAFT",
          invoiceNumber:
            created?.invoiceNumber ||
            created?.data?.invoiceNumber ||
            prev.invoiceNumber,
        }));
        toast.success("Invoice draft created successfully");
      }
    } catch (err) {
      toast.error(
        err?.message ||
          (savedInvoiceId ? "Failed to update invoice." : "Failed to create invoice.")
      );
    } finally {
      setLoadingAction("");
    }
  };

  const handleIssueInvoice = async () => {
    try {
      setLoadingAction("issue");
      let targetId = savedInvoiceId;
      if (!targetId) {
        const dto = buildInvoiceDto();
        if (!dto) return;
        const created = await createInvoice(dto, selectedOrganizationId || undefined);
        if (created?.success === false) {
          toast.error(created.message || "Failed to create invoice.");
          return;
        }
        targetId = extractInvoiceId(created);
        if (!targetId) {
          toast.error("Invoice was created, but no invoice ID was returned.");
          return;
        }
        setSavedInvoiceId(targetId);
        const createdStatus = String(
          created?.status || created?.data?.status || ""
        ).toUpperCase();
        setInvoice((prev) => ({
          ...prev,
          invoiceNumber:
            created?.invoiceNumber ||
            created?.data?.invoiceNumber ||
            prev.invoiceNumber,
        }));
        if (createdStatus === "ISSUED") {
          setIsIssued(true);
          setInvoice((prev) => ({
            ...prev,
            status: "ISSUED",
          }));
          toast.success("Invoice issued successfully");
          if (redirectAfterIssue) {
            router.push(redirectAfterIssue);
            router.refresh();
          }
          return;
        }
      }

      const issued = await issueInvoiceAction(targetId);
      if (issued?.success === false) {
        toast.error(issued.message || "Failed to issue invoice.");
        return;
      }
      setIsIssued(true);
      setInvoice((prev) => ({
        ...prev,
        status: issued?.status || issued?.data?.status || "ISSUED",
        invoiceNumber:
          issued?.invoiceNumber ||
          issued?.data?.invoiceNumber ||
          prev.invoiceNumber,
      }));
      toast.success("Invoice issued successfully");
      if (redirectAfterIssue) {
        router.push(redirectAfterIssue);
        router.refresh();
      }
    } catch (err) {
      toast.error(err?.message || "Failed to issue invoice.");
    } finally {
      setLoadingAction("");
    }
  };

  const downloadPng = async () => {
    if (!targetRef.current) return;
    try {
      const dataUrl = await toPng(targetRef.current, { cacheBust: true });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      saveAs(blob, `Invoice_${invoice.type || "invoice"}_${invoice.dueDate || "draft"}.png`);
    } catch {
      toast.error("Image download failed");
    }
  };

  if (!mounted) return null;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
      {/* CreateInvoiceDto Controls */}
      <div className="grid grid-cols-1 gap-4 border-b border-gray-100 bg-gray-50/70 p-6 sm:grid-cols-2 lg:grid-cols-3 font-mono">
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Property *
          {propertiesList.length > 0 ? (
            <select
              value={invoice.propertyId}
              onChange={(e) => updateInvoice("propertyId", e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
            >
              <option value="">Select property...</option>
              {propertiesList.map((prop) => {
                const pid = getPropertyId(prop);
                if (!pid) return null;
                return (
                  <option key={pid} value={pid}>
                    {getPropertyLabel(prop)}
                  </option>
                );
              })}
            </select>
          ) : (
            <input
              type="text"
              value={invoice.propertyId}
              onChange={(e) => updateInvoice("propertyId", e.target.value)}
              placeholder="Enter property ID"
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
            />
          )}
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Unit (Optional)
          <select
            value={invoice.unitId}
            disabled={!invoice.propertyId || loadingUnits}
            onChange={(e) => updateInvoice("unitId", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary disabled:opacity-60"
          >
            <option value="">
              {loadingUnits ? "Loading units..." : "No specific unit"}
            </option>
            {units.map((unit) => {
              const uid = String(unit?.id || unit?._id || "").trim();
              if (!uid) return null;
              return (
                <option key={uid} value={uid}>
                  {unit?.name ||
                    (unit?.unitNumber ? `Unit ${unit.unitNumber}` : uid)}
                </option>
              );
            })}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Customer *
          {usersList.length > 0 ? (
            <select
              value={invoice.customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
            >
              <option value="">Select customer...</option>
              {usersList.map((u) => {
                const uid = getUserId(u);
                if (!uid) return null;
                return (
                  <option key={uid} value={uid}>
                    {getUserDisplayName(u)}
                    {u?.email && getUserDisplayName(u) !== u.email ? ` (${u.email})` : ""}
                  </option>
                );
              })}
            </select>
          ) : (
            <input
              type="text"
              value={invoice.customerId}
              onChange={(e) => updateInvoice("customerId", e.target.value)}
              placeholder="Enter customer ID"
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
            />
          )}
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Invoice Type *
          <select
            value={invoice.type}
            onChange={(e) => updateInvoice("type", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
          >
            {INVOICE_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Currency
          <select
            value={invoice.currency}
            onChange={(e) => updateInvoice("currency", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
          >
            {CURRENCY_OPTIONS.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-gray-700">
          Due Date *
          <input
            type="date"
            value={invoice.dueDate}
            onChange={(e) => updateInvoice("dueDate", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-primary"
          />
        </label>
      </div>

      <Invoice
        ref={targetRef}
        invoice={invoice}
        mode="edit"
        className="flex"
        users={usersList}
        onChange={updateInvoice}
        onAddItem={handleAddItem}
        onRemoveItem={handleRemoveItem}
      />

      <div className="flex flex-wrap gap-3 p-6 justify-end items-center border-t border-gray-100 bg-gray-50/50">
        <button
          type="button"
          onClick={downloadPng}
          className="border border-primary-200 hover:bg-primary-50 text-primary px-6 py-2.5 rounded-lg font-bold font-mono transition-colors"
        >
          Download PNG
        </button>
        <button
          type="button"
          onClick={handleSaveOrUpdate}
          disabled={Boolean(loadingAction)}
          className="border border-primary hover:bg-primary-50 text-primary px-6 py-2.5 rounded-lg font-bold font-mono transition-colors disabled:opacity-50"
        >
          {loadingAction === "save"
            ? savedInvoiceId
              ? "Updating..."
              : "Saving..."
            : savedInvoiceId
              ? "Update Invoice"
              : "Save Draft"}
        </button>
        <button
          type="button"
          onClick={handleIssueInvoice}
          disabled={Boolean(loadingAction) || isIssued}
          className="bg-primary hover:bg-primary-700 text-white px-6 py-2.5 rounded-lg font-bold font-mono transition-colors disabled:opacity-50"
        >
          {loadingAction === "issue"
            ? "Issuing..."
            : isIssued
              ? "Issued"
              : "Issue Invoice"}
        </button>
      </div>
    </div>
  );
}
