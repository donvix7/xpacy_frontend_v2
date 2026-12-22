import { Info } from "lucide-react";
import { formatInputAction } from "@/app/_lib/tooltip-text";

export default function FormInput({ label, children, id, tooltip }) {
    const resolvedTooltip =
        tooltip ||
        (typeof label === "string" && label.trim()
            ? formatInputAction(label)
            : "Enter field details");

    return (
        <div className="flex w-full min-w-0 flex-col space-y-2 font-mono md:flex-1 [&>input]:w-full [&>select]:w-full [&>div]:w-full">
            <div className="flex items-center gap-1.5">
                <label htmlFor={id} className="text-[13px] font-medium text-mute">
                    {label}
                </label>
                <button
                    type="button"
                    data-input-tooltip-trigger="true"
                    data-tooltip={resolvedTooltip}
                    aria-label={resolvedTooltip}
                    className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-mute transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
            </div>
            {children}
        </div>
    );
}
