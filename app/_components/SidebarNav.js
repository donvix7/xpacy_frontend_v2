"use client"
import Link from "next/link";
import {usePathname} from "next/navigation";
import { RxDashboard } from "react-icons/rx";
import { FiBell } from "react-icons/fi";
import { BiBuildingHouse, BiShield } from "react-icons/bi";
import { FaIdCard, FaRegHeart } from "react-icons/fa";
import { IoCardOutline, IoDocumentOutline, IoLogInOutline, IoPeopleOutline } from "react-icons/io5";
import { RiUserSettingsLine } from "react-icons/ri";
import { LuBell, LuLayoutDashboard, LuMessageCircleQuestion, LuMessageSquare, LuWrench } from "react-icons/lu";
import { IoCalendarOutline } from "react-icons/io5";
import { RiHome2Line, RiSearchLine, RiSettings3Line, RiPulseLine } from "react-icons/ri";
import { Archive, Calendar1, File, Image as ImageIcon, MessageSquare, PlayIcon, Settings, User, User2 } from "lucide-react";
import { FaBroom, FaCheck, FaClipboardList, FaFile, FaHandshake, FaWallet, FaWrench } from "react-icons/fa6";
import { TbBuilding, TbBuildingCommunity, TbFileText, TbHelp, TbReportAnalytics, TbSettings, TbUsers } from "react-icons/tb";
import { HiOutlineClipboardList } from "react-icons/hi";
import { BsStack, BsTools } from "react-icons/bs";
import { GiPayMoney, GiTakeMyMoney } from "react-icons/gi";
import { MdInventory2, MdOutlineReceipt, MdOutlineReport } from "react-icons/md";


