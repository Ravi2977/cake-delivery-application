"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** Shown when a page fails to load, e.g. the backend is unreachable. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div>
        <p className="font-display text-6xl">&#129473;</p>
        <h1 className="mt-4 text-3xl font-semibold md:text-4xl">Something went wrong</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">We could not load this page. Please try again in a moment.</p>
        <button onClick={reset} className="btn btn-primary mt-6"><RotateCcw className="size-4" /> Try again</button>
      </div>
    </div>
  );
}
