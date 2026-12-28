"use client";
import { formatCurrency } from "../_lib/utils";
import { extractCancellationPolicy } from "../_lib/cancellation-policy";
import BookDayPicker from "./BookDayPicker";
import Modal from "./Modal";
import VideoTour from "./VideoTour";
import BookShortletButton from "./BookShortletButton";
import { FiPhone } from "react-icons/fi";
import LoginForm from "./LoginForm";
import { usePathname } from "next/navigation";

export default function PropertyDetailsSidebar({ property, isAuthenticated }) {
    const pathname = usePathname();
    const cancellationPolicy = extractCancellationPolicy({ property });
    return (
        <div className="flex flex-col gap-4 py-4 sm:gap-6 md:gap-8 md:py-[38px]">
            <div className="flex flex-col gap-4 rounded-lg px-4 py-5 shadow-lg sm:px-6 sm:py-7">
                <p className="break-words text-center text-xl font-bold tracking-wide text-secondary-500 sm:text-2xl">{formatCurrency(property?.property_price)} {property?.property_status === "Shortlet" && "/night"}</p>
                <Modal>
                    <Modal.Open name={isAuthenticated ? "booking" : "login"}>
                        <BookShortletButton id={property?.id} property_status={property?.property_status} isAuthenticated={isAuthenticated}>
                            {property?.property_status === "Shortlet" ? "Book This Shortlet" : property?.property_status === "Rent" ? "Book Inspection Date" : "Continue"}
                        </BookShortletButton>
                    </Modal.Open>
                    <Modal.Window property_id={property?.id} name="booking" className="max-w-4xl">
                        <BookDayPicker
                            property_id={property?.id}
                            organizationId={property?.organizationId || property?.organization?.id || property?.organization?._id}
                            property_status={property?.property_status}
                            price={property?.property_price}
                            currency={property?.currency || "NGN"}
                            availableFrom={
                                property?.availability?.availableFrom ||
                                property?.availability?.available_from ||
                                property?.availableFrom ||
                                property?.available_from ||
                                null
                            }
                            cancellationPolicy={cancellationPolicy}
                        />
                    </Modal.Window>
                    <Modal.Window name="login" className="max-w-[520px]">
                        <div className="max-h-[95vh] overflow-y-auto px-1 py-4 w-full md:w-[520px]">
                            <LoginForm role="user" customRedirectUrl={pathname} />
                        </div>
                    </Modal.Window>
                </Modal>

            </div>
            {property?.virtual_tour_url && <VideoTour property={property} />}
            <div className="flex flex-col items-center gap-4 rounded-lg p-4 shadow-lg sm:gap-6">
                <p className="text-center text-md">For Enquiries</p>
                <p className="font-mono flex items-center gap-1 text-base">
                    <span><FiPhone /></span>
                    <span>Call +234 906 855 7780</span>
                </p>
            </div>
        </div>
    );
}
