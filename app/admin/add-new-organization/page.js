"use client";

import { useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Building2 } from "lucide-react";
import { createOrganization } from "@/app/_lib/action";
import { buildAutoSlug, randomAlphaNum } from "@/app/_lib/slug";
import {
    NIGERIA_STATES,
    getCitiesForState,
} from "@/app/_lib/nigeria-locations";
import AdminHeader from "@/app/_components/AdminHeader";
import FormInput from "@/app/_components/FormInput";
import SpinnerMini from "@/app/_components/SpinnerMini";

const COUNTRY_OPTIONS = [
    "Nigeria",
    "Ghana",
    "Kenya",
    "South Africa",
    "Egypt",
    "Morocco",
    "Ivory Coast",
    "United Kingdom",
    "United States",
    "Canada",
];

const OTHER_COUNTRY_LOCATIONS = {
    Ghana: {
        "Greater Accra": ["Accra", "Tema", "Madina", "Ashaiman"],
        Ashanti: ["Kumasi", "Obuasi", "Ejisu"],
        Western: ["Sekondi-Takoradi", "Tarkwa"],
        Central: ["Cape Coast", "Kasoa", "Winneba"],
        Northern: ["Tamale", "Yendi"],
    },
    Kenya: {
        Nairobi: ["Nairobi", "Westlands", "Karen", "Kilimani"],
        Mombasa: ["Mombasa", "Nyali", "Likoni"],
        Kisumu: ["Kisumu"],
        Nakuru: ["Nakuru", "Naivasha"],
        Kiambu: ["Thika", "Ruiru", "Kikuyu"],
    },
    "South Africa": {
        Gauteng: ["Johannesburg", "Pretoria", "Sandton", "Centurion", "Midrand"],
        "Western Cape": ["Cape Town", "Stellenbosch", "Paarl", "George"],
        "KwaZulu-Natal": ["Durban", "Pietermaritzburg", "Umhlanga"],
        "Eastern Cape": ["Gqeberha", "East London"],
    },
    Egypt: {
        Cairo: ["Cairo", "New Cairo", "Heliopolis", "Maadi"],
        Giza: ["Giza", "6th of October City", "Sheikh Zayed"],
        Alexandria: ["Alexandria", "Borg El Arab"],
    },
    Morocco: {
        "Casablanca-Settat": ["Casablanca", "Mohammedia", "El Jadida"],
        "Rabat-Salé-Kénitra": ["Rabat", "Salé", "Kénitra"],
        "Marrakesh-Safi": ["Marrakesh", "Safi"],
        "Tanger-Tétouan-Al Hoceïma": ["Tangier", "Tétouan"],
    },
    "Ivory Coast": {
        Abidjan: ["Abidjan", "Cocody", "Plateau", "Marcory", "Yopougon"],
        "Yamoussoukro District": ["Yamoussoukro"],
        "Bas-Sassandra": ["San-Pédro"],
        "Vallée du Bandama": ["Bouaké"],
    },
    "United Kingdom": {
        England: ["London", "Manchester", "Birmingham", "Leeds", "Liverpool", "Bristol"],
        Scotland: ["Edinburgh", "Glasgow", "Aberdeen"],
        Wales: ["Cardiff", "Swansea"],
        "Northern Ireland": ["Belfast", "Derry"],
    },
    "United States": {
        California: ["Los Angeles", "San Francisco", "San Diego", "San Jose"],
        "New York": ["New York City", "Buffalo", "Albany", "Rochester"],
        Texas: ["Houston", "Dallas", "Austin", "San Antonio"],
        Florida: ["Miami", "Orlando", "Tampa", "Jacksonville"],
        Illinois: ["Chicago", "Naperville"],
        Georgia: ["Atlanta", "Savannah"],
    },
    Canada: {
        Ontario: ["Toronto", "Ottawa", "Mississauga", "Hamilton"],
        "British Columbia": ["Vancouver", "Victoria", "Surrey"],
        Quebec: ["Montreal", "Quebec City", "Laval"],
        Alberta: ["Calgary", "Edmonton"],
    },
};

function getStatesForCountry(country) {
    const clean = String(country || "").trim();
    if (!clean) return [];
    if (clean === "Nigeria") return NIGERIA_STATES;
    const regions = OTHER_COUNTRY_LOCATIONS[clean];
    return regions ? Object.keys(regions).sort((a, b) => a.localeCompare(b)) : [];
}

