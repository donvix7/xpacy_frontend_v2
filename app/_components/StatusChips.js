const statusBg = {
    "vacant": "bg-[#FBC0BC] text-[#C4170B]",
    "available": "bg-green-100 text-green-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    "rented": "bg-green-100 text-green-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    "active": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "published": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "paused": "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    "archived": "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    "draft": "bg-gray-200 text-gray-700 dark:bg-slate-800 dark:text-slate-300",
    "pending": "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    "verified": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "n/a": "bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-slate-400",

    // Booking & Payment Statuses
    "paid": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "confirmed": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "checked-in": "bg-[#DBEAFE] text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300",
    "checked_in": "bg-[#DBEAFE] text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300",
    "checked-out": "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    "checked_out": "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    "unpaid": "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
    "partially_paid": "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    "partially paid": "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    "cancelled": "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
    "canceled": "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
    "refunded": "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300",
    "failed": "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",

    // KYC Statuses
    "approved": "bg-green-100 text-green-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    "processing": "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    "declined": "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",

    // Service Statuses
    "in progress": "bg-[#FEF9C3] text-[#A16207] dark:bg-amber-950/50 dark:text-amber-300",
    "in-progress": "bg-[#FEF9C3] text-[#A16207] dark:bg-amber-950/50 dark:text-amber-300",
    "completed": "bg-[#C3E5C4] text-[#357B38] dark:bg-emerald-950/50 dark:text-emerald-300",
    "upcoming": "bg-[#DBEAFE] text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300",
};

export default function StatusChips({ status }) {
    const raw = typeof status === "string" && status.trim() ? status.trim() : "N/A";
    const normalizedStatus = raw.toLowerCase();
    const displayLabel =
        normalizedStatus === "n/a" ? "N/A" : raw.replace(/_/g, " ").toLowerCase();

    return (
        <span
            className={`${statusBg[normalizedStatus] || "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300"} inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[12.5px] font-medium capitalize whitespace-nowrap`}
        >
            {displayLabel}
        </span>
    );
}
