"use client";

import Image from "next/image";
import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Mail, Phone } from "lucide-react";
import { uploadDisplayPhoto } from "../_lib/action";
import SpinnerMini from "./SpinnerMini";
import { compressImages } from "../_lib/image-compression";

export default function ProfilePhoto({
  profile,
  uploadAction,
  organizationId,
  organizationRole,
  organizationName,
}) {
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
    <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex h-[100px] w-[100px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-gray-200">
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

        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-lg font-semibold text-ink">
            {fullName || "Profile photo"}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{email || "No email on file"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{phone || "No phone number"}</span>
            </span>
          </div>
          <p className="font-mono text-[11.5px] text-mute">
            PNG, JPEG under 15MB
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-start gap-3.5 lg:items-end">
        {organizationId && (
          <div className="text-left lg:text-right">
            {organizationName && (
              <p className="text-xs text-gray-500">{organizationName}</p>
            )}
            <span className="inline-flex rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold capitalize text-primary">
              {organizationRole?.replace(/[_-]/g, " ") || "Role unavailable"}
            </span>
          </div>
        )}
        <label
          className="flex cursor-pointer items-center justify-center rounded-lg bg-primary px-3.5 py-3 font-mono font-bold text-white"
          htmlFor="profile"
        >
          <input
            ref={fileInputRef}
            disabled={isPending}
            type="file"
            id="profile"
            className="hidden"
            onChange={handleChange}
            accept="image/png, image/jpeg, image/webp"
          />
          <span>
            {rawPicture ? "Replace Picture" : "Upload Picture"}
          </span>
        </label>
      </div>
    </div>
  );
}