function getCitiesForCountryState(country, state) {
    const cleanCountry = String(country || "").trim();
    const cleanState = String(state || "").trim();
    if (!cleanCountry || !cleanState) return [];
    if (cleanCountry === "Nigeria") return getCitiesForState(cleanState);
    const cities = OTHER_COUNTRY_LOCATIONS[cleanCountry]?.[cleanState];
    return Array.isArray(cities)
        ? [...cities].sort((a, b) => a.localeCompare(b))
        : [];
}

const inputClass = (hasError) =>
    `rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink ${
        hasError ? "border-error" : "border-line"
    }`;

const selectClass =
    "rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink border-line";

const CURRENCIES = [
    { code: "NGN", label: "NGN — Nigerian Naira" },
    { code: "USD", label: "USD — US Dollar" },
    { code: "GBP", label: "GBP — British Pound" },
    { code: "EUR", label: "EUR — Euro" },
];

const TIMEZONES = [
    { value: "Africa/Lagos", label: "Africa/Lagos (WAT)" },
    { value: "UTC", label: "UTC — Coordinated Universal Time" },
    { value: "Africa/Abidjan", label: "Africa/Abidjan (GMT)" },
    { value: "Africa/Accra", label: "Africa/Accra (GMT)" },
    { value: "Africa/Cairo", label: "Africa/Cairo (EET)" },
    { value: "Africa/Casablanca", label: "Africa/Casablanca (WET)" },
    { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST)" },
    { value: "Africa/Nairobi", label: "Africa/Nairobi (EAT)" },
];

function AddNewOrganizationContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawReturnTo = searchParams?.get("returnTo") || "";
    const backHref =
        rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
            ? rawReturnTo
            : "/dashboard/admin/organizations";

    const [slugSuffix] = useState(() => randomAlphaNum(5));
    const [form, setForm] = useState({
        name: "",
        slug: "",
        email: "",
        phone: "",
        address: "",
        city: "",
        state: "",
        country: "Nigeria",
        timezone: "Africa/Lagos",
        currency: "NGN",
    });

    const [isPending, setIsPending] = useState(false);
    const [errors, setErrors] = useState({});

    const stateOptions = useMemo(
        () => getStatesForCountry(form.country),
        [form.country]
    );

    const cityOptions = useMemo(
        () => getCitiesForCountryState(form.country, form.state),
        [form.country, form.state]
    );

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const handleCountryChange = (e) => {
        const nextCountry = e.target.value;
        setForm((prev) => ({
            ...prev,
            country: nextCountry,
            state: "",
            city: "",
        }));
        if (errors.country || errors.state || errors.city) {
            setErrors((prev) => ({ ...prev, country: "", state: "", city: "" }));
        }
    };

    const handleStateChange = (e) => {
        const nextState = e.target.value;
        const nextCities = getCitiesForCountryState(form.country, nextState);
        setForm((prev) => ({
            ...prev,
            state: nextState,
            city: nextCities.includes(prev.city) ? prev.city : "",
        }));
        if (errors.state || errors.city) {
            setErrors((prev) => ({ ...prev, state: "", city: "" }));
        }
    };

    const handleNameChange = (e) => {
        const newName = e.target.value;
        const autoSlug = buildAutoSlug(newName, slugSuffix);
        setForm((prev) => ({
            ...prev,
            name: newName,
            slug: autoSlug,
        }));
        if (errors.name || errors.slug) {
            setErrors((prev) => ({ ...prev, name: "", slug: "" }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isPending) return;

        const computedSlug = buildAutoSlug(form.name, slugSuffix);
        const nextErrors = {};
        if (!form.name.trim()) nextErrors.name = "Organization name is required";
        if (!computedSlug) nextErrors.slug = "Slug is required";
        if (!form.email.trim()) nextErrors.email = "Email is required";
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }

        const payload = {
            name: form.name.trim(),
            slug: computedSlug,
            email: form.email.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            country: form.country.trim(),
            timezone: form.timezone,
            currency: form.currency,
        };

        setIsPending(true);
        toast.promise(createOrganization(payload), {
            loading: "Creating organization...",
            success: (res) => {
                setIsPending(false);
                if (res?.success === false || res?.error) {
                    const msg = Array.isArray(res?.message)
                        ? res.message.join(", ")
                        : res?.message || "Failed to create organization.";
                    throw new Error(msg);
                }
                router.refresh();
                setTimeout(() => {
                    router.push("/auth/proceed");
                }, 600);
                return res?.message || "Organization created successfully!";
            },
            error: (err) => {
                setIsPending(false);
                return err?.message || "Failed to create organization.";
            },
        });
    };

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader title="Add Organization" backHref={backHref} />

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        Create Organization
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        Set up a new organization with its identity, contact details, and billing preferences.
                    </p>
                </header>

                <form
                    onSubmit={handleSubmit}
                    className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
                >
                    {/* Section 1: Identity */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Organization Identity
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Organization Name *" id="name">
                                <input
                                    id="name"
                                    name="name"
                                    type="text"
                                    value={form.name}
                                    onChange={handleNameChange}
                                    placeholder="e.g. Acme Properties"
                                    className={inputClass(errors.name)}
                                />
                                {errors.name && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.name}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="URL Slug *" id="slug">
                                <input
                                    id="slug"
                                    name="slug"
                                    type="text"
                                    value={form.slug}
                                    disabled
                                    placeholder="acme-properties-a1b2c"
                                    className="w-full cursor-not-allowed rounded-lg border border-line bg-soft px-4 py-3 font-mono text-mute outline-none"
                                />
                                {errors.slug && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.slug}
                                    </span>
                                )}
                            </FormInput>
                        </div>
                    </div>

                    {/* Section 2: Contact & Location */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Contact & Location
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Email Address *" id="email">
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    placeholder="contact@organization.com"
                                    className={inputClass(errors.email)}
                                />
                                {errors.email && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.email}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="Phone Number" id="phone">
                                <input
                                    id="phone"
                                    name="phone"
                                    type="tel"
                                    value={form.phone}
                                    onChange={handleChange}
                                    placeholder="+234 800 000 0000"
                                    className={inputClass(errors.phone)}
                                />
                            </FormInput>
                        </div>

                        <FormInput label="Street Address" id="address">
                            <input
                                id="address"
                                name="address"
                                type="text"
                                value={form.address}
                                onChange={handleChange}
                                placeholder="e.g. 14 Admiralty Way, Lekki Phase 1"
                                className={inputClass(errors.address)}
                            />
                        </FormInput>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            <FormInput label="Country" id="country">
                                <select
                                    id="country"
                                    name="country"
                                    value={form.country}
                                    onChange={handleCountryChange}
                                    className={selectClass}
                                >
                                    <option value="">Select a country</option>
                                    {COUNTRY_OPTIONS.map((countryName) => (
                                        <option
                                            key={countryName}
                                            value={countryName}
                                        >
                                            {countryName}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>

                            <FormInput label="State" id="state">
                                <select
                                    id="state"
                                    name="state"
                                    value={form.state}
                                    onChange={handleStateChange}
                                    disabled={!form.country}
                                    className={`${selectClass} disabled:cursor-not-allowed disabled:opacity-60`}
                                >
                                    <option value="">
                                        {form.country
                                            ? "Select a state"
                                            : "Select a country first"}
                                    </option>
                                    {stateOptions.map((stateName) => (
                                        <option key={stateName} value={stateName}>
                                            {stateName}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>

                            <FormInput label="City" id="city">
                                <select
                                    id="city"
                                    name="city"
                                    value={form.city}
                                    onChange={handleChange}
                                    disabled={!form.state}
                                    className={`${selectClass} disabled:cursor-not-allowed disabled:opacity-60`}
                                >
                                    <option value="">
                                        {form.state
                                            ? "Select a city"
                                            : "Select a state first"}
                                    </option>
                                    {cityOptions.map((cityName) => (
                                        <option key={cityName} value={cityName}>
                                            {cityName}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>
                        </div>
                    </div>

                    {/* Section 3: Preferences */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Preferences
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Timezone" id="timezone">
                                <select
                                    id="timezone"
                                    name="timezone"
                                    value={form.timezone}
                                    onChange={handleChange}
                                    className={selectClass}
                                >
                                    {TIMEZONES.map((tz) => (
                                        <option key={tz.value} value={tz.value}>
                                            {tz.label}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>

                            <FormInput label="Default Currency" id="currency">
                                <select
                                    id="currency"
                                    name="currency"
                                    value={form.currency}
                                    onChange={handleChange}
                                    className={selectClass}
                                >
                                    {CURRENCIES.map((c) => (
                                        <option key={c.code} value={c.code}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-line pt-6">
                        <Link
                            href={backHref}
                            className="w-full sm:w-auto text-center rounded-lg border border-line px-6 py-3 font-mono text-sm font-medium text-ink hover:bg-canvas transition-colors"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={isPending}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-8 py-3 font-mono text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                            {isPending ? (
                                <SpinnerMini />
                            ) : (
                                <Building2 className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                                {isPending
                                    ? "Creating..."
                                    : "Create Organization"}
                            </span>
                        </button>
                    </div>
                </form>
            </main>
        </div>
    );
}

export default function AddNewOrganizationPage() {
    return (
        <Suspense fallback={null}>
            <AddNewOrganizationContent />
        </Suspense>
    );
}
