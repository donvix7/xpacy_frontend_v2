"use client";

import { useState, useTransition } from "react";
import { Loader2, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import { fundWalletViaNombaWebhook } from "@/app/_lib/action";

const PRESET_AMOUNTS = [5000, 10000, 25000, 50000, 100000];

export default function FundWalletForm({
    currency = "NGN",
    walletId = "",
    vaNumber = "",
    vaName = "",
    vaBank = "",
    kycStatus = "UNVERIFIED",
    kycHref = "/dashboard/user/kyc",
    settingsHref = "/dashboard/user/wallet/settings",
}) {
    const [amount, setAmount] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("NOMBA");
    const [isPending, startTransition] = useTransition();

    const handleSelectPreset = (val) => {
        setAmount(String(val));
    };

    const numAmount = Number(amount);
    const isValid = Number.isFinite(numAmount) && numAmount >= 100;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!isValid || isPending) return;
        startTransition(async () => {
            try {
                toast.loading("Starting secure checkout…", { id: "nomba-checkout" });

                const res = await fundWalletViaNombaWebhook({
                    amount: numAmount,
                    currency,
                    walletId,
                    vaNumber,
                    vaName,
                    vaBank,
                    paymentMethod,
                });

                if (!res?.success) {
                    toast.error(
                        res?.message || "Could not start the payment checkout.",
                        { id: "nomba-checkout" }
                    );
                    return;
                }

                if (res?.checkoutUrl) {
                    window.location.href = res.checkoutUrl;
                    return;
                }

                toast.error("Payment provider did not return a checkout link.", { id: "nomba-checkout" });
            } catch (err) {
                toast.error(err?.message || "Failed to initialize payment", {
                    id: "nomba-checkout",
                });
            }
        });
    };

    return (
        <>
            <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block text-[11.5px] font-bold uppercase tracking-wider text-mute">
                    Payment provider
                    <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-soft px-3 py-2.5 text-sm font-medium text-ink">
                        <option value="NOMBA">Nomba</option>
                        <option value="PAYSTACK">Paystack</option>
                    </select>
                </label>
                <div>
                    <label className="text-[11.5px] font-bold uppercase tracking-wider text-mute">
                        Deposit Amount ({currency})
                    </label>
                    <div className="relative mt-1.5">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-[16px] font-bold text-mute">
                            ₦
                        </span>
                        <input
                            type="number"
                            min="100"
                            step="100"
                            placeholder="e.g. 10,000"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full rounded-xl border border-line bg-soft py-2.5 pl-8 pr-4 font-mono text-[16px] font-bold text-ink focus:border-primary focus:bg-card focus:outline-none focus:ring-1 focus:ring-primary"
                            required
                        />
                    </div>
                </div>

                {/* Quick preset chips */}
                <div>
                    <p className="text-[11px] font-medium text-mute">Quick Presets</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {PRESET_AMOUNTS.map((val) => (
                            <button
                                key={val}
                                type="button"
                                onClick={() => handleSelectPreset(val)}
                                className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11.5px] font-medium transition-colors ${
                                    amount === String(val)
                                        ? "border-primary bg-primary text-white"
                                        : "border-line bg-soft text-ink hover:bg-line/40"
                                }`}
                            >
                                ₦{val.toLocaleString()}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={!isValid || isPending}
                    className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[13.5px] font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {isPending ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Starting checkout…
                        </>
                    ) : (
                        <>
                            Continue to {paymentMethod === "PAYSTACK" ? "Paystack" : "Nomba"}
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
            </form>

        </>
    );
}
