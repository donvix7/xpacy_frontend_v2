import FundWalletForm from "@/app/_components/FundWalletForm";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { getWallet } from "@/app/_lib/data-services";

export const metadata = {
  title: "Fund Wallet | XPACY",
  description: "View your virtual account details for wallet transfers.",
};

export default async function FundWalletPage() {
  const results = await Promise.allSettled([getWallet()]);
  const dataErrorMessages = getSettledErrorMessages(results);
  const walletRaw = results[0].status === "fulfilled" ? results[0].value : null;
  const wallet = walletRaw?.wallet ?? walletRaw?.data?.wallet ?? walletRaw?.data ?? walletRaw ?? {};
  const virtualAccount = wallet?.virtualAccount || null;

  const vaNumber =
    virtualAccount?.bankAccountNumber ||
    virtualAccount?.accountNumber ||
    virtualAccount?.account_number ||
    "";
  const vaName =
    virtualAccount?.bankAccountName ||
    virtualAccount?.accountName ||
    virtualAccount?.account_name ||
    "";
  const vaBank = virtualAccount?.bankName || virtualAccount?.bank_name || "";
  const currency = wallet?.currency || virtualAccount?.currency || "NGN";

  return (
    <>
      {dataErrorMessages.length > 0 ? (
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <DataErrorNotice messages={dataErrorMessages} />
        </div>
      ) : null}
      <FundWalletForm
        currency={currency}
        balance={Number(wallet?.balance ?? 0)}
        vaNumber={vaNumber}
        vaName={vaName}
        vaBank={vaBank}
        backHref="/dashboard/user/wallet"
        settingsHref="/dashboard/user/wallet/settings"
      />
    </>
  );
}
