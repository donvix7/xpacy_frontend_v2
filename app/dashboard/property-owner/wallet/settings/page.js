import WalletSettingsView from "@/app/_components/WalletSettingsView";

export default function WalletSettingsPage() {
    return (
        <WalletSettingsView
            backHref="/dashboard/property-owner/wallet"
            readOnly={true}
        />
    );
}