export default function SidebarNav({
    role = "user",
    isOrganizationAdmin = false,
    collapsed = false,
    unreadNotificationsCount = 0,
    onNavigate,
}) {
    const userNavList = [
        {
            text: "Go to Homepage",
            link: "/",
            icon: <RiHome2Line />
        },
        {
            text: "Dashboard",
            link: "/dashboard/user",
            icon: <RxDashboard />
        },
        
        {
            text: "Notifications",
            link: "/dashboard/user/notifications",
            icon: <FiBell />
        },
   
        {
            text: "Saved Properties",
            link: "/dashboard/user/saved-properties",
            icon: <FaRegHeart />
        },
          {
            text: "My Wallet",
            link: "/dashboard/user/wallet",
            icon: <FaWallet />
        },

        {
            text: "Bookings",
            link: "/dashboard/user/bookings",
            icon: <Calendar1 />
        },
        {
            text: "Booked Services",
            link: "/dashboard/user/booked-services",
            icon: <IoCalendarOutline />
        },
        {
            text: "Subscriptions",
            link: "/dashboard/user/subscriptions",
            icon: <IoDocumentOutline />
        },
        {
            text: "Payments",
            link: "/dashboard/user/payments",
            icon: <IoCardOutline />
        },
        {
            text: "Profile Settings",
            link: "/dashboard/user/profile-settings",
            icon: <RiUserSettingsLine />
        },
        {
            text: "Help/Support",
            link: "/contact",
            icon: <LuMessageCircleQuestion />
        },
        {
            text: "KYC Verification",
            link: "/dashboard/user/kyc",
            icon: <FaIdCard />
        }
    ];

    const adminNavList = [
        {
            text: "Dashboard",
            link: "/dashboard/admin",
            icon: <RxDashboard />
        },
        {
            text: "Notifications",
            link: "/dashboard/admin/notifications",
            icon: <FiBell />
        },
        {
            text: "Users",
            link: "/dashboard/admin/users",
            icon: <User />
        },
        {
            text: "Organizations",
            link: "/dashboard/admin/organizations",
            icon: <TbBuildingCommunity />
        },
        {
            text: "Blogs",
            link: "/dashboard/admin/blogs",
            icon: <MessageSquare />
        },
             {
            text: "My Wallet",
            link: "/dashboard/admin/wallet",
            icon: <FaWallet />
        },
        {
            text: "Subscription Payments",
            link: "/dashboard/admin/payments",
            icon: <IoCardOutline />
        },
        {
            text: "Subscriptions",
            link: "/dashboard/admin/subscriptions",
            icon: <IoDocumentOutline />
        },
        {
            text: "Reports & Analytics",
            link: "/dashboard/admin/reports-analytics",
            icon: <RiUserSettingsLine />
        },
        {
            text: "Settings",
            link: "/dashboard/admin/settings",
            icon: <Settings />
        },
        {
            text: "FAQs",
            link: "/dashboard/admin/faqs",
            icon: <LuMessageCircleQuestion />
        }
    ];

    const propertyOwnerNavList = [
        {
            text: "Dashboard",
            link: "/dashboard/property-owner",
            icon: <RxDashboard className="w-5 h-5" />,
        },
        {
            text: "Notifications",
            link: "/dashboard/property-owner/notifications",
            icon: <FiBell className="w-5 h-5" />,
        },
        {
            text: "My Properties",
            link: "/dashboard/property-owner/properties",
            icon: <BiBuildingHouse className="w-5 h-5" />,
        },
          {
            text: "Organizations",
            link: "/dashboard/property-owner/organizations",
            icon: <TbBuildingCommunity />
        },
        {
            text: "Tenants",
            link: "/dashboard/property-owner/tenants",
            icon: <IoPeopleOutline className="w-5 h-5" />,
        },
      
        {
            text: "Vendor",
            link: "/dashboard/property-owner/vendor",
            icon: <FaHandshake className="w-5 h-5" />,
        },
        {
            text: "Utilities",
            link: "/dashboard/property-owner/utility-management",
            icon: <TbBuildingCommunity className="w-5 h-5" />,
        },
        {
            text: "Inventory",
            link: "/dashboard/property-owner/inventory",
            icon: <Archive className="w-5 h-5" />,
        },
        {
            text: "Inspections",
            link: "/dashboard/property-owner/inspections",
            icon: <HiOutlineClipboardList className="w-5 h-5" />,
        },
        {
            text: "Services Requests",
            link: "/dashboard/property-owner/services",
            icon: <BsTools className="w-5 h-5" />,
        },
         {
            text: "Subscriptions",
            link: "/dashboard/property-owner/subscriptions",
            icon: <IoDocumentOutline />
        },
             {
            text: "My Wallet",
            link: "/dashboard/property-owner/wallet",
            icon: <FaWallet />
        },
            {
            text: "Expenses",
            link: "/dashboard/property-owner/expenses",
            icon: <FaWallet />
        },
        {
            text: "Bookings",
            link: "/dashboard/property-owner/bookings",
            icon: <IoCalendarOutline className="w-5 h-5" />,
        },
        {
            text: "Rents",
            link: "/dashboard/property-owner/rents",
            icon: <GiTakeMyMoney className="w-5 h-5" />,
        },
       
        {
            text: "Security",
            link: "/dashboard/property-owner/security",
            icon: <BiShield className="w-5 h-5" />,
        },
        {
            text: "Community Forum",
            link: "/dashboard/property-owner/community-forum",
            icon: <LuMessageSquare className="w-5 h-5" />,
        },
        {
            text: "Payments",
            link: "/dashboard/property-owner/payments",
            icon: <GiPayMoney className="w-5 h-5" />,
        },
        {
            text: "Reports & Analytics",
            link: "/dashboard/property-owner/reports",
            icon: <MdOutlineReport className="w-5 h-5" />,
        },
         {
            text: "Documents",
            link: "/dashboard/property-owner/documents",
            icon: <FaFile className="w-5 h-5" />,
        },
        {
            text: "Media Library",
            link: "/dashboard/property-owner/media",
            icon: <ImageIcon className="w-5 h-5" />,
        },
        {
            text: "Profile Settings",
            link: "/dashboard/property-owner/settings",
            icon: <RiSettings3Line className="w-5 h-5" />,
        },
        {
            text: "Help/Support",
            link: "/contact",
            icon: <LuMessageCircleQuestion className="w-5 h-5" />,
        },
    ];

    const facilityManagerNavList = [
        {
            text: "Dashboard",
            link: "/dashboard/facility-manager",
            icon: <RxDashboard />
        },
        {
            text: "Notifications",
            link: "/dashboard/facility-manager/notifications",
            icon: <FiBell />
        },
        {
            text: "Organizations",
            link: "/dashboard/facility-manager/organizations",
            icon: <TbBuildingCommunity />
        },
        {
            text: "My Properties",
            link: "/dashboard/facility-manager/properties",
            icon: <BiBuildingHouse />
        },
       
        {
            text: "Bookings",
            link: "/dashboard/facility-manager/bookings",
            icon: <FaCheck />
        },
     
        {
            text: "Subscriptions",
            link: "/dashboard/facility-manager/subscriptions",
            icon: <IoDocumentOutline />
        },
        {
            text: "My Wallet",
            link: "/dashboard/facility-manager/wallet",
            icon: <FaWallet />
        },
        {
            text: "Expenses",
            link: "/dashboard/facility-manager/expenses",
            icon: <FaWallet />
        },
        {
            text: "Invoices",
            link: "/dashboard/facility-manager/invoices",
            icon: <MdOutlineReceipt className="w-5 h-5" />
        },
        {
            text: "Payments",
            link: "/dashboard/facility-manager/payments",
            icon: <IoCardOutline />
        },
        {
            text: "Documents",
            link: "/dashboard/facility-manager/documents",
            icon: <FaFile className="w-5 h-5" />
        },
        {
            text: "Media Library",
            link: "/dashboard/facility-manager/media",
            icon: <ImageIcon className="w-5 h-5" />
        },
        {
            text: "Reports & Analytics",
            link: "/dashboard/facility-manager/reports",
            icon: <RiUserSettingsLine />
        },
        {
            text: "Community Forum",
            link: "/dashboard/facility-manager/community-forum",
            icon: <LuMessageSquare className="w-5 h-5" />
        },
        {
            text: "Profile Settings",
            link: "/dashboard/facility-manager/settings",
            icon: <RiSettings3Line className='w-5 h-5' />
        },
        {
            text: "Help/Support",
            link: "/contact",
            icon: <LuMessageCircleQuestion />
        }
    ];

    const propertyManagerNavList = [
        {
            text: "Dashboard",
            link: "/dashboard/property-manager",
            icon: <LuLayoutDashboard className="w-5 h-5" /> // Dashboard/layout icon
        },
        {
            text: "Notifications",
            link: "/dashboard/property-manager/notifications",
            icon: <LuBell className="w-5 h-5" /> // Bell for notifications
        },
        {
            text: "Organizations",
            link: "/dashboard/property-manager/organizations",
            icon: <TbBuildingCommunity className="w-5 h-5" /> // Building community represents organizations
        },
        {
            text: "My Properties",
            link: "/dashboard/property-manager/properties",
            icon: <TbBuilding className="w-5 h-5" />, // Building represents properties
            tourId: "pm-nav-properties",
        },
        {
            text: "Tenants",
            link: "/dashboard/property-manager/tenants",
            icon: <TbUsers className="w-5 h-5" />, // Users/people represents tenants
            tourId: "pm-nav-tenants",
        },
        {
            text: "Leases",
            link: "/dashboard/property-manager/leases",
            icon: <TbFileText className="w-5 h-5" /> // File text represents lease documents
        },
        {
            text: "Bookings",
            link: "/dashboard/property-manager/bookings",
            icon: <IoCalendarOutline className="w-5 h-5" />, // Calendar represents bookings
            tourId: "pm-nav-bookings",
        },
        {
            text: "Utilities",
            link: "/dashboard/property-manager/utility-management",
            icon: <TbBuildingCommunity className="w-5 h-5" /> // Building community represents utilities
        },
        {
            text: "Inventory",
            link: "/dashboard/property-manager/inventory",
            icon: <MdInventory2 className="w-5 h-5" /> // Inventory box represents inventory
        },
        {
            text: "Inspections",
            link: "/dashboard/property-manager/inspections",
            icon: <FaClipboardList className="w-5 h-5" /> // Clipboard list represents inspections
        },
        {
            text: "Maintenance",
            link: "/dashboard/property-manager/maintenance",
            icon: <FaWrench className="w-5 h-5" />, // Wrench represents maintenance/work orders
            tourId: "pm-nav-maintenance",
        },
        {
            text: "Housekeeping",
            link: "/dashboard/property-manager/housekeeping",
            icon: <FaBroom className="w-5 h-5" /> // Broom represents housekeeping
        },
        {
            text: "Check-ins",
            link: "/dashboard/property-manager/check-ins",
            icon: <IoLogInOutline className="w-5 h-5" /> // Log-in represents guest check-in/out
        },
        {
            text: "Services Requests",
            link: "/dashboard/property-manager/services",
            icon: <LuWrench className="w-5 h-5" /> // Wrench represents service requests
        },
        {
            text: "Vendor",
            link: "/dashboard/property-manager/vendor",
            icon: <FaHandshake className="w-5 h-5" /> // Handshake represents vendors
        },
        {
            text: "Rents",
            link: "/dashboard/property-manager/rents",
            icon: <GiTakeMyMoney className="w-5 h-5" />
        },
        {
            text: "Security",
            link: "/dashboard/property-manager/security",
            icon: <BiShield className="w-5 h-5" />
        },
        {
            text: "Payments",
            link: "/dashboard/property-manager/payments",
            icon: <GiPayMoney className="w-5 h-5" />,
            tourId: "pm-nav-payments",
        },
        {
            text: "Community Forum",
            link: "/dashboard/property-manager/community-forum",
            icon: <LuMessageSquare className="w-5 h-5" /> // Message square represents community/forum
        },
        {
            text: "Documents",
            link: "/dashboard/property-manager/documents",
            icon: <FaFile className="w-5 h-5" />
        },
        {
            text: "Media Library",
            link: "/dashboard/property-manager/media",
            icon: <ImageIcon className="w-5 h-5" />
        },
        {
            text: "Reports & Analytics",
            link: "/dashboard/property-manager/reports",
            icon: <TbReportAnalytics className="w-5 h-5" /> // Report/analytics icon
        },
        {
            text: "Profile Settings",
            link: "/dashboard/property-manager/settings",
            icon: <TbSettings className="w-5 h-5" /> // Settings gear
        },
        {
            text: "Help/Support",
            link: "/contact",
            icon: <TbHelp className="w-5 h-5" /> // Help/question mark
        }
    ];
    let navList = [];
    if (role?.toLowerCase() === "admin") navList = adminNavList;
    else if (role?.toLowerCase() === "facility-manager") navList = facilityManagerNavList;
    else if (role?.toLowerCase() === "property-owner") navList = propertyOwnerNavList;
    else if (role?.toLowerCase() === "property-manager") navList = propertyManagerNavList;
    else navList = userNavList;

    const pathname = usePathname();
    const unreadCount = Math.max(0, Number(unreadNotificationsCount) || 0);
    return (
        <ul
            className={`flex flex-col gap-1.5 w-full h-full z-10 ${
                collapsed ? "items-center" : ""
            }`}
        >
            {navList.map((list, index) => {
                const label = String(list.text || "").trim();
                const isActive = pathname === list.link;
                const isNotificationsItem =
                    label.toLowerCase() === "notifications" ||
                    String(list.link || "").endsWith("/notifications");
                const showUnreadBadge = isNotificationsItem && unreadCount > 0;
                const unreadDisplay = unreadCount > 99 ? "99+" : String(unreadCount);
                const collapsedUnreadDisplay = unreadCount > 9 ? "9+" : String(unreadCount);
                const accessibleLabel = showUnreadBadge
                    ? `${label} (${unreadCount} unread)`
                    : label;
                return (
                    <li
                        key={index}
                        data-tour={list.tourId || undefined}
                        className={`group rounded-lg transition-colors duration-200 ${
                            collapsed ? "w-11" : "w-full"
                        } ${isActive ? "bg-side-active" : "hover:bg-side-2"}`}
                    >
                        <Link
                            href={list.link}
                            onClick={onNavigate}
                            title={collapsed ? accessibleLabel : undefined}
                            aria-label={accessibleLabel}
                            className={
                                collapsed
                                    ? "flex h-11 w-11 items-center justify-center rounded-lg"
                                    : "flex w-full items-center gap-3.5 px-3 py-3"
                            }
                        >
                            <span
                                className={`relative flex shrink-0 items-center justify-center [&_svg]:h-5 [&_svg]:w-5 transition-colors ${
                                    isActive
                                        ? "text-white"
                                        : "text-side-ink/80 group-hover:text-white"
                                }`}
                            >
                                {list.icon}
                                {collapsed && showUnreadBadge ? (
                                    <span
                                        aria-hidden="true"
                                        className={`absolute -right-1.5 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-[16px] text-white tabular-nums ring-2 ${
                                            isActive ? "ring-side-active" : "ring-side"
                                        }`}
                                    >
                                        {collapsedUnreadDisplay}
                                    </span>
                                ) : null}
                            </span>
                            {!collapsed ? (
                                <>
                                    <span className="min-w-0 flex-1 truncate whitespace-nowrap text-[15px] font-medium text-side-ink">
                                        {label}
                                    </span>
                                    {showUnreadBadge ? (
                                        <span
                                            aria-hidden="true"
                                            className="ml-auto inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white tabular-nums shadow-xs"
                                        >
                                            {unreadDisplay}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
