"use client";

import Image from "next/image";
import { useId, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Building2, Camera, Mail, Phone } from "lucide-react";
import { uploadDisplayPhoto } from "../_lib/action";
import SpinnerMini from "./SpinnerMini";
import { compressImages } from "../_lib/image-compression";

export default function ProfilePhoto({
  profile,
  uploadAction,
  organizationId,
  organizationRole,
  organizationName,
  readOnly = false,
}) {
  const inputId = useId();
  const fileInputRef = useRef(null);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const info =
    profile?.data?.user || profile?.data || profile?.user || profile || {};

  const fullName =
    [
      info?.firstName || info?.first_name || info?.firstname,
      info?.lastName || info?.last_name || info?.lastname,
    ]
      .filter(Boolean)
      .join(" ") ||
    info?.fullName ||
    info?.full_name ||
    info?.name ||
    info?.username ||
    "";

  const email = info?.email || "";
  const phone =
    info?.phone || info?.phoneNumber || info?.phone_number || info?.mobile || "";

  const rawPicture =
    info?.display_picture ||
    info?.avatar ||
    info?.photo ||
    info?.profile_photo ||
    info?.image ||
    "";
  const avatarSrc = rawPicture
    ? String(rawPicture).startsWith("http")
      ? rawPicture
      : `https://app.xpacy.com/src/upload/display_img/${rawPicture}`
    : "/avatar.png";

  const handleChange = async (e) => {
    const image = e.target.files?.[0];
    if (!image) return;

    startTransition(async () => {
      try {
        const compressedImage = await compressImages(image);

        const formData = new FormData();
        formData.append("display_picture", compressedImage);

        const action = uploadAction || uploadDisplayPhoto;

        await toast.promise(action(formData), {
          loading: "Uploading...",
          success: (data) => data?.message ?? "Photo updated successfully",
          error: "Error uploading photo, please try again",
        });

        // Refresh server components so the new image appears
        router.refresh();
      } catch (error) {
        console.error("Compression/Upload error:", error);
        toast.error("An error occurred during upload.");
      } finally {
        // Allow selecting the same file again
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    });
  };

  return (
    <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-center sm:gap-8">
      <div className="min-w-0  flex-1 space-y-4 ">
        <div className="space-y-2 items-center  justify-center">
           <h2 className="truncate flex items-center justify-center sm:items-start sm:justify-start tracking-tight text-ink text-5xl sm:leading-tight">
            {fullName || "Profile Information"}
          </h2>
          {organizationId && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center justify-center rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold capitalize text-primary ring-1 ring-inset ring-primary/15">
                {organizationRole?.replace(/[_-]/g, " ") || "Role unavailable"}
              </span>
              {organizationName && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mute">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
                  <span>{organizationName}</span>
                </span>
              )}
            </div>
          )}

         
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mute">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate text-ink/80">{email || "No email on file"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[13px] text-ink/80">
            <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{phone || "No phone number"}</span>
          </span>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-center gap-3">
        <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-line bg-soft shadow-md ring-4 ring-primary/10 sm:h-36 sm:w-36">
          {isPending ? (
            <SpinnerMini />
          ) : (
            <Image
              src={avatarSrc}
              alt={fullName ? `${fullName} avatar` : "avatar"}
              fill
              className="rounded-full object-cover"
              unoptimized
            />
          )}
        </div>
        {!readOnly && (
          <div className="flex flex-col items-center gap-1.5">
            <label
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
              htmlFor={inputId}
            >
              <input
                ref={fileInputRef}
                disabled={isPending}
                type="file"
                id={inputId}
                className="hidden"
                onChange={handleChange}
                accept="image/png, image/jpeg, image/webp"
              />
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {rawPicture ? "Replace Picture" : "Upload Picture"}
              </span>
            </label>
            <span className="text-center font-mono text-[11px] text-mute">
              PNG, JPEG or WEBP · Max 15MB
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
