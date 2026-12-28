import IssueInvoice from "@/app/_components/IssueInvoice";
import AdminHeader from "@/app/_components/AdminHeader";
import {
    getAllUsers,
    getAdminServiceById,
    getAdminBookingById,
    getManagedProperties,
    getMyProperties,
} from "@/app/_lib/data-services";
import { cookies } from "next/headers";

function dedupeProperties(...lists) {
    const map = new Map();
    for (const raw of lists) {
        const arr = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.data)
              ? raw.data
              : Array.isArray(raw?.properties)
                ? raw.properties
                : [];
        for (const prop of arr) {
            const pid = String(prop?.id || prop?._id || "").trim();
            if (pid && !map.has(pid)) map.set(pid, prop);
        }
    }
    return Array.from(map.values());
}

function resolveSafeReturnTo(rawReturnTo, fallback) {
    const val = Array.isArray(rawReturnTo) ? rawReturnTo[0] : rawReturnTo;
    const trimmed = String(val || "").trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return trimmed;
    }
    return fallback;
}

export default async function Page({ params, searchParams }) {
    const { id } = await params;
    const resolvedSearch = (await searchParams) || {};
    const typeParam = String(
        Array.isArray(resolvedSearch?.type) ? resolvedSearch.type[0] : resolvedSearch?.type || ""
    )
        .trim()
        .toLowerCase();
    const backHref = resolveSafeReturnTo(
        resolvedSearch?.returnTo,
        "/dashboard/admin/payments"
    );

    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    const fetchBooking = typeParam !== "service";
    const fetchService = typeParam !== "booking";

    const results = await Promise.allSettled([
        getAllUsers(token),
        fetchBooking ? getAdminBookingById(token, id) : Promise.resolve(null),
        fetchService ? getAdminServiceById(token, id) : Promise.resolve(null),
        getManagedProperties(100),
        getMyProperties(100),
    ]);

    const users = results[0].status === "fulfilled" ? results[0].value : [];
    const booking = results[1].status === "fulfilled" ? results[1].value : null;
    const service = results[2].status === "fulfilled" ? results[2].value : null;
    const properties = dedupeProperties(
        results[3].status === "fulfilled" ? results[3].value : [],
        results[4].status === "fulfilled" ? results[4].value : []
    );

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader title="Issue Invoice" backHref={backHref} />
            <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        Issue Invoice
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        Generate and send an invoice for this booking or service request.
                    </p>
                </header>
                <div className="p-6 sm:p-8 rounded-2xl border border-line bg-card shadow-sm">
                    <IssueInvoice
                        token={token}
                        users={users?.data || users || []}
                        booking={booking}
                        service={service}
                        properties={properties}
                    />
                </div>
            </main>
        </div>
    );
}
