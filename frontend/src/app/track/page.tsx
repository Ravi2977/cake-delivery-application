import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { TrackForm } from "@/components/order/TrackForm";

export const metadata: Metadata = { title: "Track Your Order", description: "Check the status of your order with your order number and phone number." };

export default function TrackPage() {
  return (
    <>
      <PageHeader title="Track your order" subtitle="Enter the order number from your confirmation and the phone number you ordered with." crumbs={[{ label: "Track order" }]} />
      <div className="container-page py-8 md:py-12">
        <TrackForm />
      </div>
    </>
  );
}
