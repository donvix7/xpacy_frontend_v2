"use client"
import { FaBarsStaggered } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import NavMenu from "./NavMenu";
import Link from "next/link";
import SidebarLogo from "./SidebarLogo";
import SidebarNav from "./SidebarNav";
import { usePathname, useSearchParams } from "next/navigation";
import { Armchair, BriefcaseBusiness, Home } from "lucide-react";
import {
    getBusinessHref,
    getPublicNavigationLinks,
    getServiceNavigationItems,
    isPublicNavigationLinkActive,
} from "@/app/_lib/public-navigation";


export default function MobileNav({ children, isSidebar = false, role = "user", isOrganizationAdmin = false, isLoggedIn = false, unreadNotificationsCount = 0 }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const orgId = searchParams.get("organizationId");
    const currentType = searchParams.get("type") || "";
    const links = getPublicNavigationLinks(orgId, isLoggedIn);
    const serviceItems = getServiceNavigationItems(orgId);
    const businessHref = getBusinessHref(orgId);
    const hasUnread = isSidebar && Number(unreadNotificationsCount) > 0;

    return (
        <NavMenu>
            <NavMenu.Open>
                <MobileNavBtns hasUnread={hasUnread} />
            </NavMenu.Open>
            <NavMenu.Window isSidebar={isSidebar}>
                {
                    isSidebar ?
                        (
                            <MobileSideBarWindow
                                role={role}
                                isOrganizationAdmin={isOrganizationAdmin}
                                unreadNotificationsCount={unreadNotificationsCount}
                            />
                        ) :
                        (
                            <MainAppWindow
                                pathname={pathname}
                                currentType={currentType}
                                links={links}
                                serviceItems={serviceItems}
                                businessHref={businessHref}
                            >
                                {children}
                            </MainAppWindow>
                        )
                }

            </NavMenu.Window>
        </NavMenu>
    )
}

const MobileNavBtns = ({ isOpen, open, hasUnread = false }) => {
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
                    className="relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-card text-ink transition-colors hover:bg-soft text-xl lg:hidden"
                >
                    <FaBarsStaggered />
                    {hasUnread ? (
                        <span
                            aria-hidden="true"
                            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-card"
                        />
                    ) : null}
                </button>
            )}
        </>
    );
};

const MainAppWindow = ({
    children,
    pathname,
    currentType = "",
    links,
    serviceItems = [],
    businessHref = "/business",
    close,
}) => {
    return (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card text-ink shadow-sm overflow-hidden lg:hidden">
            {links.map(({ label, href }) => {
                const active = isPublicNavigationLinkActive(pathname, href, currentType);
                return (
                    <li key={href} className={active ? "bg-soft font-semibold text-ink" : "text-mute hover:bg-soft hover:text-ink transition-colors"}>
                        <Link href={href} onClick={close} aria-current={active ? "page" : undefined} className="flex min-h-11 items-center justify-center px-4 text-sm font-medium">
                            {label}
                        </Link>
                    </li>
                );
            })}
            {serviceItems.length > 0 && (
                <li className="bg-soft/40 px-4 py-3 text-left font-sans">
                    <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-mute">
                        Services
                    </p>
                    <div className="flex flex-col gap-1.5">
                        {serviceItems.map((item) => {
                            const active = isPublicNavigationLinkActive(pathname, item.href, currentType);
                            const Icon = item.id === "interior-design" ? Armchair : Home;
                            return (
                                <Link
                                    key={item.id}
                                    href={item.href}
                                    onClick={close}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex items-start gap-2.5 rounded-lg p-2 transition-colors ${
                                        active ? "bg-card font-semibold text-ink shadow-xs" : "text-ink hover:bg-card"
                                    }`}
                                >
                                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-ink">{item.label}</p>
                                        <p className="mt-0.5 text-[11px] leading-snug text-mute">
                                            {item.description}
                                        </p>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </li>
            )}
            <li className="px-3 py-2.5">
                <Link
                    href={businessHref}
                    onClick={close}
                    className="flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#C8A46B]/85 bg-[#C8A46B]/10 px-4 text-xs font-semibold text-[#8A6732] transition-colors hover:bg-[#C8A46B]/20 dark:border-[#C8A46B]/60 dark:text-[#E5C68E]"
                >
                    <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Xpacy For Business</span>
                </Link>
            </li>
            {children}
        </ul>
    );
};


const MobileSideBarWindow = ({ role, isOrganizationAdmin, unreadNotificationsCount = 0, close, isVisible = false }) => {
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
                    unreadNotificationsCount={unreadNotificationsCount}
                    onNavigate={close}
                />
            </div>
        </aside>
    );
};
