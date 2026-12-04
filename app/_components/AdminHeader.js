"use client";

import BackBtn from "@/app/_components/BackBtn";

export default function AdminHeader({ title = "Management Console", backHref = "/dashboard" }) {
    return (
        <div className="mb-2 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
            <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">
                    Management Console
                </p>
                <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-primary sm:text-3xl">
                    {title}
                </h1>
            </div>
            <BackBtn fallbackHref={backHref} />
        </div>
    );
}
