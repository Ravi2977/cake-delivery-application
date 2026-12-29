"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Star } from "lucide-react";
import { catalogService } from "@/services";
import { useAuthStore } from "@/store/auth.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { errorMessage, formatDate } from "@/lib/utils";
import type { Review } from "@/types";

function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span className="flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_v, i) => (
        <Star key={i} className={`${size} ${i < Math.round(value) ? "fill-accent text-accent" : "text-line"}`} />
      ))}
    </span>
  );
}

/** Approved reviews plus a form to add one (published after the shop approves it). */
export function Reviews({ slug, reviews, average, count }: { slug: string; reviews: Review[]; average: number; count: number }) {
  const hydrated = useHydrated();
  const user = useAuthStore((s) => s.user);
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [status, setStatus] = useState<{ type: "idle" | "loading" | "done" | "error"; message?: string }>({ type: "idle" });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus({ type: "loading" });
    try {
      const res = await catalogService.submitReview(slug, { name: String(form.get("name") || "") || undefined, rating, comment: String(form.get("comment") || "") || undefined });
      setStatus({ type: "done", message: res.message });
    } catch (err) {
      setStatus({ type: "error", message: errorMessage(err) });
    }
  };

  return (
    <section className="grid gap-8 lg:grid-cols-[1.3fr_1fr]" aria-labelledby="reviews-title">
      <div>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h2 id="reviews-title" className="text-2xl font-semibold md:text-3xl">Customer reviews</h2>
          {count > 0 && (
            <span className="flex items-center gap-2 text-muted">
              <Stars value={average} /> {average.toFixed(1)} ({count})
            </span>
          )}
        </div>
        {reviews.length === 0 ? (
          <p className="card p-6 text-muted">No reviews yet. Be the first to share what you thought!</p>
        ) : (
          <ul className="space-y-3">
            {reviews.map((review) => (
              <li key={review._id} className="card p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-secondary">{review.name}</span>
                  <span className="text-xs text-muted">{formatDate(review.createdAt)}</span>
                </div>
                <div className="mt-1"><Stars value={review.rating} /></div>
                {review.comment && <p className="mt-2 text-secondary/85">{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card h-fit p-6">
        <h3 className="text-xl font-semibold">Write a review</h3>
        {status.type === "done" ? (
          <p className="mt-3 rounded-xl bg-veg/10 p-4 font-medium text-veg" role="status">{status.message}</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div>
              <span className="label">Your rating</span>
              <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={rating === n} className="transition-transform hover:scale-125">
                    <Star className={`size-8 ${n <= (hover || rating) ? "fill-accent text-accent" : "text-line"}`} />
                  </button>
                ))}
              </div>
            </div>
            {!(hydrated && user) && (
              <div>
                <label className="label" htmlFor="review-name">Your name</label>
                <input id="review-name" name="name" className="input" required minLength={2} maxLength={60} />
              </div>
            )}
            <div>
              <label className="label" htmlFor="review-comment">Your review</label>
              <textarea id="review-comment" name="comment" className="input" rows={3} maxLength={600} placeholder="How was it?" />
            </div>
            {status.type === "error" && <p className="text-sm text-red-600" role="alert">{status.message}</p>}
            <button className="btn btn-primary btn-block" disabled={status.type === "loading"}>
              {status.type === "loading" && <LoaderCircle className="size-4 animate-spin" />} Submit review
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
