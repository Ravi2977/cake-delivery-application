import type { Metadata } from "next";
import { getSettings } from "@/server/queries";
import { Checkout } from "@/components/checkout/Checkout";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  return <Checkout settings={await getSettings()} />;
}
