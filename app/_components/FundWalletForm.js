"use client";

import Link from "next/link";
import { ArrowUpRight, Landmark, ShieldCheck, Wallet } from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";
import CopyButton from "@/app/_components/CopyButton";

export default function FundWalletForm({
  currency = "NGN",
  balance = 0,
  vaNumber = "",
  vaName = "",
  vaBank = "",
  backHref = "/dashboard/property-owner/wallet",
  settingsHref = "/dashboard/property-owner/wallet/settings",
}) {
  const currencySymbol = currency === "NGN" ? "₦" : `${currency} `;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-canvas text-ink">
      <AdminHeader title="Fund Wallet" backHref={backHref} />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="text-center">
          <h1 className="font-sans text-2xl font-bold text-ink sm:text-3xl">
            Transfer funds to your wallet
          </h1>
          <p className="mt-2 font-mono text-sm text-mute">
            Use your dedicated virtual account details below. Your wallet is credited after the transfer is confirmed.
          </p>
        </header>

        <section className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-4 border-b border-line pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-mute">Current wallet balance</p>
                <p className="font-mono text-lg font-bold tabular-nums text-ink">
                  {currencySymbol}{Number(balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" aria-label="Secure account" />
          </div>

          {vaNumber ? (
            <>
              <div className="mb-6 flex items-center gap-2 text-sm font-semibold text-ink">
                <Landmark className="h-4 w-4 text-primary" aria-hidden="true" />
                Virtual account details
              </div>
              <dl className="grid gap-4 rounded-xl border border-line bg-soft/50 p-4 sm:grid-cols-2 sm:p-5">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">Bank</dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">{vaBank || "Nombank MFB"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">Account name</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-ink">{vaName || "XPACY Account"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">Account number</dt>
                  <dd className="mt-1 flex items-center justify-between gap-3">
                    <span className="break-all font-mono text-xl font-bold tracking-wide tabular-nums text-ink sm:text-2xl">
                      {vaNumber}
                    </span>
                    <CopyButton value={vaNumber} label="account number" />
                  </dd>
                </div>
              </dl>
              <div className="mt-5 rounded-xl bg-primary/5 p-4 text-sm leading-relaxed text-mute">
                Transfer from your banking app to this account. Funds will appear in your wallet after the bank transfer is confirmed through the payment provider.
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-soft/40 p-6 text-center">
              <p className="font-semibold text-ink">No virtual account is set up yet</p>
              <p className="mt-1 text-sm text-mute">Set up a virtual account to receive wallet transfers.</p>
              <Link
                href={settingsHref}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90"
              >
                Set up virtual account
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
