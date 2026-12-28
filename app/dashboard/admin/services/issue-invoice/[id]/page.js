import IssueInvoice from "@/app/_components/IssueInvoice";
import InvoiceNav from "@/app/_components/InvoiceNav";
import {
    getAllUsers,
    getAdminServiceById,
    getManagedProperties,
    getMyProperties,
} from "@/app/_lib/data-services";
import { cookies } from "next/headers";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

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

export default async function Page({ params }) {
    const { id } = await params;

    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    const results = await Promise.allSettled([
        getAllUsers(token),
        getAdminServiceById(token, id),
        getManagedProperties(100),
        getMyProperties(100),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results.slice(0, 2));

    const users = results[0].status === "fulfilled" ? results[0].value : [];
    const service = results[1].status === "fulfilled" ? results[1].value : null;
    const properties = dedupeProperties(
        results[2].status === "fulfilled" ? results[2].value : [],
        results[3].status === "fulfilled" ? results[3].value : []
    );

    return (
        <div className="flex flex-col lg:px-[7%] gap-8 lg:pb-28 px-6 pb-12 w-full h-full min-h-screen bg-gray-50 border-x border-gray-100">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}
            <InvoiceNav />
            <IssueInvoice
                token={token}
                users={users?.data || users || []}
                service={service}
                properties={properties}
                redirectAfterIssue="/dashboard/admin/payments"
            />
        </div>
    );
}
