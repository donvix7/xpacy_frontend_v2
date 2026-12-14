import {
    Banknote,
    Bell,
    Building2,
    CalendarCheck,
    CheckCircle2,
    Clock3,
    DoorOpen,
    FileText,
    Home,
    House,
    Tag,
    Users,
    Wrench,
    XCircle,
} from "lucide-react";

const visuals = [
    { match: ["total properties", "properties owned", "properties managed", "property"], Icon: Building2, tone: "text-blue-700 dark:text-blue-300", background: "bg-blue-100 dark:bg-blue-950/40" },
    { match: ["total tenants", "tenants", "owners managed", "property owners", "service providers", "admins", "users", "inactive users", "unverified users", "in-house guests"], Icon: Users, tone: "text-violet-700 dark:text-violet-300", background: "bg-violet-100 dark:bg-violet-950/40" },
    { match: ["occupied units", "occupied"], Icon: Home, tone: "text-green-700 dark:text-green-300", background: "bg-green-100 dark:bg-green-950/40" },
    { match: ["vacant units", "vacant"], Icon: DoorOpen, tone: "text-amber-700 dark:text-amber-300", background: "bg-amber-100 dark:bg-amber-950/40" },
    { match: ["total bookings", "bookings", "upcoming", "expected check-ins", "check-in overview"], Icon: CalendarCheck, tone: "text-blue-700 dark:text-blue-300", background: "bg-blue-100 dark:bg-blue-950/40" },
    { match: ["pending", "expected", "in progress"], Icon: Clock3, tone: "text-amber-700 dark:text-amber-300", background: "bg-amber-100 dark:bg-amber-950/40" },
    { match: ["completed", "active", "paid", "available", "successful"], Icon: CheckCircle2, tone: "text-green-700 dark:text-green-300", background: "bg-green-100 dark:bg-green-950/40" },
    { match: ["expired", "cancelled", "canceled", "unpaid"], Icon: XCircle, tone: "text-red-700 dark:text-red-300", background: "bg-red-100 dark:bg-red-950/40" },
    { match: ["total leases", "lease", "leases"], Icon: FileText, tone: "text-indigo-700 dark:text-indigo-300", background: "bg-indigo-100 dark:bg-indigo-950/40" },
    { match: ["shortlet", "rented", "home"], Icon: House, tone: "text-sky-700 dark:text-sky-300", background: "bg-sky-100 dark:bg-sky-950/40" },
    { match: ["featured"], Icon: Tag, tone: "text-orange-700 dark:text-orange-300", background: "bg-orange-100 dark:bg-orange-950/40" },
    { match: ["service", "maintenance", "inspection"], Icon: Wrench, tone: "text-cyan-700 dark:text-cyan-300", background: "bg-cyan-100 dark:bg-cyan-950/40" },
    { match: ["notification", "notifications", "total notifications", "unread", "read"], Icon: Bell, tone: "text-purple-700 dark:text-purple-300", background: "bg-purple-100 dark:bg-purple-950/40" },
    { match: ["revenue", "payment", "payments", "paid"], Icon: Banknote, tone: "text-emerald-700 dark:text-emerald-300", background: "bg-emerald-100 dark:bg-emerald-950/40" },
];

export function getSummaryVisual(label) {
    const normalizedLabel = String(label || "").trim().toLowerCase();
    const visual = visuals.find(({ match }) => match.includes(normalizedLabel));
    if (!visual) return null;
    const Icon = visual.Icon;
    return {
        icon: <Icon aria-hidden="true" className={`h-5 w-5 ${visual.tone}`} />,
        background: visual.background,
    };
}
