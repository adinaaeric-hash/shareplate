'use client';

import { useEffect, useRef, useState } from 'react';

// Counts up to a number (12, "67%") when it appears. Anything else, such as "-", is shown as it is.
export default function CountUp({ value, duration = 1100 }) {
  const match = /^(\d+)(%?)$/.exec(String(value));
  const target = match ? Number(match[1]) : null;
  const suffix = match ? match[2] : '';
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (target === null) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || target === from.current) { setShown(target); from.current = target; return undefined; }
    const start = performance.now();
    const begin = from.current;
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;                    // slows down towards the end
      const current = Math.round(begin + (target - begin) * eased);
      setShown(current);
      from.current = current;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return <>{target === null ? value : `${shown}${suffix}`}</>;
}
