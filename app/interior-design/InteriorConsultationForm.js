"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { handleContact } from "@/app/_lib/action";

const PROJECT_TYPES = [
  "Shortlet setup",
  "Home interior",
  "Office & commercial",
  "Developer package",
];

const START_TIMELINES = [
  "Immediately",
  "Within 1 month",
  "1–3 months",
  "Just exploring",
];

export default function InteriorConsultationForm({
  organizationId = "",
  organizationName = "",
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0]);
  const [location, setLocation] = useState("");
  const [timeline, setTimeline] = useState(START_TIMELINES[1]);
  const [spaceDetails, setSpaceDetails] = useState("");
  const [statusMessage, setStatusMessage] = useState(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event) => {
    event.preventDefault();
    setStatusMessage(null);

    const trimmedName = fullName.trim();
    if (!trimmedName || !phone.trim() || !email.trim()) {
      setStatusMessage({
        type: "error",
        text: "Please enter your full name, WhatsApp phone number, and email address.",
      });
      return;
    }

    const parts = trimmedName.split(/\s+/);
    const firstname = parts[0] || trimmedName;
    const lastname = parts.slice(1).join(" ") || "-";

    const formattedMessage = [
      `[Interior Design Consultation Request]`,
      `Project type: ${projectType}`,
      location.trim() ? `Property location: ${location.trim()}` : null,
      `Timeline: ${timeline}`,
      spaceDetails.trim() ? `Space details: ${spaceDetails.trim()}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    startTransition(async () => {
      try {
        const res = await handleContact({
          firstname,
          lastname,
          email: email.trim(),
          phone: phone.trim(),
          message: formattedMessage,
          ...(organizationId ? { organizationId } : {}),
          ...(organizationName ? { organizationName } : {}),
        });

        if (res?.success || res?.status === "success") {
          setStatusMessage({
            type: "success",
            text: "Request received! A designer will call you within 1 business day to arrange your site visit.",
          });
          setFullName("");
          setPhone("");
          setEmail("");
          setLocation("");
          setSpaceDetails("");
        } else {
          setStatusMessage({
            type: "error",
            text:
              res?.message ||
              "Could not submit right now. Please try again or reach us on WhatsApp.",
          });
        }
      } catch {
        setStatusMessage({
          type: "error",
          text: "Could not submit right now. Please try again or reach us on WhatsApp.",
        });
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Full name</span>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink placeholder:text-mute focus:border-[#B8925A] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Phone (WhatsApp)</span>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 0801 234 5678"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink placeholder:text-mute focus:border-[#B8925A] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink placeholder:text-mute focus:border-[#B8925A] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Project type</span>
          <select
            value={projectType}
            onChange={(e) => setProjectType(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink focus:border-[#B8925A] focus:outline-none"
          >
            {PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Property location</span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Lekki Phase 1, Ikoyi"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink placeholder:text-mute focus:border-[#B8925A] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>When do you want to start?</span>
          <select
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink focus:border-[#B8925A] focus:outline-none"
          >
            {START_TIMELINES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-4 block space-y-1.5 text-xs font-semibold text-ink">
        <span>Tell us about the space</span>
        <textarea
          rows={4}
          value={spaceDetails}
          onChange={(e) => setSpaceDetails(e.target.value)}
          placeholder="Size, number of rooms, what you want it to feel like..."
          className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm font-normal text-ink placeholder:text-mute focus:border-[#B8925A] focus:outline-none"
        />
      </label>

      {statusMessage && (
        <div
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            statusMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <div className="mt-5">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0F223A] px-6 py-3 text-xs font-bold text-white transition hover:bg-[#193354] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-[#0F223A]"
        >
          {isPending ? <SpinnerMini /> : "Book a free consultation"}
        </button>
      </div>
    </form>
  );
}
