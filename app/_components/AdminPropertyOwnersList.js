"use client"
import Image from "next/image";
import StatusChips from "./StatusChips";
import OwnerOptionsMenu from "./OwnerOptionsMenu";
import Modal from "./Modal";
import { HiOutlineUserAdd } from "react-icons/hi";
import AddNewOwnerForm from "./AddNewOwnerForm";
import DataTable from "./DataTable";
import Link from "next/link";

const tableHeadings = [
    { heading: "Owner’s Information" },
    { heading: "Contact Details" },
    { heading: "User Status", center: true },
    { heading: "" }
];

export default function AdminPropertyOwnersList({
    owners = [],
    title = "Organization Owners List",
    variant = "default",
}) {

    const getOwnerName = (owner) =>
        [
            owner.first_name || owner.firstName || owner.firstname,
            owner.last_name || owner.lastName || owner.lastname,
        ]
            .filter(Boolean)
            .join(" ") ||
        owner.name ||
        owner.username ||
        owner.email ||
        "Owner";

    const renderRow = (owner) => {
        const ownerName = getOwnerName(owner);
        return (
            <tr key={owner._id || owner.id} className="border-b border-line font-mono text-sm text-slate-900 dark:text-white transition-colors last:border-0 hover:bg-soft/60 dark:hover:bg-white/5">
                <td className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                        <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-soft ring-1 ring-line">
                            <Image src={owner.display_picture ? `https://app.xpacy.com/src/upload/display_img/${owner.display_picture}` : "/avatar.png"} alt="owner-photo" className="object-cover rounded-full" unoptimized fill />
                        </div>
                        <span className="truncate font-semibold text-slate-900 dark:text-white">{ownerName}</span>
                    </div>
                </td>
                <td className="p-4">
                    <div className="flex flex-col justify-center">
                        <span className="text-slate-900 dark:text-white">{owner.phone || "N/A"}</span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 truncate">{owner.email}</span>
                    </div>
                </td>
                <td className="p-4 text-center">
                    <div className="flex justify-center capitalize">
                        <StatusChips status={owner.status || "active"} />
                    </div>
                </td>
                <td className="p-4 relative text-center">
                    <div className="flex justify-center">
                        <OwnerOptionsMenu id={owner._id || owner.id} />
                    </div>
                </td>
            </tr>
        );
    };

    const renderMobileCard = (owner) => {
        const ownerName = getOwnerName(owner);
        const roleText = (owner.user_role || owner.role || "User").replace(/[_-]/g, " ");
        return (
            <div key={owner._id || owner.id} className="flex w-full flex-col gap-4 rounded-xl border border-line bg-card p-4 text-slate-900 dark:text-white">
                <div className="flex items-start justify-between gap-4">
                    <div className="relative flex w-full flex-col items-center gap-3">
                        <div className="flex w-full items-start justify-between gap-3">
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-soft ring-1 ring-line">
                                <Image
                                    src={owner.display_picture ? `https://app.xpacy.com/src/upload/display_img/${owner.display_picture}` : "/avatar.png"}
                                    alt=""
                                    className="object-cover"
                                    unoptimized
                                    fill
                                />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="break-words font-semibold text-slate-900 dark:text-white">{ownerName}</p>
                                    <OwnerOptionsMenu id={owner._id || owner.id} />
                                </div>
                            </div>
                        </div>
                        <div className="flex w-full flex-col gap-y-3">
                            <div className="flex justify-between gap-3">
                                <label className="text-sm text-slate-600 dark:text-slate-300">Name</label>
                                <span className="text-right text-sm font-semibold text-slate-900 dark:text-white">{ownerName}</span>
                            </div>
                            <div className="flex justify-between gap-3">
                                <label className="text-sm text-slate-600 dark:text-slate-300">Email</label>
                                <p className="max-w-[280px] truncate text-xs text-slate-600 dark:text-slate-300">{owner.email}</p>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <label className="text-sm text-slate-600 dark:text-slate-300">Role</label>
                                <span className={`inline-block w-fit rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                                    owner.user_role === "Admin"
                                        ? "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                                        : owner.user_role === "Property Owner"
                                          ? "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                                          : "bg-soft text-slate-900 dark:text-white"
                                }`}>
                                    {roleText}
                                </span>
                            </div>

                            <div className="flex flex-col gap-2 rounded-lg border border-line bg-soft/40 p-3 text-sm text-slate-600 dark:text-slate-300">
                                {variant === "tenant" ? (
                                    <>
                                        <div className="flex items-center justify-between gap-3 text-xs">
                                            <span className="font-semibold text-slate-600 dark:text-slate-300">Property:</span>
                                            <span className="max-w-[160px] truncate font-medium text-slate-900 dark:text-white">{owner.property_name || "N/A"}</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-3 text-xs">
                                            <span className="font-semibold text-slate-600 dark:text-slate-300">Contact:</span>
                                            <div className="flex min-w-0 flex-col items-end">
                                                <span className="truncate font-medium text-slate-900 dark:text-white">{owner.email || "N/A"}</span>
                                                <span className="text-slate-600 dark:text-slate-300">{owner.phone || "N/A"}</span>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="flex items-center justify-between gap-3 text-xs">
                                            <span className="font-semibold text-slate-600 dark:text-slate-300">Phone:</span>
                                            <span className="font-medium text-slate-900 dark:text-white">{owner.phone || "N/A"}</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-3 text-xs">
                                            <span className="font-semibold text-slate-600 dark:text-slate-300">Status:</span>
                                            <StatusChips status={owner.status || "active"} />
                                        </div>
                                        {variant === "registered" && (
                                            <div className="flex items-center justify-between gap-3 text-xs">
                                                <span className="font-semibold text-slate-600 dark:text-slate-300">KYC Status:</span>
                                                <StatusChips status={owner.kyc_status || "N/A"} />
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

   

    return (
        <DataTable
            title={title}
            headers={tableHeadings}
            data={owners}
            renderRow={renderRow}
            renderMobileCard={renderMobileCard}
            headerActions={null}
        />
    )
}