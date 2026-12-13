'use client';

import { useRef } from 'react';

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5z';
export const STAR_WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

function Star({ filled, className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={STAR} strokeLinejoin="round" strokeWidth="1.6" className={filled ? 'fill-mustard stroke-mustard' : 'fill-transparent stroke-olive/35'} />
    </svg>
  );
}

// Read-only row of five stars (the value is rounded to the nearest whole star)
export function Stars({ value, className = 'h-4 w-4' }) {
  const whole = Math.round(value || 0);
  return (
    <span className="inline-flex" role="img" aria-label={`${value || 0} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} filled={n <= whole} className={className} />)}
    </span>
  );
}

// "★ 4.5 (12)" next to a name, or a quiet "No ratings yet"
export function RatingBadge({ rating, className = '' }) {
  if (!rating || !rating.count) return <span className={`text-xs text-olive/50 ${className}`}>No ratings yet</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold text-olive ${className}`} title={`${rating.average} out of 5 from ${rating.count} rating${rating.count === 1 ? '' : 's'}`}>
      <Star filled className="h-3.5 w-3.5" />{rating.average}<span className="font-normal text-olive/60">({rating.count})</span>
    </span>
  );
}

// Five buttons to pick 1 to 5 stars. Works with the mouse, touch and the arrow keys.
export function StarInput({ value, onChange, id, invalid }) {
  const refs = useRef([]);
  function key(event, n) {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = Math.min(5, Math.max(1, n + step));
    onChange(next);
    refs.current[next - 1]?.focus();
  }
  return (
    <div>
      <div id={id} role="radiogroup" aria-label="Star rating" aria-invalid={invalid ? 'true' : undefined} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n === 1 ? '' : 's'}, ${STAR_WORDS[n - 1]}`}
                  ref={(el) => { refs.current[n - 1] = el; }} tabIndex={value === n || (!value && n === 1) ? 0 : -1}
                  onClick={() => onChange(n)} onKeyDown={(e) => key(e, n)}
                  className="rounded-lg p-1 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60">
            <Star filled={n <= (value || 0)} className="h-9 w-9" />
          </button>
        ))}
      </div>
      <p className="mt-1 h-5 text-sm font-semibold text-olive" aria-live="polite">{value ? `${value} / 5 · ${STAR_WORDS[value - 1]}` : ''}</p>
    </div>
  );
}
