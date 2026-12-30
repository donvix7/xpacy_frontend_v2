import DistributionDonutChart from "./DistributionDonutChart";
import { toReportArray } from "@/app/_lib/report-utils";

function formatLabel(raw, fallback = "Unspecified") {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (!cleaned) return fallback;
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getOrgState(org) {
  return (
    org?.state ||
    org?.address?.state ||
    org?.location?.state ||
    org?.province ||
    org?.region ||
    ""
  );
}

const OrganizationDistributionChart = ({ organizations = [] }) => {
  const list = toReportArray(organizations);

  const counts = list.reduce((acc, org) => {
    const label = formatLabel(getOrgState(org), "Unspecified");
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});

  const data = Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return (
    <DistributionDonutChart
      data={data}
      emptyLabel="No organizations available"
    />
  );
};

export default OrganizationDistributionChart;
