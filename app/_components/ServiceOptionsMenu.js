"use client";
import { usePathname } from "next/navigation";
import { VscNote } from "react-icons/vsc";
import { RiDeleteBin6Line } from "react-icons/ri";
import { MdOutlineAssignmentInd, MdOutlineReceipt } from "react-icons/md";
import TableItemOptionsMenu from "./TableItemOptionsMenu";

export default function ServiceOptionsMenu({ id, hasProvider }) {
    const pathname = usePathname() || "";
    if (!id) return null;
    const encodedId = encodeURIComponent(String(id));
    const returnTo = pathname || "/dashboard/admin/services";
    const encodedReturnTo = encodeURIComponent(returnTo);
    const detailsHref = `/admin/service-details/${encodedId}?returnTo=${encodedReturnTo}`;

    const actions = [
        {
            label: "View details",
            href: detailsHref,
            icon: <VscNote className="text-gray-400" />,
        },
        {
            label: "Issue invoice",
            href: `/admin/issue-invoice/${encodedId}?type=service&returnTo=${encodedReturnTo}`,
            icon: <MdOutlineReceipt className="text-gray-400" />,
        },
        {
            label: hasProvider ? "Reassign provider" : "Assign provider",
            href: detailsHref,
            icon: <MdOutlineAssignmentInd className="text-gray-400" />,
        },
        {
            label: "Delete service request",
            icon: <RiDeleteBin6Line className="text-gray-400" />,
            onClick: () => console.log("delete service", id),
        },
    ];

    return (
        <TableItemOptionsMenu actions={actions} menuId={`service-menu-${id}`} />
    );
}
