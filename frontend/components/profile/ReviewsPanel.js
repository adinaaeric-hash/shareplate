'use client';

import { useEffect, useState } from 'react';
import { Empty, Panel, timeAgo } from '@/components/dashboard/ui';
import { Stars } from '@/components/Stars';
import { api } from '@/lib/api';

// "What others say about you": the average, the number of ratings and the latest comments.
export default function ReviewsPanel() {
  const [data, setData] = useState(null);
  useEffect(() => { api('/api/reviews/received').then(setData).catch(() => setData({ summary: { average: null, count: 0 }, reviews: [] })); }, []);
  if (!data) return null;
  const { summary, reviews } = data;
  return (
    <Panel title="Ratings and reviews" icon="heart">
      {summary.count === 0 ? <Empty>Ratings from the other side will appear here once pickups are completed.</Empty> : (
        <>
          <div className="mb-4 flex items-center gap-4">
            <div className="font-display text-5xl font-black leading-none text-olive">{summary.average}</div>
            <div>
              <Stars value={summary.average} className="h-5 w-5" />
              <p className="mt-1 text-sm text-olive/70">{summary.count} rating{summary.count === 1 ? '' : 's'}</p>
            </div>
          </div>
          <ul className="divide-y divide-olive/15">
            {reviews.slice(0, 5).map((r) => (
              <li key={r.review_id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-olive">{r.reviewer_name}</span>
                  <span className="flex items-center gap-2 text-xs text-olive/60"><Stars value={r.rating} className="h-3.5 w-3.5" />{timeAgo(r.created_at)}</span>
                </div>
                <p className="text-xs text-olive/60">for {r.food_name}</p>
                {r.comment && <p className="mt-1 text-olive/90">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
