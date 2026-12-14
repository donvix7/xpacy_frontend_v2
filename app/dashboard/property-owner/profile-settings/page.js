import ProfileForm from "@/app/_components/ProfileForm";
import ProfilePhoto from "@/app/_components/ProfilePhoto";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import { getUserProfile } from "@/app/_lib/data-services";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export default async function Page() {
    const results = await Promise.allSettled([getUserProfile()]);
    const dataErrorMessages = getSettledErrorMessages(results);
    const profile = results[0].status === "fulfilled" ? results[0].value : null;
    return (
        <div className="p-2">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                <p className="lg:text-4xl text-[28px] text-primary font-bold capitalize">Account Settings</p>
            </div>
            <div className="flex flex-col gap-12">
                <DashboardGridItem title={"Profile Information"}>
                    <ProfilePhoto profile={profile} readOnly={true} />
                </DashboardGridItem>
                <DashboardGridItem title={"Personal Information"}>
                    <ProfileForm profile={profile} readOnly={true} />
                </DashboardGridItem>
            </div>
        </div>
    )
}