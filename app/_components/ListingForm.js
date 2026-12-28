"use client";

import FormInput from "@/app/_components/FormInput";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { createListing, updateListing } from "@/app/_lib/action";
import { getPropertyUnitsForForm } from "@/app/_lib/form-data-actions";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, X } from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";

const LISTING_TYPES = [
    { value: "RENT", label: "For Rent" },
    { value: "SHORTLET", label: "Shortlet" },
    { value: "SALE", label: "For Sale" },
];

const CURRENCIES = [
    { value: "NGN", label: "NGN (₦)" },
    { value: "USD", label: "USD ($)" },
    { value: "GBP", label: "GBP (£)" },
    { value: "EUR", label: "EUR (€)" },
];

const LISTING_STATUSES = [
    { value: "PUBLISHED", label: "Published" },
    { value: "ACTIVE", label: "Active" },
    { value: "PAUSED", label: "Paused" },
    { value: "DRAFT", label: "Draft" },
    { value: "ARCHIVED", label: "Archived" },
];

const AMENITY_OPTIONS = [
    { key: "parking", label: "Parking" },
    { key: "security", label: "24/7 Security" },
    { key: "powerBackup", label: "Power Backup" },
    { key: "wifi", label: "Wi-Fi" },
    { key: "airConditioning", label: "Air Conditioning" },
    { key: "swimmingPool", label: "Swimming Pool" },
    { key: "gym", label: "Gym" },
    { key: "waterSupply", label: "Water Supply" },
];

const PRESET_AMENITY_KEYS = new Set(AMENITY_OPTIONS.map((a) => a.key));

