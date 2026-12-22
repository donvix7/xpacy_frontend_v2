import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppHeader from "../_components/AppHeader";
import BookServiceForm from "../_components/BookServiceForm";
import Footer from "../_components/Footer";
import {
  getAllBuildings,
  getAllUnits,
  getManagedProperties,
  getMyProperties,
  getMyRentedProperties,
  getOrganizationProperties,
  getProperties,
  getUserProfile,
} from "../_lib/data-services";

function unwrapArray(value, key) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (key && Array.isArray(value?.data?.[key])) return value.data[key];
  if (key && Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

function dedupeProperties(lists) {
  const seen = new Set();
  const merged = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const id = String(item.id || item._id || "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      merged.push(item);
    }
  }
  return merged;
}

const getParam = (params, key) =>
  typeof params?.[key] === "string" ? params[key].trim() : "";

export default async function Page({ searchParams }) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const token = cookieStore.get("token");
  const isAuthenticated = Boolean(token?.value);

  const initialParams = {
    propertyId: getParam(params, "propertyId"),
    organizationId: getParam(params, "organizationId"),
    category: getParam(params, "category") || getParam(params, "service"),
    title: getParam(params, "title"),
    description: getParam(params, "description"),
    unitId: getParam(params, "unitId"),
    buildingId: getParam(params, "buildingId"),
    priority: (getParam(params, "priority") || "LOW").toUpperCase(),
    estimatedCost: getParam(params, "estimatedCost"),
    date: getParam(params, "date"),
    time: getParam(params, "time"),
    scheduledAt: getParam(params, "scheduledAt"),
    location: getParam(params, "location"),
  };

  const [userRes, myPropsRes, managedPropsRes, rentedPropsRes, orgPropsRes] =
    await Promise.allSettled([
      isAuthenticated ? getUserProfile(token) : Promise.resolve(null),
      isAuthenticated ? getMyProperties() : Promise.resolve([]),
      isAuthenticated ? getManagedProperties() : Promise.resolve([]),
      isAuthenticated ? getMyRentedProperties() : Promise.resolve([]),
      initialParams.organizationId
        ? getOrganizationProperties(initialParams.organizationId)
        : getProperties({ limit: 50 }),
    ]);

  const user = userRes.status === "fulfilled" ? userRes.value : null;
  const properties = dedupeProperties([
    myPropsRes.status === "fulfilled" ? myPropsRes.value : [],
    managedPropsRes.status === "fulfilled" ? managedPropsRes.value : [],
    rentedPropsRes.status === "fulfilled" ? rentedPropsRes.value : [],
    orgPropsRes.status === "fulfilled"
      ? Array.isArray(orgPropsRes.value?.[0])
        ? orgPropsRes.value[0]
        : orgPropsRes.value
      : [],
  ]);

  let resolvedPropertyId = initialParams.propertyId;
  if (!resolvedPropertyId && initialParams.location && properties.length > 0) {
    const loc = initialParams.location.toLowerCase();
    const matched = properties.find((p) => {
      const hay = [p?.name, p?.property_name, p?.title, p?.address, p?.city, p?.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(loc);
    });
    if (matched) {
      resolvedPropertyId = String(matched.id || matched._id || "").trim();
    }
  }
  if (!resolvedPropertyId && properties.length === 1) {
    resolvedPropertyId = String(properties[0]?.id || properties[0]?._id || "").trim();
  }

  let initialUnits = [];
  let initialBuildings = [];
  if (resolvedPropertyId && isAuthenticated) {
    const [unitsRes, buildingsRes] = await Promise.allSettled([
      getAllUnits(resolvedPropertyId),
      getAllBuildings(resolvedPropertyId),
    ]);
    initialUnits =
      unitsRes.status === "fulfilled"
        ? unwrapArray(unitsRes.value, "units")
        : [];
    initialBuildings =
      buildingsRes.status === "fulfilled"
        ? unwrapArray(buildingsRes.value, "buildings")
        : [];
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />
      <div className="mx-auto w-full max-w-4xl px-4 pt-6 sm:px-6">
        <Link
          href={initialParams.organizationId ? `/management?organizationId=${encodeURIComponent(initialParams.organizationId)}` : "/management"}
          className="inline-flex items-center gap-2 text-sm font-medium text-mute transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to facility management</span>
        </Link>
      </div>
      <main className="mx-auto flex w-full max-w-4xl grow justify-center px-4 pb-20 pt-6 sm:px-6">
        <BookServiceForm
          user={user}
          isAuthenticated={isAuthenticated}
          properties={properties}
          initialUnits={initialUnits}
          initialBuildings={initialBuildings}
          initialParams={{
            ...initialParams,
            propertyId: resolvedPropertyId,
          }}
        />
      </main>
      <Footer />
    </div>
  );
}
