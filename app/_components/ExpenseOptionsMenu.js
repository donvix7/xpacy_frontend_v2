"use client";

import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight, Pencil } from "lucide-react";
import OptionsMenu from "./OptionsMenu";

export default function ExpenseOptionsMenu({
    expenseId,
    detailHref = null,
    editHref = null,
    canManage = true,
}) {
    const reactId = useId();
    const hasEdit = Boolean(canManage && editHref);

    if (!detailHref && !hasEdit) return null;

    const menuId = `expense-menu-${expenseId || reactId}`;

    return (
        <OptionsMenu id={menuId}>
            {detailHref && (
                <Link
                    href={detailHref}
                    data-close-menu="true"
                    className="w-full text-left"
                >
                    <div
                        className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-ink transition-colors hover:bg-soft ${
                            hasEdit ? "border-b border-line/60" : ""
                        }`}
                    >
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
                        <span className="text-[13px] font-medium text-ink">
                            View expense
                        </span>
                    </div>
                </Link>
            )}

            {hasEdit && (
                <Link
                    href={editHref}
                    data-close-menu="true"
                    className="w-full text-left"
                >
                    <div className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-ink transition-colors hover:bg-soft">
                        <Pencil className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
                        <span className="text-[13px] font-medium text-ink">
                            Edit expense
                        </span>
                    </div>
                </Link>
            )}
        </OptionsMenu>
    );
}
