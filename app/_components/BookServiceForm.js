"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { AlertCircle, CheckCircle2, Wrench } from "lucide-react";
import FormInput from "./FormInput";
import SpinnerMini from "./SpinnerMini";
import {
  createMaintenanceRequest,
  getPropertyUnitsAndBuildingsAction,
} from "../_lib/action";

const SERVICE_CATEGORIES = [
  "Plumbing",
  "Cleaning",
  "Electrical repairs",
  "Security guards",
  "Pest control",
  "Painting and wall care",
  "Landscaping and lawn care",
  "Waste management",
  "Appliance repairs",
  "HVAC",
  "General Maintenance",
];

const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "URGENT"];

function parseDateAndTime(scheduledAt, fallbackDate, fallbackTime) {
  let dateVal = fallbackDate || "";
  let timeVal = fallbackTime || "";
  if (scheduledAt && (!dateVal || !timeVal)) {
    const parsed = new Date(scheduledAt);
    if (!Number.isNaN(parsed.getTime())) {
      if (!dateVal) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, "0");
        const d = String(parsed.getDate()).padStart(2, "0");
        dateVal = `${y}-${m}-${d}`;
      }
      if (!timeVal) {
        const hh = String(parsed.getHours()).padStart(2, "0");
        const mm = String(parsed.getMinutes()).padStart(2, "0");
        timeVal = `${hh}:${mm}`;
      }
    }
  }
  return { dateVal, timeVal };
}

function getPropertyLabel(prop) {
  const name = prop?.name || prop?.property_name || prop?.title || "Property";
  const location = [prop?.city, prop?.state].filter(Boolean).join(", ");
  return location ? `${name} — ${location}` : name;
}

const inputClass = (hasError) =>
  `w-full rounded-lg border bg-card px-4 py-3 text-sm text-ink placeholder:text-mute focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
    hasError ? "border-error" : "border-line"
  }`;

