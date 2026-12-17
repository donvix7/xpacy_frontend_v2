"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import SpinnerMini from "./SpinnerMini";
import Modal from "./NetworkTriggerModal";
import { handleContact } from "../_lib/action";

const CONTACT_TOPICS = [
  "Booking a stay",
  "Renting or buying",
  "Facility management",
  "Interior design",
  "Xpacy For Business",
  "General enquiry",
];

const ContactForm = ({ user, organization, organizationId }) => {
  const [open, setOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: {
      email: user?.email || "",
      firstname: user?.firstname || "",
      lastname: user?.lastname || "",
      topic: CONTACT_TOPICS[0],
    },
  });

  const onSubmit = (data) => {
    setErrorMsg("");
    const formattedMessage = data.topic
      ? `[Topic: ${data.topic}]\n\n${data.message}`
      : data.message;

    startTransition(async () => {
      try {
        const res = await handleContact({
          firstname: data.firstname,
          lastname: data.lastname,
          email: data.email,
          phone: data.phone,
          message: formattedMessage,
          organizationId,
          organizationName: organization?.name,
        });
        if (res?.success) {
          setOpen(true);
          reset({
            email: user?.email || "",
            firstname: user?.firstname || "",
            lastname: user?.lastname || "",
            phone: "",
            topic: CONTACT_TOPICS[0],
            message: "",
          });
        } else {
          setErrorMsg(
            res?.message || "Could not send your message. Please try again."
          );
        }
      } catch {
        setErrorMsg("Could not send your message. Please try again.");
      }
    });
  };

  const inputClass = (hasError) =>
    `w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-mute focus:outline-none ${
      hasError ? "border-error focus:border-error" : "border-line focus:border-[#B8925A]"
    }`;

  return (
    <>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block space-y-1.5 text-xs font-semibold text-ink">
            <span>First name</span>
            <input
              {...register("firstname", {
                required: "Please enter your first name",
              })}
              type="text"
              id="firstname"
              placeholder="Your first name"
              className={inputClass(Boolean(errors.firstname))}
            />
            {errors.firstname && (
              <span className="block text-[11px] font-normal text-error">
                {errors.firstname.message}
              </span>
            )}
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-ink">
            <span>Last name</span>
            <input
              {...register("lastname", {
                required: "Please enter your last name",
              })}
              type="text"
              id="lastname"
              placeholder="Your last name"
              className={inputClass(Boolean(errors.lastname))}
            />
            {errors.lastname && (
              <span className="block text-[11px] font-normal text-error">
                {errors.lastname.message}
              </span>
            )}
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-ink">
            <span>Email address</span>
            <input
              {...register("email", {
                required: "Email is required",
                pattern: {
                  value: /\S+@\S+\.\S+/,
                  message: "Provide a valid email address",
                },
              })}
              type="email"
              id="email"
              placeholder="you@example.com"
              className={inputClass(Boolean(errors.email))}
            />
            {errors.email && (
              <span className="block text-[11px] font-normal text-error">
                {errors.email.message}
              </span>
            )}
          </label>
        </div>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>Phone number</span>
          <input
            {...register("phone", {
              required: "Phone number is required",
            })}
            type="tel"
            id="phone"
            placeholder="+234 800 000 0000"
            className={inputClass(Boolean(errors.phone))}
          />
          {errors.phone && (
            <span className="block text-[11px] font-normal text-error">
              {errors.phone.message}
            </span>
          )}
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>What is it about?</span>
          <select
            {...register("topic")}
            id="topic"
            className={inputClass(false)}
          >
            {CONTACT_TOPICS.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-ink">
          <span>How can we help?</span>
          <textarea
            id="message"
            rows={4}
            {...register("message", {
              required: "Please tell us how we can help",
            })}
            className={inputClass(Boolean(errors.message))}
            placeholder="Tell us what you need..."
          />
          {errors.message && (
            <span className="block text-[11px] font-normal text-error">
              {errors.message.message}
            </span>
          )}
        </label>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0F223A] px-6 py-3 text-xs font-bold text-white transition hover:bg-[#193354] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-[#0F223A]"
          >
            {pending ? <SpinnerMini /> : "Send a message"}
          </button>
        </div>
      </form>

      <Modal open={open} onOpen={setOpen}>
        <Modal.Window>
          <div className="w-[300px] space-y-2 rounded-xl bg-card p-6 text-ink lg:w-[360px]">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <p className="text-sm font-bold">Thank you for contacting us!</p>
            </div>
            <p className="text-xs leading-relaxed text-mute">
              We have received your message and will get back to you within 1 business day.
            </p>
          </div>
        </Modal.Window>
      </Modal>
    </>
  );
};

export default ContactForm;