function formatCustomAmenityLabel(key) {
    return String(key || "")
        .replace(/[_-]+/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .trim();
}

const inputClass = (hasError) =>
    `rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink ${
        hasError ? "border-error" : "border-line"
    }`;

const selectClass =
    "rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink border-line";

function toDateInputValue(value) {
    if (!value) return "";
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
}

const LISTING_TYPE_SUFFIX = {
    RENT: "for Rent",
    SHORTLET: "for Shortlet",
    SALE: "for Sale",
};

const UNIT_TYPE_LABELS = {
    APARTMENT: "Apartment",
    STUDIO: "Studio Apartment",
    DUPLEX: "Duplex",
    PENTHOUSE: "Penthouse",
    TERRACE: "Terrace",
    BUNGALOW: "Bungalow",
    DETACHED: "Detached House",
    SEMI_DETACHED: "Semi-Detached House",
    VILLA: "Villa",
    OFFICE: "Office Space",
    SHOP: "Shop",
    RETAIL: "Retail Space",
    WAREHOUSE: "Warehouse",
    ROOM: "Room",
    OTHER: "Unit",
};

function formatUnitTypeLabel(unitType) {
    const raw = String(unitType || "").trim();
    if (!raw) return "Unit";
    const key = raw.toUpperCase().replace(/[\s-]+/g, "_");
    if (UNIT_TYPE_LABELS[key]) return UNIT_TYPE_LABELS[key];
    return raw
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildListingTitleFromUnit(
    unit,
    listingType = "RENT",
    propertyName = "",
    propertyCity = ""
) {
    if (!unit) return "";

    const furnishedPrefix = unit.furnished ? "Furnished" : "";
    const beds = Number(unit.bedrooms);
    const sqm = Number(unit.squareMeters ?? unit.sizeSqm ?? unit.area);
    let sizePart = "";
    if (Number.isFinite(beds) && beds > 0) {
        sizePart = `${beds} Bedroom`;
    } else if (Number.isFinite(sqm) && sqm > 0) {
        sizePart = `${sqm} sqm`;
    }

    const typeLabel = formatUnitTypeLabel(unit.unitType);
    const rawUnitNum = String(unit.unitNumber || unit.name || "").trim();
    const unitLabel = rawUnitNum
        ? /^unit\b/i.test(rawUnitNum)
            ? rawUnitNum
            : `Unit ${rawUnitNum}`
        : "";

    let base = "";
    if (typeLabel.toLowerCase() === "unit" && unitLabel) {
        base = [furnishedPrefix, sizePart, unitLabel].filter(Boolean).join(" ");
    } else {
        const head = [furnishedPrefix, sizePart, typeLabel].filter(Boolean).join(" ");
        base = unitLabel ? `${head} - ${unitLabel}` : head;
    }

    const purpose =
        LISTING_TYPE_SUFFIX[String(listingType || "RENT").toUpperCase()] || "";
    const cleanCity = String(propertyCity || "").trim();
    const cleanPropName = String(propertyName || "").trim();
    const locationSuffix = cleanCity
        ? `in ${cleanCity}`
        : cleanPropName
          ? `at ${cleanPropName}`
          : "";

    return [base, purpose, locationSuffix].filter(Boolean).join(" ").trim();
}

export default function ListingForm({
    listingId: listingIdProp = null,
    initialData = null,
    isEditMode = false,
    isReadOnly = false,
    properties = [],
    defaultPropertyId = "",
    units = [],
    defaultUnitId = "",
    defaultLocation = "",
    propertyName = "",
    propertyCity = "",
    userRole = "",
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const effectiveData = initialData || {};
    const listingId =
        listingIdProp ||
        effectiveData?.id ||
        effectiveData?._id ||
        searchParams?.get("listingId") ||
        searchParams?.get("id") ||
        searchParams?.get("edit") ||
        null;
    const initialPropertyId = String(
        effectiveData?.propertyId ||
            effectiveData?.property?.id ||
            effectiveData?.property?._id ||
            defaultPropertyId ||
            searchParams?.get("propertyId") ||
            ""
    ).trim();
    const propertyId = initialPropertyId || null;
    const returnTo = searchParams?.get("returnTo") || null;
    const normalizedRole = String(userRole || "").toLowerCase().replace(/[_-\s]+/g, "");
    const propertiesList = Array.isArray(properties) ? properties : [];

    const backHref =
        returnTo ||
        (isEditMode && propertyId && listingId
            ? `/dashboard/property-owner/properties/${propertyId}/listings/${listingId}`
            : propertyId
              ? `/dashboard/property-owner/properties/${propertyId}/listings`
              : "/dashboard/property-owner/properties");

    const resolveListingDetailsHref = (createdListingId, targetPropertyId) => {
        if (!createdListingId) return backHref;
        const encListingId = encodeURIComponent(createdListingId);
        const encPropId = targetPropertyId ? encodeURIComponent(targetPropertyId) : "";

        if (encPropId) {
            if (typeof returnTo === "string") {
                const dashMatch = returnTo.match(
                    /^\/dashboard\/(facility-manager|property-manager|property-owner)(?:\/|$)/
                );
                if (dashMatch) {
                    return `/dashboard/${dashMatch[1]}/properties/${encPropId}/listings/${encListingId}`;
                }
                if (/^\/dashboard\/user(?:\/|$)/.test(returnTo)) {
                    return `/dashboard/user/my-properties/${encPropId}/listings/${encListingId}`;
                }
            }

            if (normalizedRole === "facilitymanager") {
                return `/dashboard/facility-manager/properties/${encPropId}/listings/${encListingId}`;
            }
            if (normalizedRole === "propertymanager" || normalizedRole === "manager") {
                return `/dashboard/property-manager/properties/${encPropId}/listings/${encListingId}`;
            }
            if (normalizedRole === "propertyowner" || normalizedRole === "owner") {
                return `/dashboard/property-owner/properties/${encPropId}/listings/${encListingId}`;
            }
            if (normalizedRole === "user" || normalizedRole === "tenant") {
                return `/dashboard/user/my-properties/${encPropId}/listings/${encListingId}`;
            }
        }

        return `/listings/${encListingId}`;
    };

    const [isPending, setIsPending] = useState(false);
    const [customAmenityInput, setCustomAmenityInput] = useState("");
    const [selectedAmenities, setSelectedAmenities] = useState(() => {
        const existing = effectiveData?.amenities;
        if (existing && typeof existing === "object" && !Array.isArray(existing)) {
            return { ...existing };
        }
        return {};
    });

    const unitsList = Array.isArray(units) ? units : [];
    const [availableUnits, setAvailableUnits] = useState(() =>
        initialPropertyId ? unitsList : []
    );
    const [isLoadingUnits, setIsLoadingUnits] = useState(false);
    const lastLoadedPropertyIdRef = useRef(initialPropertyId);
    const isLocationManuallyEditedRef = useRef(
        Boolean(isEditMode || effectiveData?.location)
    );

    const toggleAmenity = (key) => {
        setSelectedAmenities((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const handleAddCustomAmenity = () => {
        const tokens = String(customAmenityInput || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        if (tokens.length === 0) return;

        setSelectedAmenities((prev) => {
            const next = { ...prev };
            const existingLower = new Map(
                Object.keys(next)
                    .filter((k) => Boolean(next[k]))
                    .map((k) => [k.toLowerCase(), k])
            );

            for (const token of tokens) {
                const lower = token.toLowerCase();
                const presetMatch = AMENITY_OPTIONS.find(
                    (a) =>
                        a.key.toLowerCase() === lower ||
                        a.label.toLowerCase() === lower
                );
                if (presetMatch) {
                    next[presetMatch.key] = true;
                } else if (!existingLower.has(lower)) {
                    next[token] = true;
                    existingLower.set(lower, token);
                }
            }
            return next;
        });

        setCustomAmenityInput("");
    };

    const removeCustomAmenity = (key) => {
        setSelectedAmenities((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const customAmenityKeys = Object.entries(selectedAmenities)
        .filter(([k, v]) => Boolean(v) && !PRESET_AMENITY_KEYS.has(k))
        .map(([k]) => k);

    const initialUnitId =
        effectiveData?.unitId ||
        effectiveData?.unit?.id ||
        defaultUnitId ||
        "";
    const initialUnit =
        unitsList.find((u) => String(u.id || u._id) === String(initialUnitId)) ||
        null;
    const initialAutoTitle =
        !isEditMode && !effectiveData?.title && initialUnit
            ? buildListingTitleFromUnit(
                  initialUnit,
                  effectiveData?.listingType || "RENT",
                  propertyName,
                  propertyCity
              )
            : "";

    const isTitleManuallyEditedRef = useRef(
        Boolean(isEditMode || effectiveData?.title)
    );
    const [isTitleAutoGenerated, setIsTitleAutoGenerated] = useState(
        Boolean(initialAutoTitle)
    );

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        formState: { errors },
        reset,
    } = useForm({
        defaultValues: {
            propertyId: initialPropertyId,
            title: effectiveData?.title || initialAutoTitle || "",
            listingType: effectiveData?.listingType || "RENT",
            unitId: initialUnitId,
            location: effectiveData?.location || defaultLocation || "",
            currency: effectiveData?.currency || "NGN",
            price: effectiveData?.price ?? "",
            deposit: effectiveData?.deposit ?? "",
            maxGuests: effectiveData?.maxGuests ?? "",
            availableFrom: toDateInputValue(
                effectiveData?.availability?.availableFrom
            ),
            minimumTerm: effectiveData?.availability?.minimumTerm || "",
            status: (effectiveData?.status || "ACTIVE").toUpperCase(),
            description: effectiveData?.description || "",
        },
    });

    const watchedPropertyId = watch("propertyId");
    const watchedUnitId = watch("unitId");
    const watchedListingType = watch("listingType");
    const selectedProperty =
        propertiesList.find(
            (p) => String(p.id || p._id) === String(watchedPropertyId)
        ) || null;
    const activePropertyName =
        selectedProperty?.name ||
        selectedProperty?.property_name ||
        selectedProperty?.title ||
        propertyName;
    const activePropertyCity =
        selectedProperty?.city || selectedProperty?.state || propertyCity;
    const selectedUnit =
        availableUnits.find(
            (u) => String(u.id || u._id) === String(watchedUnitId)
        ) || null;

    useEffect(() => {
        const cleanId = String(watchedPropertyId || "").trim();
        if (cleanId === lastLoadedPropertyIdRef.current) return;
        lastLoadedPropertyIdRef.current = cleanId;
        setValue("unitId", "", { shouldValidate: false, shouldDirty: false });

        if (!cleanId) {
            setAvailableUnits([]);
            setIsLoadingUnits(false);
            return;
        }

        if (!isEditMode && !isLocationManuallyEditedRef.current) {
            const matchedProp = propertiesList.find(
                (p) => String(p.id || p._id) === cleanId
            );
            if (matchedProp) {
                const nextLocation = [
                    matchedProp.address,
                    matchedProp.city,
                    matchedProp.state,
                    matchedProp.country,
                ]
                    .filter(Boolean)
                    .join(", ");
                if (nextLocation) {
                    setValue("location", nextLocation, {
                        shouldValidate: false,
                        shouldDirty: false,
                    });
                }
            }
        }

        let cancelled = false;
        setIsLoadingUnits(true);
        getPropertyUnitsForForm(cleanId)
            .then((fetched) => {
                if (cancelled) return;
                const list = Array.isArray(fetched) ? fetched : [];
                setAvailableUnits(list);
                if (list.length === 1) {
                    const onlyUnitId = String(
                        list[0]?.id || list[0]?._id || ""
                    ).trim();
                    if (onlyUnitId) {
                        setValue("unitId", onlyUnitId, {
                            shouldValidate: false,
                            shouldDirty: false,
                        });
                    }
                }
            })
            .catch(() => {
                if (!cancelled) setAvailableUnits([]);
            })
            .finally(() => {
                if (!cancelled) setIsLoadingUnits(false);
            });

        return () => {
            cancelled = true;
        };
    }, [watchedPropertyId, isEditMode, propertiesList, setValue]);

    useEffect(() => {
        if (isEditMode || isTitleManuallyEditedRef.current || !selectedUnit) return;
        const generated = buildListingTitleFromUnit(
            selectedUnit,
            watchedListingType,
            activePropertyName,
            activePropertyCity
        );
        if (generated) {
            setValue("title", generated, {
                shouldValidate: false,
                shouldDirty: false,
            });
            setIsTitleAutoGenerated(true);
        }
    }, [
        selectedUnit,
        watchedListingType,
        isEditMode,
        activePropertyName,
        activePropertyCity,
        setValue,
    ]);

    const onSubmit = (data) => {
        const availability = {};
        if (data.availableFrom) availability.availableFrom = data.availableFrom;
        if (data.minimumTerm?.trim()) {
            availability.minimumTerm = data.minimumTerm.trim();
        }

        const mergedAmenities = { ...selectedAmenities };
        const pendingTokens = String(customAmenityInput || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
        if (pendingTokens.length > 0) {
            const existingLower = new Map(
                Object.keys(mergedAmenities)
                    .filter((k) => Boolean(mergedAmenities[k]))
                    .map((k) => [k.toLowerCase(), k])
            );
            for (const token of pendingTokens) {
                const lower = token.toLowerCase();
                const presetMatch = AMENITY_OPTIONS.find(
                    (a) =>
                        a.key.toLowerCase() === lower ||
                        a.label.toLowerCase() === lower
                );
                if (presetMatch) {
                    mergedAmenities[presetMatch.key] = true;
                } else if (!existingLower.has(lower)) {
                    mergedAmenities[token] = true;
                    existingLower.set(lower, token);
                }
            }
        }

        const amenities = Object.fromEntries(
            Object.entries(mergedAmenities).filter(([, v]) => Boolean(v))
        );

        const hasDeposit =
            data.deposit !== "" &&
            data.deposit !== null &&
            data.deposit !== undefined;
        const hasMaxGuests =
            data.maxGuests !== "" &&
            data.maxGuests !== null &&
            data.maxGuests !== undefined;

        const payload = {
            unitId: (data.unitId || "").trim(),
            title: (data.title || "").trim(),
            ...(data.description?.trim()
                ? { description: data.description.trim() }
                : {}),
            listingType: data.listingType || "RENT",
            price: data.price === "" ? 0 : Number(data.price),
            currency: data.currency || "NGN",
            ...(hasDeposit ? { deposit: Number(data.deposit) } : {}),
            ...(hasMaxGuests ? { maxGuests: Number(data.maxGuests) } : {}),
            availability,
            amenities,
            ...(data.location?.trim() ? { location: data.location.trim() } : {}),
            ...(isEditMode && data.status ? { status: data.status } : {}),
        };

        const targetPropertyId = String(
            data.propertyId || initialPropertyId || ""
        ).trim();

        const actionPromise =
            isEditMode && listingId
                ? updateListing(listingId, payload, targetPropertyId)
                : createListing(payload, targetPropertyId);

        setIsPending(true);
        toast.promise(actionPromise, {
            loading: isEditMode ? "Updating listing..." : "Creating listing...",
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(
                        res?.message ||
                            res?.errors?.[0]?.message ||
                            "Failed to save listing."
                    );
                }
                let nextHref = backHref;
                if (!isEditMode) {
                    reset();
                    setSelectedAmenities({});
                    setCustomAmenityInput("");
                    const createdListingId = String(
                        res?.data?.id ||
                            res?.data?._id ||
                            res?.data?.listing?.id ||
                            res?.data?.listing?._id ||
                            res?.id ||
                            res?._id ||
                            ""
                    ).trim();
                    const resolvedPropId = String(
                        targetPropertyId ||
                            res?.data?.propertyId ||
                            res?.data?.listing?.propertyId ||
                            ""
                    ).trim();
                    nextHref = resolveListingDetailsHref(
                        createdListingId,
                        resolvedPropId
                    );
                }
                router.refresh();
                setTimeout(() => {
                    router.push(nextHref);
                }, 600);
                return (
                    res?.message ||
                    (isEditMode
                        ? "Listing updated successfully!"
                        : "Listing created successfully!")
                );
            },
            error: (error) => {
                setIsPending(false);
                return `${error?.message || "Failed to save listing."}`;
            },
        });
    };

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader
                title={isEditMode ? "Edit Listing" : "Add Listing"}
                backHref={backHref}
            />

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        {isEditMode ? "Edit Listing" : "Create Listing"}
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        {isEditMode
                            ? "Update listing details, pricing, availability, or amenities."
                            : "Publish a new listing for this property or one of its units."}
                    </p>
                </header>

                <form
                    className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
                    onSubmit={handleSubmit(onSubmit)}
                >
                    {/* Section 1: Listing Information */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Listing Information
                        </p>

                        <FormInput label="Listing Title *" id="title">
                            <input
                                disabled={isReadOnly}
                                {...register("title", {
                                    required: "Listing title is required",
                                    onChange: () => {
                                        isTitleManuallyEditedRef.current = true;
                                        setIsTitleAutoGenerated(false);
                                    },
                                })}
                                type="text"
                                id="title"
                                placeholder="e.g. Beautiful 2 Bedroom Apartment"
                                className={inputClass(errors.title)}
                            />
                            {errors.title && (
                                <span className="-mt-2 text-xs text-error">
                                    {errors.title.message}
                                </span>
                            )}
                            {!isEditMode && !isReadOnly && selectedUnit && (
                                isTitleAutoGenerated ? (
                                    <span className="-mt-1 text-xs text-mute">
                                        Auto-generated from unit details — you can edit it anytime.
                                    </span>
                                ) : (
                                    <div className="-mt-1 flex items-center justify-end">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const generated = buildListingTitleFromUnit(
                                                    selectedUnit,
                                                    watchedListingType,
                                                    activePropertyName,
                                                    activePropertyCity
                                                );
                                                if (!generated) return;
                                                setValue("title", generated, {
                                                    shouldValidate: true,
                                                });
                                                isTitleManuallyEditedRef.current = false;
                                                setIsTitleAutoGenerated(true);
                                            }}
                                            className="text-xs font-medium text-primary hover:underline cursor-pointer"
                                        >
                                            Auto-generate from unit details
                                        </button>
                                    </div>
                                )
                            )}
                        </FormInput>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Property *" id="propertyId">
                                <select
                                    disabled={isReadOnly || isEditMode}
                                    {...register("propertyId", {
                                        required: isEditMode
                                            ? false
                                            : "Please select a property",
                                    })}
                                    id="propertyId"
                                    className={`${selectClass} disabled:opacity-60`}
                                >
                                    <option value="">Select a property...</option>
                                    {propertiesList.map((p) => {
                                        const pid = p.id || p._id;
                                        const label =
                                            p.name ||
                                            p.property_name ||
                                            p.title ||
                                            pid;
                                        return (
                                            <option key={pid} value={pid}>
                                                {label}
                                            </option>
                                        );
                                    })}
                                </select>
                                {errors.propertyId && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.propertyId.message}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="Listing Type *" id="listingType">
                                <select
                                    disabled={isReadOnly}
                                    {...register("listingType", {
                                        required: "Listing type is required",
                                    })}
                                    id="listingType"
                                    className={selectClass}
                                >
                                    {LISTING_TYPES.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>

                            {!watchedPropertyId ? (
                                <FormInput label="Unit *" id="unitId">
                                    <select
                                        disabled
                                        id="unitId"
                                        className={`${selectClass} disabled:opacity-60`}
                                        value=""
                                    >
                                        <option value="">Select a property first...</option>
                                    </select>
                                </FormInput>
                            ) : isLoadingUnits ? (
                                <FormInput label="Unit *" id="unitId">
                                    <select
                                        disabled
                                        id="unitId"
                                        className={`${selectClass} disabled:opacity-60`}
                                        value=""
                                    >
                                        <option value="">Loading units...</option>
                                    </select>
                                </FormInput>
                            ) : availableUnits.length > 0 ? (
                                <FormInput label="Unit *" id="unitId">
                                    <select
                                        disabled={isReadOnly || isEditMode}
                                        {...register("unitId", {
                                            required: isEditMode
                                                ? false
                                                : "Please select a unit for this listing",
                                        })}
                                        id="unitId"
                                        className={`${selectClass} disabled:opacity-60`}
                                    >
                                        <option value="">Select a unit...</option>
                                        {availableUnits.map((u) => (
                                            <option
                                                key={u.id || u._id}
                                                value={u.id || u._id}
                                            >
                                                {u.unitNumber
                                                    ? `Unit ${u.unitNumber}`
                                                    : u.name || "Unit"}
                                                {u.unitType ? ` (${u.unitType})` : ""}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.unitId && (
                                        <span className="-mt-2 text-xs text-error">
                                            {errors.unitId.message}
                                        </span>
                                    )}
                                </FormInput>
                            ) : (
                                <FormInput label="Unit *" id="unitId">
                                    <div className="rounded-lg border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                                        No units found for this property.{" "}
                                        <Link
                                            href={`/admin/add-new-unit?propertyId=${encodeURIComponent(watchedPropertyId)}`}
                                            className="font-semibold underline hover:text-primary"
                                        >
                                            Create a unit first
                                        </Link>
                                    </div>
                                </FormInput>
                            )}

                            <FormInput label="Location" id="location">
                                <input
                                    disabled={isReadOnly}
                                    {...register("location", {
                                        onChange: () => {
                                            isLocationManuallyEditedRef.current = true;
                                        },
                                    })}
                                    type="text"
                                    id="location"
                                    placeholder="e.g. Lekki Phase 1, Lagos"
                                    className={inputClass(errors.location)}
                                />
                            </FormInput>

                            {isEditMode && (
                                <FormInput label="Status" id="status">
                                    <select
                                        disabled={isReadOnly}
                                        {...register("status")}
                                        id="status"
                                        className={selectClass}
                                    >
                                        {LISTING_STATUSES.map((s) => (
                                            <option key={s.value} value={s.value}>
                                                {s.label}
                                            </option>
                                        ))}
                                    </select>
                                </FormInput>
                            )}
                        </div>
                    </div>

                    {/* Section 2: Pricing & Availability */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Pricing & Availability
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Currency" id="currency">
                                <select
                                    disabled={isReadOnly}
                                    {...register("currency")}
                                    id="currency"
                                    className={selectClass}
                                >
                                    {CURRENCIES.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>

                            <FormInput label="Price *" id="price">
                                <input
                                    disabled={isReadOnly}
                                    {...register("price", {
                                        required: "Price is required",
                                        min: {
                                            value: 0,
                                            message: "Must be 0 or greater",
                                        },
                                    })}
                                    type="number"
                                    min="0"
                                    id="price"
                                    placeholder="e.g. 500000"
                                    className={inputClass(errors.price)}
                                />
                                {errors.price && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.price.message}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="Deposit" id="deposit">
                                <input
                                    disabled={isReadOnly}
                                    {...register("deposit", {
                                        min: {
                                            value: 0,
                                            message: "Must be 0 or greater",
                                        },
                                    })}
                                    type="number"
                                    min="0"
                                    id="deposit"
                                    placeholder="0"
                                    className={inputClass(errors.deposit)}
                                />
                            </FormInput>

                            <FormInput label="Max Guests (optional)" id="maxGuests">
                                <input
                                    disabled={isReadOnly}
                                    {...register("maxGuests", {
                                        min: {
                                            value: 1,
                                            message: "Must be at least 1 guest",
                                        },
                                        validate: (v) =>
                                            v === "" ||
                                            v === null ||
                                            v === undefined ||
                                            Number.isInteger(Number(v)) ||
                                            "Must be a whole number",
                                    })}
                                    type="number"
                                    min="1"
                                    step="1"
                                    id="maxGuests"
                                    placeholder="e.g. 4"
                                    className={inputClass(errors.maxGuests)}
                                />
                                {errors.maxGuests ? (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.maxGuests.message}
                                    </span>
                                ) : (
                                    <span className="-mt-1 text-xs text-mute">
                                        Max guests allowed per reservation on this listing.
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="Available From (optional)" id="availableFrom">
                                <input
                                    disabled={isReadOnly}
                                    {...register("availableFrom")}
                                    type="date"
                                    id="availableFrom"
                                    className={inputClass(errors.availableFrom)}
                                />
                            </FormInput>

                            <FormInput label="Minimum Term (optional)" id="minimumTerm">
                                <input
                                    disabled={isReadOnly}
                                    {...register("minimumTerm")}
                                    type="text"
                                    id="minimumTerm"
                                    placeholder="e.g. 12 months"
                                    className={inputClass(errors.minimumTerm)}
                                />
                            </FormInput>
                        </div>
                    </div>

                    {/* Section 3: Amenities */}
                    <div className="flex flex-col gap-4">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Amenities
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {AMENITY_OPTIONS.map((item) => {
                                const checked = Boolean(selectedAmenities[item.key]);
                                return (
                                    <label
                                        key={item.key}
                                        className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer select-none ${
                                            checked
                                                ? "border-primary bg-primary/10 text-primary"
                                                : "border-line bg-card text-ink hover:bg-soft"
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            disabled={isReadOnly}
                                            checked={checked}
                                            onChange={() => toggleAmenity(item.key)}
                                            className="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary"
                                        />
                                        <span>{item.label}</span>
                                    </label>
                                );
                            })}
                        </div>

                        {!isReadOnly && (
                            <div className="flex flex-col gap-2 pt-1">
                                <label
                                    htmlFor="custom-amenity-input"
                                    className="text-xs font-medium text-mute"
                                >
                                    Add custom amenities (comma-separated or one at a time)
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        id="custom-amenity-input"
                                        type="text"
                                        value={customAmenityInput}
                                        onChange={(e) => setCustomAmenityInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleAddCustomAmenity();
                                            }
                                        }}
                                        placeholder="e.g. Balcony, Elevator, CCTV"
                                        className={`flex-1 ${inputClass(false)} text-sm`}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddCustomAmenity}
                                        disabled={!customAmenityInput.trim()}
                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Add
                                    </button>
                                </div>
                            </div>
                        )}

                        {customAmenityKeys.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {customAmenityKeys.map((key) => (
                                    <span
                                        key={key}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
                                    >
                                        <span>{formatCustomAmenityLabel(key)}</span>
                                        {!isReadOnly && (
                                            <button
                                                type="button"
                                                onClick={() => removeCustomAmenity(key)}
                                                aria-label={`Remove ${formatCustomAmenityLabel(key)}`}
                                                className="cursor-pointer rounded-full p-0.5 text-primary hover:bg-primary/20"
                                            >
                                                <X className="h-3 w-3" aria-hidden="true" />
                                            </button>
                                        )}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Section 4: Description */}
                    <div className="w-full flex flex-col space-y-2 font-mono">
                        <label
                            htmlFor="description"
                            className="text-sm font-medium text-ink"
                        >
                            Description
                        </label>
                        <textarea
                            disabled={isReadOnly}
                            {...register("description")}
                            id="description"
                            rows={5}
                            className="rounded-lg border px-4 py-3 resize-none focus:outline-none border-line bg-card text-ink"
                            placeholder="Highlight key amenities, nearby landmarks, and lease terms..."
                        />
                    </div>

                    {!isReadOnly && (
                        <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
                            <Link
                                href={backHref}
                                className="xp-btn px-4 py-2 font-mono text-sm"
                            >
                                Cancel
                            </Link>
                            <button
                                disabled={isPending}
                                type="submit"
                                className="xp-btn xp-btn-fill px-5 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <span>
                                    {isEditMode ? "Save Changes" : "Publish Listing"}
                                </span>
                                {isPending && <SpinnerMini />}
                            </button>
                        </div>
                    )}
                </form>
            </main>
        </div>
    );
}
