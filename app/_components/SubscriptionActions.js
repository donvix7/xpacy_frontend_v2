"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, RefreshCw, Sparkles, X } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "./Modal";
import SpinnerMini from "./SpinnerMini";
import { manageSubscription, purchaseSubscriptionViaNombaWebhook } from "@/app/_lib/action";

const ACTION_META = {
    renew: { label: "Renew", title: "Renew subscription", Icon: RefreshCw },
    switch: { label: "Switch plan", title: "Switch subscription plan", Icon: ArrowRightLeft },
    subscribe: { label: "Subscribe", title: "Subscribe to plan", Icon: Sparkles },
};

function formatPrice(amount, currency) {
    try {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: String(currency || "NGN").toUpperCase(),
            maximumFractionDigits: 0,
        }).format(Number(amount) || 0);
    } catch {
        return `${currency || "NGN"} ${Number(amount || 0).toLocaleString()}`;
    }
}

export default function SubscriptionActions({
    action = "subscribe",
    planId,
    planName = "",
    amount = 0,
    currency = "NGN",
    subscriptionId = "",
    organizationId = "",
    billingInterval = "MONTHLY",
    paymentMethod = "NOMBA",
    children,
}) {
    const meta = ACTION_META[action] || ACTION_META.subscribe;
    const Icon = meta.Icon;
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [gateway, setGateway] = useState(paymentMethod === "GATEWAY" ? "NOMBA" : paymentMethod);
    const [isPending, startTransition] = useTransition();
    const isPaid = Number(amount) > 0;

    const handleSubmit = () => {
        if (!planId) return toast.error("Select a subscription plan first.");
        startTransition(async () => {
            try {
                if (isPaid) {
                    const checkout = await purchaseSubscriptionViaNombaWebhook({
                        planId,
                        planName,
                        amount: Number(amount),
                        currency,
                        billingCycle: billingInterval,
                        organizationId,
                        subscriptionId,
                        paymentMethod: gateway,
                        action,
                    });
                    if (!checkout?.success) {
                        throw new Error(checkout?.message || "Could not start payment checkout.");
                    }
                    if (checkout?.checkoutUrl) {
                        window.location.assign(checkout.checkoutUrl);
                        return;
                    }
                    toast.success(checkout?.message || "Subscription updated.");
                    setIsOpen(false);
                    router.refresh();
                    return;
                }

                const result = await manageSubscription({
                    planId,
                    billingInterval,
                    paymentMethod: "GATEWAY",
                    organizationId,
                    action,
                    organizationSetup: false,
                });
                if (!result?.success) throw new Error(result?.message || "Could not update the subscription.");
                toast.success(result.message || "Subscription updated.");
                setIsOpen(false);
                router.refresh();
            } catch (error) {
                toast.error(error?.message || "Could not continue with this subscription.");
            }
        });
    };

    return (
        <>
            <span onClick={() => setIsOpen(true)}>{children}</span>
            <Modal.Window
                open={isOpen}
                onClose={() => !isPending && setIsOpen(false)}
                closeOnOverlayClick={!isPending}
                closeOnEscape={!isPending}
                hideCloseButton
                className="max-w-md"
                ariaLabelledBy="subscription-action-title"
            >
                <div className="bg-card text-ink">
                    <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
                        <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                                <h2 id="subscription-action-title" className="font-sans text-lg font-bold">{meta.title}</h2>
                                <p className="text-xs text-mute">{planName || planId}</p>
                            </div>
                        </div>
                        <button type="button" aria-label="Close" disabled={isPending} onClick={() => setIsOpen(false)} className="rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink">
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                    <div className="space-y-4 px-6 py-5">
                        <div className="flex items-center justify-between rounded-xl border border-line bg-soft/60 px-4 py-3 text-sm">
                            <span className="text-mute">{billingInterval} billing</span>
                            <strong className="font-mono text-primary">{isPaid ? formatPrice(amount, currency) : "Free"}</strong>
                        </div>
                        {isPaid && (
                            <label className="block space-y-1.5 text-xs font-semibold text-mute">
                                Payment provider
                                <select value={gateway} onChange={(event) => setGateway(event.target.value)} className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink">
                                    <option value="NOMBA">Nomba</option>
                                    <option value="PAYSTACK">Paystack</option>
                                </select>
                            </label>
                        )}
                        <p className="text-sm leading-relaxed text-mute">
                            {isPaid
                                ? "You will continue to the selected provider to complete payment. Your plan updates after payment confirmation."
                                : "This plan has no charge. Confirm to update your subscription."}
                        </p>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
                        <button type="button" disabled={isPending} onClick={() => setIsOpen(false)} className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium hover:bg-soft">Cancel</button>
                        <button type="button" disabled={isPending} onClick={handleSubmit} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
                            {isPending ? <SpinnerMini /> : <>{meta.label}<ArrowRightLeft className="h-4 w-4" aria-hidden="true" /></>}
                        </button>
                    </div>
                </div>
            </Modal.Window>
        </>
    );
}
