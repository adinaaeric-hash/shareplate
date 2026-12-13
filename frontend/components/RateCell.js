'use client';

import { Stars } from '@/components/Stars';

// In a pickup table: "Rate" when the food was collected and I have not rated yet, my stars afterwards.
export default function RateCell({ pickup, onRate }) {
  if (pickup.my_review) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2" title={pickup.my_review.comment || undefined}>
        <Stars value={pickup.my_review.rating} />
        {pickup.my_review.reported && <span className="rounded-full bg-coral/20 px-2 py-0.5 text-xs font-semibold text-terracotta/90">Reported</span>}
      </span>
    );
  }
  if (pickup.can_review) return <button className="btn-primary" onClick={() => onRate(pickup)}>Rate {pickup.other_name}</button>;
  return <span className="text-olive/40">-</span>;
}
