import { redirect } from "next/navigation";

export default function Page() {
  redirect("/admin/add-new-property?returnTo=%2Fdashboard%2Ffacility-manager%2Fproperties");
}

