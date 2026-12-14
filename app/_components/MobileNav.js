"use client"
import { FaBarsStaggered } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import NavMenu from "./NavMenu";
import Link from "next/link";
import ReferralSidebarNav from "./ReferralSidebarNav";
import SidebarLogo from "./SidebarLogo";
import SidebarNav from "./SidebarNav";
import { useCloseModal } from "../_hooks/useCloseModal";
import { usePathname, useSearchParams } from "next/navigation";
import { getPublicNavigationLinks, isPublicNavigationLinkActive } from "@/app/_lib/public-navigation";


export default function MobileNav({ children, isSidebar = false, role = "user", isOrganizationAdmin = false, isLoggedIn = false }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const links = getPublicNavigationLinks(searchParams.get("organizationId"), isLoggedIn);

    return (
        <NavMenu>
            <NavMenu.Open>
                <MobileNavBtns />
            </NavMenu.Open>
            <NavMenu.Window isSidebar={isSidebar}>
                {
                    isSidebar ?
                        (
                            <MobileSideBarWindow role={role} isOrganizationAdmin={isOrganizationAdmin} />
                        ) :
                        (
                            <MainAppWindow pathname={pathname} links={links}>
                                {children}
                            </MainAppWindow>
                        )
                }

            </NavMenu.Window>
        </NavMenu>
    )
}

const MobileNavBtns = ({ isOpen, open }) => {
    return (
        <>
            {isOpen ? (
                <button
                    type="button"
                    onClick={open}
                    aria-label="Close menu"
                    aria-expanded={isOpen}
                    className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-card text-ink transition-colors hover:bg-soft text-xl lg:hidden"
                >
                    <IoCloseSharp />
                </button>
            ) : (
                <button
                    type="button"
                    onClick={open}
                    aria-label="Open menu"
                    aria-expanded={isOpen}
                    className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-card text-ink transition-colors hover:bg-soft text-xl lg:hidden"
                >
                    <FaBarsStaggered />
                </button>
            )}
        </>
    );
};

const MainAppWindow = ({ children, pathname, links, close }) => {
    return (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card font-mono text-ink shadow-sm overflow-hidden lg:hidden">
            {links.map(({ label, href }) => {
                const active = isPublicNavigationLinkActive(pathname, href);
                return (
                    <li key={href} className={active ? "bg-soft font-semibold text-ink" : "text-mute hover:bg-soft hover:text-ink transition-colors"}>
                        <Link href={href} onClick={close} aria-current={active ? "page" : undefined} className="flex min-h-11 items-center justify-center px-4 text-sm font-medium">
                            {label}
                        </Link>
                    </li>
                );
            })}
            {children}
        </ul>
    );
};


const MobileSideBarWindow = ({ role, isOrganizationAdmin, close, isVisible = false }) => {
    return (
        <aside
            onClick={(e) => e.stopPropagation()}
            style={{
                width: "275px",
                maxWidth: "85vw",
                height: "100dvh",
                transform: isVisible ? "translateX(0)" : "translateX(-100%)",
                transition: "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform",
            }}
            className="relative z-10 flex flex-col gap-5 bg-side px-4 py-6 text-left text-side-ink shadow-2xl"
        >
            <div className="flex w-full items-center justify-between gap-2">
                <div className="min-w-0 overflow-hidden" onClick={close}>
                    <SidebarLogo />
                </div>
                <button
                    type="button"
                    onClick={close}
                    aria-label="Close sidebar"
                    className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-side-ink transition-colors hover:bg-white/20 hover:text-white text-xl"
                >
                    <IoCloseSharp />
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <SidebarNav
                    role={role}
                    isOrganizationAdmin={isOrganizationAdmin}
                    onNavigate={close}
                />
            </div>
        </aside>
    );
};
