"use client"
import toast from "react-hot-toast";

export default function BookShortletButton({ onClick, children, id, property_status, isAuthenticated }) {
    const handleClick = async (e) => {
        if (!isAuthenticated) {
            toast.error("Please log in to continue");
            if (onClick) onClick(e);
            return;
        }

        if (onClick) onClick(e);
    }

    return <button onClick={handleClick} className="py-2 px-4 w-full font-mono bg-primary rounded-lg text-white cursor-pointer">{children}</button>
}