const BookServiceForm = ({
  user = null,
  isAuthenticated = false,
  properties = [],
  initialUnits = [],
  initialBuildings = [],
  initialParams = {},
}) => {
  const [pending, startTransition] = useTransition();
  const [units, setUnits] = useState(
    Array.isArray(initialUnits) ? initialUnits : []
  );
  const [buildings, setBuildings] = useState(
    Array.isArray(initialBuildings) ? initialBuildings : []
  );
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const { dateVal: defaultDate, timeVal: defaultTime } = parseDateAndTime(
    initialParams?.scheduledAt,
    initialParams?.date,
    initialParams?.time
  );

  const defaultCategory = useMemo(() => {
    const incoming = String(initialParams?.category || "").trim();
    if (!incoming) return "";
    const exact = SERVICE_CATEGORIES.find(
      (cat) => cat.toLowerCase() === incoming.toLowerCase()
    );
    return exact || incoming;
  }, [initialParams?.category]);

  const categoryOptions = useMemo(() => {
    if (defaultCategory && !SERVICE_CATEGORIES.includes(defaultCategory)) {
      return [defaultCategory, ...SERVICE_CATEGORIES];
    }
    return SERVICE_CATEGORIES;
  }, [defaultCategory]);

  const defaultPriority = PRIORITY_OPTIONS.includes(
    String(initialParams?.priority || "").toUpperCase()
  )
    ? String(initialParams.priority).toUpperCase()
    : "LOW";

  const defaultDescription =
    initialParams?.description ||
    (initialParams?.location
      ? `Service location: ${initialParams.location}`
      : "");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: {
      propertyId: initialParams?.propertyId || "",
      title: initialParams?.title || "",
      description: defaultDescription,
      buildingId: initialParams?.buildingId || "",
      unitId: initialParams?.unitId || "",
      priority: defaultPriority,
      category: defaultCategory,
      estimatedCost:
        initialParams?.estimatedCost !== undefined &&
        initialParams?.estimatedCost !== ""
          ? initialParams.estimatedCost
          : "",
      scheduledDate: defaultDate,
      scheduledTime: defaultTime || "",
    },
  });

  const watchedPropertyId = watch("propertyId");
  const watchedBuildingId = watch("buildingId");
  const watchedUnitId = watch("unitId");

  useEffect(() => {
    const pid = String(watchedPropertyId || "").trim();
    if (!pid) {
      setUnits([]);
      setBuildings([]);
      return;
    }
    if (pid === initialParams?.propertyId && (initialUnits.length > 0 || initialBuildings.length > 0)) {
      setUnits(Array.isArray(initialUnits) ? initialUnits : []);
      setBuildings(Array.isArray(initialBuildings) ? initialBuildings : []);
      return;
    }
    if (!isAuthenticated) return;

    let active = true;
    setLoadingOptions(true);
    getPropertyUnitsAndBuildingsAction(pid)
      .then((res) => {
        if (!active) return;
        setUnits(Array.isArray(res?.units) ? res.units : []);
        setBuildings(Array.isArray(res?.buildings) ? res.buildings : []);
      })
      .catch(() => {
        if (!active) return;
        setUnits([]);
        setBuildings([]);
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [watchedPropertyId, isAuthenticated, initialParams?.propertyId, initialUnits, initialBuildings]);

  const filteredUnits = useMemo(() => {
    if (!watchedBuildingId) return units;
    return units.filter(
      (u) =>
        String(u?.buildingId || u?.building?.id || u?.building?._id || "") ===
        String(watchedBuildingId)
    );
  }, [units, watchedBuildingId]);

  useEffect(() => {
    if (loadingOptions || watchedUnitId) return;
    if (filteredUnits.length === 1) {
      const onlyId = String(filteredUnits[0]?.id || filteredUnits[0]?._id || "").trim();
      if (onlyId) {
        setValue("unitId", onlyId, { shouldValidate: true });
      }
    }
  }, [filteredUnits, loadingOptions, watchedUnitId, setValue]);

  const onSubmit = (data) => {
    if (!isAuthenticated) {
      toast.error("Please sign in to submit a maintenance service request.");
      return;
    }

    const propertyId = String(data.propertyId || "").trim();
    if (!propertyId) {
      toast.error("Please select a property.");
      return;
    }

    const unitId = String(data.unitId || "").trim();
    if (!unitId) {
      toast.error("Please select a unit.");
      return;
    }

    let scheduledAt = "";
    if (data.scheduledDate) {
      const safeTime = data.scheduledTime || "09:00";
      const parsed = new Date(`${data.scheduledDate}T${safeTime}:00`);
      if (!Number.isNaN(parsed.getTime())) {
        scheduledAt = parsed.toISOString();
      }
    }

    const description = String(data.description || "").trim();
    const buildingId = String(data.buildingId || "").trim();
    const category = String(data.category || "").trim();
    const priority = String(data.priority || "").trim().toUpperCase();
    const hasCost =
      data.estimatedCost !== "" &&
      data.estimatedCost !== null &&
      data.estimatedCost !== undefined &&
      Number.isFinite(Number(data.estimatedCost));

    const payload = {
      title: String(data.title || "").trim(),
      unitId,
      ...(description ? { description } : {}),
      ...(buildingId ? { buildingId } : {}),
      ...(PRIORITY_OPTIONS.includes(priority) ? { priority } : {}),
      ...(category ? { category } : {}),
      ...(hasCost ? { estimatedCost: Number(data.estimatedCost) } : {}),
      ...(scheduledAt ? { scheduledAt } : {}),
    };

    startTransition(async () => {
      const response = await createMaintenanceRequest(payload, propertyId);
      if (response?.success) {
        toast.success(
          response.message || "Maintenance request submitted successfully!"
        );
        setSubmittedRequest({
          title: payload.title,
          category: payload.category || "General",
          priority: payload.priority || "LOW",
          scheduledAt: payload.scheduledAt || "",
        });
        reset({
          propertyId,
          title: "",
          description: "",
          buildingId: "",
          unitId: "",
          priority: "LOW",
          category: "",
          estimatedCost: "",
          scheduledDate: "",
          scheduledTime: "",
        });
      } else {
        toast.error(
          response?.message ||
            "Failed to submit service request. Please try again."
        );
      }
    });
  };

  return (
    <div className="w-full space-y-6">
      <div className="rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <header className="mb-8 space-y-2 border-b border-line pb-6 text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">
            Maintenance &amp; Service Request
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Book a Property Service
          </h1>
          <p className="mx-auto max-w-xl text-sm text-mute">
            Submit a maintenance or facility request for your property. Details
            selected on the management page are pre-filled below.
          </p>
        </header>

        {!isAuthenticated && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Please sign in to submit a service request.</span>
            </div>
            <Link
              href="/auth/log-in"
              className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
            >
              Sign in
            </Link>
          </div>
        )}

        {submittedRequest && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">Request submitted</p>
              <p className="text-xs opacity-90">
                {submittedRequest.title} · {submittedRequest.category} · Priority{" "}
                {submittedRequest.priority}
              </p>
            </div>
          </div>
        )}

        <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
          {/* Property & Title */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <FormInput label="Property *" id="propertyId">
              <select
                {...register("propertyId", {
                  required: "Please select a property",
                  onChange: () => {
                    setValue("buildingId", "");
                    setValue("unitId", "");
                  },
                })}
                id="propertyId"
                className={inputClass(errors.propertyId)}
              >
                <option value="">Select a property</option>
                {properties.map((prop) => {
                  const pid = String(prop?.id || prop?._id || "");
                  if (!pid) return null;
                  return (
                    <option key={pid} value={pid}>
                      {getPropertyLabel(prop)}
                    </option>
                  );
                })}
              </select>
              {errors.propertyId && (
                <span className="text-xs text-error">
                  {errors.propertyId.message}
                </span>
              )}
            </FormInput>

            <FormInput label="Title *" id="title">
              <input
                {...register("title", {
                  required: "Please enter a request title",
                })}
                type="text"
                id="title"
                placeholder="Leaking faucet in kitchen"
                className={inputClass(errors.title)}
              />
              {errors.title && (
                <span className="text-xs text-error">{errors.title.message}</span>
              )}
            </FormInput>
          </div>

          {/* Category & Priority */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <FormInput label="Category (Optional)" id="category">
              <select
                {...register("category")}
                id="category"
                className={inputClass(errors.category)}
              >
                <option value="">Choose a category</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormInput>

            <FormInput label="Priority (Optional)" id="priority">
              <select
                {...register("priority")}
                id="priority"
                className={inputClass(errors.priority)}
              >
                {PRIORITY_OPTIONS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </FormInput>
          </div>

          {/* Building & Unit */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <FormInput label="Building (Optional)" id="buildingId">
              <select
                {...register("buildingId", {
                  onChange: () => setValue("unitId", ""),
                })}
                id="buildingId"
                disabled={!watchedPropertyId || loadingOptions}
                className={inputClass(false)}
              >
                <option value="">
                  {loadingOptions
                    ? "Loading buildings..."
                    : "Select building (optional)"}
                </option>
                {buildings.map((b) => {
                  const bid = String(b?.id || b?._id || "");
                  if (!bid) return null;
                  return (
                    <option key={bid} value={bid}>
                      {b?.name || b?.code || `Building ${bid.slice(0, 6)}`}
                    </option>
                  );
                })}
              </select>
            </FormInput>

            <FormInput label="Unit *" id="unitId">
              <select
                {...register("unitId", {
                  required: "Please select a unit",
                })}
                id="unitId"
                disabled={!watchedPropertyId || loadingOptions}
                className={inputClass(errors.unitId)}
              >
                <option value="">
                  {loadingOptions ? "Loading units..." : "Select a unit"}
                </option>
                {filteredUnits.map((u) => {
                  const uid = String(u?.id || u?._id || "");
                  if (!uid) return null;
                  const label =
                    u?.name ||
                    (u?.unitNumber ? `Unit ${u.unitNumber}` : "") ||
                    u?.code ||
                    `Unit ${uid.slice(0, 6)}`;
                  return (
                    <option key={uid} value={uid}>
                      {label}
                    </option>
                  );
                })}
              </select>
              {errors.unitId && (
                <span className="text-xs text-error">
                  {errors.unitId.message}
                </span>
              )}
            </FormInput>
          </div>

          {/* Estimated Cost, Scheduled Date, Scheduled Time */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <FormInput label="Estimated Cost (₦)" id="estimatedCost">
              <input
                {...register("estimatedCost", {
                  min: { value: 0, message: "Cost must be 0 or greater" },
                })}
                type="number"
                min="0"
                step="any"
                id="estimatedCost"
                placeholder="0"
                className={inputClass(errors.estimatedCost)}
              />
              {errors.estimatedCost && (
                <span className="text-xs text-error">
                  {errors.estimatedCost.message}
                </span>
              )}
            </FormInput>

            <FormInput label="Scheduled Date (Optional)" id="scheduledDate">
              <input
                {...register("scheduledDate")}
                type="date"
                id="scheduledDate"
                className={inputClass(errors.scheduledDate)}
              />
            </FormInput>

            <FormInput label="Scheduled Time (Optional)" id="scheduledTime">
              <input
                {...register("scheduledTime")}
                type="time"
                id="scheduledTime"
                className={inputClass(errors.scheduledTime)}
              />
            </FormInput>
          </div>

          {/* Description */}
          <FormInput label="Description (Optional)" id="description">
            <textarea
              {...register("description")}
              id="description"
              rows={5}
              placeholder="Describe the issue, affected area, and any access notes..."
              className={`${inputClass(errors.description)} resize-y`}
            />
          </FormInput>

          {user?.email && (
            <p className="text-xs text-mute">
              Submitting as <span className="font-semibold text-ink">{user.email}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={pending || !isAuthenticated}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending && <SpinnerMini />}
            <span>{pending ? "Submitting..." : "Submit Service Request"}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default BookServiceForm;
