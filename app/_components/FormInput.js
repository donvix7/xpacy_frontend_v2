export default function FormInput({ label, children, id, tooltip }) {
    return (
        <div
            data-form-input-field="true"
            className="flex w-full min-w-0 flex-col space-y-2 font-mono md:flex-1 [&>input]:w-full [&>select]:w-full [&>div]:w-full"
        >
            {label && (
                <label
                    htmlFor={id}
                    data-tooltip={tooltip || undefined}
                    className="text-[13px] font-medium text-mute"
                >
                    {label}
                </label>
            )}
            {children}
        </div>
    );
}
