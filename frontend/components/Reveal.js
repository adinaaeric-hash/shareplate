'use client';

import { useEffect, useRef, useState } from 'react';

// Fades and slides its content in the first time it scrolls into view.
export default function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setShown(true); return undefined; }
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); watcher.disconnect(); }
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  return <Tag ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ '--d': `${delay}ms` }}>{children}</Tag>;
}
