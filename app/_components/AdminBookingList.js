import { getAdminBooking,  } from "../_lib/data-services";
import { cookies } from "next/headers";
import EmptyState from "./EmptyState";
import StatusChips from "./StatusChips";
import DataTable from "./DataTable";
import BookingOptionsMenu from "./BookingOptionsMenu";
import { formatCurrency } from "../_lib/utils";
import { format } from "date-fns";

const tableHeadings = [
    { heading: "Property" },
    { heading: "Tenant/Buyer" },
    { heading: "Date" },
    { heading: "Status", center: true },
    { heading: "Amount", right: true },
    { heading: "" }
];

export default async function AdminBookingList({ bookings, readOnly = false }) {
    let bookedData = bookings;
    
    if (!bookedData) {
        const cookieStore = await cookies();
        const token = cookieStore.get("token");
        bookedData = await getAdminBooking(token);
    }
    
    if (!bookedData || bookedData.length <= 0) return <EmptyState message={"Oops!... No bookings found."} />

    const renderRow = (booking) => {
        const status = (booking.payment_status || booking.status || "N/A");
        
        return (
            <tr key={booking.id || booking._id} className="border-b border-line font-mono text-sm text-slate-900 dark:text-white transition-colors last:border-0 hover:bg-soft/60 dark:hover:bg-white/5">
                <td className="p-4 font-semibold text-slate-900 dark:text-white">{booking.property?.property_name || "N/A"}</td>
                <td className="p-4 text-slate-900 dark:text-white">{booking.user?.firstname ? `${booking.user.firstname} ${booking.user.lastname || ''}` : "N/A"}</td>
                <td className="p-4 text-slate-600 dark:text-slate-300">{booking.createdAt || booking.start_date ? format(new Date(booking.createdAt || booking.start_date), "MMM dd, yyyy") : "N/A"}</td>
                <td className="p-4 text-center">
                    <div className="flex justify-center">
                        <StatusChips status={status} />
                    </div>
                </td>
                <td className="p-4 text-right font-bold text-primary dark:text-white">
                    {booking.amount || booking.property?.property_price ? formatCurrency(booking.amount || booking.property?.property_price) : "N/A"}
                </td>
                <td className="p-4 text-center">
                    <BookingOptionsMenu id={booking.id || booking._id} readOnly={readOnly} />
                </td>
            </tr>
        );
    }

    const renderMobileCard = (booking) => {
        const status = (booking.payment_status || booking.status || "N/A");

        return (
            <div key={booking.id || booking._id} className="flex flex-col gap-4 rounded-xl border border-line bg-card p-4 font-mono text-slate-900 dark:text-white">
                <div className="flex justify-between items-start w-full">
                  
                    <div className="flex flex-col gap-2 w-full">
                         <div className="flex self-end">
                            <BookingOptionsMenu id={booking.id || booking._id} readOnly={readOnly} />
                        </div>
                        <div className="flex justify-between gap-3">
                            <label className="text-sm text-slate-600 dark:text-slate-300">Property Name:</label>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{booking.property?.property_name || "N/A"}</p>

                        </div>
                        <div className="flex justify-between gap-3">
                            <label className="text-sm text-slate-600 dark:text-slate-300">Booking Date:</label>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{booking.createdAt || booking.start_date ? format(new Date(booking.createdAt || booking.start_date), "MMM dd, yyyy") : "N/A"}</p>
                        </div>
                        <div className="flex justify-between gap-3">
                        <p className="text-sm text-slate-600 dark:text-slate-300">Tenant/Buyer</p>
                        <p className="text-slate-900 dark:text-white">{booking.user?.firstname ? `${booking.user.firstname} ${booking.user.lastname || ''}` : "N/A"}</p>
                    </div>
                    <div className="flex justify-between gap-3">
                        <p className="text-sm text-slate-600 dark:text-slate-300">Amount Paid</p>
                        <p className="font-bold text-primary dark:text-white">{booking.amount || booking.property?.property_price ? formatCurrency(booking.amount || booking.property?.property_price) : "N/A"}</p>
                    </div>
                        <div className="flex justify-between gap-3">
                        <label className="text-sm text-slate-600 dark:text-slate-300">Status:</label>
                        <StatusChips status={status} />
                    </div>
                    </div>
                    
                </div>

               
            </div>
        );
    }

    return (
        <DataTable
            headers={tableHeadings}
            data={bookedData}
            renderRow={renderRow}
            renderMobileCard={renderMobileCard}
            showPagination={false}
            className="p-0! border-none shadow-none"
        />
    );
}
