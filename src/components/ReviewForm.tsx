"use client";

import { useActionState, useState } from "react";
import { submitReview, type ReviewState } from "@/app/actions/reviews";

export function ReviewForm({ bookId, existing }: { bookId: string; existing?: { rating: number; body: string } }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, undefined);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState(existing?.body ?? "");

  return (
    <form action={action} className="panel p-6">
      <p className="font-display text-2xl">{existing ? "Edit your review" : "Write a review"}</p>
      <input type="hidden" name="bookId" value={bookId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="mt-4 flex items-center gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className="p-0.5 transition-transform hover:scale-110"
          >
            <svg width="26" height="26" viewBox="0 0 24 24">
              <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={(hover || rating) >= n ? "#c9a45c" : "transparent"} stroke="#c9a45c" strokeWidth="1" />
            </svg>
          </button>
        ))}
        <span className="ml-3 text-sm text-muted">{["", "Not for me", "It was fine", "Good", "Loved it", "A treasure"][hover || rating]}</span>
      </div>
      <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={1500} placeholder="What stayed with you? (No spoilers, please.)" className="field mt-4 resize-none" />
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-muted">{body.length}/1500</span>
        <button className="btn btn-gold" disabled={pending}>{pending ? "Saving & summarising…" : existing ? "Update review" : "Post review"}</button>
      </div>
      {state?.error && <p className="mt-3 text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="mt-3 text-sm text-success">Thank you — your review is live.</p>}
    </form>
  );
}
