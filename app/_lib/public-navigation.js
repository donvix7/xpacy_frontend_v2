export const publicNavigationLinks = [
  { label: "Stays", href: "/?type=shortlet", matchType: "shortlet" },
  { label: "Long stays", href: "/?type=rent", matchType: "rent" },
  { label: "Buy", href: "/?type=buy", matchType: "buy" },
  { label: "Blogs", href: "/blogs" },
];

export const serviceNavigationItems = [
  {
    id: "interior-design",
    label: "Interior design",
    description:
      "Shortlet setups, homes, offices and new developments, designed and furnished.",
    href: "/interior-design",
  },
  {
    id: "facility-management",
    label: "Facility management",
    description:
      "Book trusted pros for plumbing, cleaning, electrical, security, pest control and more, for homes and offices.",
    href: "/management",
  },
];

export function isValidOrganizationId(value) {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    value !== '""' &&
    value !== "null" &&
    value !== "undefined"
  );
}

export function getBusinessHref(organizationId) {
  const isOrg = isValidOrganizationId(organizationId);
  return isOrg
    ? `/business?organizationId=${encodeURIComponent(organizationId)}`
    : "/business";
}

export function getPublicNavigationLinks(organizationId, _isLoggedIn = false) {
  const isOrg = isValidOrganizationId(organizationId);

  return publicNavigationLinks.map(({ label, href, matchType }) => {
    const separator = href.includes("?") ? "&" : "?";
    return {
      label,
      matchType,
      href: isOrg
        ? `${href}${separator}organizationId=${encodeURIComponent(organizationId)}`
        : href,
    };
  });
}

export function getServiceNavigationItems(organizationId) {
  const isOrg = isValidOrganizationId(organizationId);
  return serviceNavigationItems.map((item) => ({
    ...item,
    href: isOrg
      ? `${item.href}?organizationId=${encodeURIComponent(organizationId)}`
      : item.href,
  }));
}

function normalizeNavType(rawType = "") {
  const val = String(rawType || "").trim().toLowerCase();
  if (val === "shortlet" || val === "short_let" || val === "short-let" || val === "stays") {
    return "shortlet";
  }
  if (val === "rent" || val === "lease" || val === "long-stays") {
    return "rent";
  }
  if (val === "buy" || val === "sale" || val === "for-sale") {
    return "buy";
  }
  return "";
}

export function isPublicNavigationLinkActive(pathname, href, currentType = "") {
  const [path, queryString = ""] = String(href || "").split("?");
  if (path === "/" || path === "/listings") {
    const targetParams = new URLSearchParams(queryString);
    const targetType = normalizeNavType(targetParams.get("type") || "");
    if (targetType) {
      return (
        (pathname === "/" || pathname === "/listings") &&
        normalizeNavType(currentType) === targetType
      );
    }
  }
  return path === "/"
    ? pathname === "/"
    : pathname === path || pathname.startsWith(`${path}/`);
}
