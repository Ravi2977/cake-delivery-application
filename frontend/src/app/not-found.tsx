import Link from "next/link";
import { CakePreview } from "@/components/cake/CakePreview";

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[65vh] place-items-center py-16 text-center">
      <div>
        <CakePreview compact className="mx-auto w-56 animate-float-slow" look={{ shape: "round", tiers: 1, outside: "#f8bbd0", sponge: "#5a3323", filling: "#fff8f1", toppings: ["cherries", "sprinkles"], message: "404" }} />
        <h1 className="mt-4 text-4xl font-semibold md:text-5xl">This page got eaten</h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-muted">We could not find what you were looking for. Let us get you back to something delicious.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">Back to home</Link>
          <Link href="/products" className="btn btn-outline">Browse the shop</Link>
        </div>
      </div>
    </div>
  );
}
