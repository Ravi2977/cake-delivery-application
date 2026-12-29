import type { Metadata } from "next";
import Link from "next/link";
import { WandSparkles } from "lucide-react";
import { getBuilderData } from "@/server/queries";
import { CakeBuilder } from "@/components/cake/CakeBuilder";

export const metadata: Metadata = {
  title: "Build Your Own Cake",
  description: "Design your dream cake online - choose the shape, size, flavour, filling, frosting, colour and toppings, and see the price instantly.",
};

export default async function BuildYourCakePage() {
  const data = await getBuilderData();

  if (!data.config.enabled) {
    return (
      <div className="container-page grid min-h-[50vh] place-items-center py-16 text-center">
        <div>
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-primary/10 text-primary"><WandSparkles className="size-9" /></span>
          <h1 className="mt-5 text-3xl font-semibold">Custom cakes are paused</h1>
          <p className="mt-2 text-muted">We are not taking custom cake orders right now. Please check back soon.</p>
          <Link href="/products?category=cakes" className="btn btn-primary mt-6">Browse our cakes</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="border-b border-line bg-linear-to-br from-primary/10 via-cream to-accent/12">
        <div className="container-page py-6 text-center md:py-9">
          <span className="eyebrow"><WandSparkles className="size-4" /> Cake studio</span>
          <h1 className="mt-1 text-3xl font-semibold md:text-5xl">Build your own cake</h1>
          <p className="mx-auto mt-2 max-w-xl text-muted md:text-lg">Pick each layer and watch your cake come together. The price updates as you go.</p>
        </div>
      </div>
      <CakeBuilder data={data} />
    </>
  );
}
