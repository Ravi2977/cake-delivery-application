import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettings } from "@/server/queries";
import { OrderView } from "@/components/order/OrderView";

export const metadata: Metadata = { title: "Your Order", robots: { index: false } };

type Props = PageProps<"/order/[orderNo]">;

async function OrderContent({ params }: Pick<Props, "params">) {
  const [{ orderNo }, settings] = await Promise.all([params, getSettings()]);
  return <OrderView orderNo={orderNo.toUpperCase()} shop={{ name: settings.general.siteName, color: settings.theme.primary, phone: settings.general.phone, onlinePayment: settings.payment.razorpayEnabled }} />;
}

export default function OrderPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="container-page space-y-4 py-10"><div className="skeleton h-40" /><div className="skeleton h-72" /></div>}>
      <OrderContent params={params} />
    </Suspense>
  );
}
