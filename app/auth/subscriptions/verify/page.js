import SubscriptionVerification from "./SubscriptionVerification";

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const id = typeof params?.paymentId === "string" ? params.paymentId : "";
  return <SubscriptionVerification paymentId={id} />;
}
