import { cookies } from "next/headers";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
    getPropertyOwnerProfile,
    getPropertyOwnerProperties,
    getPropertyOwnerBookings,
} from "@/app/_lib/data-services";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import StatusChips from "@/app/_components/StatusChips";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export default async function Page() {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    const results = await Promise.allSettled([
        getPropertyOwnerProfile(token),
        getPropertyOwnerProperties(token, { limit: 10000 }),
        getPropertyOwnerBookings(token),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results);

    const bookings = results[2].status === "fulfilled" ? results[2].value : [];
    const myBookings = Array.isArray(bookings) ? bookings : [];

    const activeLeases = myBookings.filter((b) =>
        ["active", "confirmed"].includes((b.status || "").toLowerCase())
    );
    const pendingLeases = myBookings.filter(
        (b) => (b.status || "").toLowerCase() === "pending"
    );
    const expiredLeases = myBookings.filter((b) =>
        ["expired", "cancelled", "canceled"].includes(
            (b.status || "").toLowerCase()
        )
    );

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const heroStats = [
        {
            label: "Total Leases",
            value: myBookings.length,
            hint: "All lease records",
        },
        {
            label: "Active",
            value: activeLeases.length,
            hint: "Currently running",
        },
        {
            label: "Pending",
            value: pendingLeases.length,
            hint: "Awaiting activation",
        },
        {
            label: "Expired",
            value: expiredLeases.length,
            hint: "Ended or cancelled",
        },
    ];

    return (
        <div className="space-y-8 p-2">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            <HeroBand
                tagline={`Leases console · ${today}`}
                title="Leases"
                description="Manage lease agreements across your portfolio — track active tenancies, pending approvals, and expired contracts in one place."
                stats={heroStats}
                actions={
                    <Link
                        href="/admin/add-new-lease?returnTo=/dashboard/property-manager/leases"
                        className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Create lease
                    </Link>
                }
            />

            <DashboardGridItem title={`Lease Agreements (${myBookings.length})`}>
                {myBookings.length === 0 ? (
                    <EmptyState
                        compact
                        message="No lease agreements found."
                        description="Leases will appear here once properties are booked or agreements are created."
                        cta="Create lease"
                        link="/admin/add-new-lease?returnTo=/dashboard/property-manager/leases"
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-line text-xs uppercase tracking-wider text-mute">
                                    <th className="px-4 py-3 font-semibold">Booking</th>
                                    <th className="px-4 py-3 font-semibold">Property</th>
                                    <th className="px-4 py-3 font-semibold">Check-in</th>
                                    <th className="px-4 py-3 font-semibold">Check-out</th>
                                    <th className="px-4 py-3 font-semibold">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line text-ink">
                                {myBookings.slice(0, 20).map((booking, i) => (
                                    <tr
                                        key={booking.id || booking._id || i}
                                        className="transition-colors hover:bg-soft/40"
                                    >
                                        <td className="px-4 py-3 font-mono font-medium text-ink">
                                            {booking.booking_number ||
                                                booking.id ||
                                                `BK-${i + 1}`}
                                        </td>
                                        <td className="px-4 py-3 text-mute">
                                            {booking.property_title ||
                                                booking.property_name ||
                                                "—"}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-mute">
                                            {booking.check_in || booking.start_date
                                                ? new Date(
                                                      booking.check_in ||
                                                          booking.start_date
                                                  ).toLocaleDateString("en-NG", {
                                                      day: "numeric",
                                                      month: "short",
                                                      year: "numeric",
                                                  })
                                                : "—"}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-mute">
                                            {booking.check_out || booking.end_date
                                                ? new Date(
                                                      booking.check_out ||
                                                          booking.end_date
                                                  ).toLocaleDateString("en-NG", {
                                                      day: "numeric",
                                                      month: "short",
                                                      year: "numeric",
                                                  })
                                                : "—"}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusChips
                                                status={(
                                                    booking.status || "unknown"
                                                ).toLowerCase()}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </DashboardGridItem>
        </div>
    );
}
