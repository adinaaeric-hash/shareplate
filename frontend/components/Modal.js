'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '@/components/Icons';

// A roomy pop-up window: dark backdrop, scrolls inside on small screens, closes with Esc, the X or a click outside.
export default function Modal({ title, onClose, children, size = 'max-w-2xl', compact = false }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  // drawn straight into <body> so no page header or animated container can sit on top of it
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="anim-fade-in absolute inset-0 bg-olive/55" onClick={onClose} />
      <div className={`anim-pop-in relative flex max-h-[96svh] w-full flex-col overflow-hidden rounded-t-3xl bg-cream shadow-soft sm:rounded-3xl ${size}`}>
        <div className={`flex items-center justify-between gap-4 border-b border-olive/10 ${compact ? 'px-5 py-3' : 'px-6 py-5 sm:px-8'}`}>
          <h2 className={`font-display font-black ${compact ? 'text-xl' : 'text-2xl'}`}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-olive transition hover:bg-olive/10"><Icon name="x" /></button>
        </div>
        <div className={`overflow-y-auto ${compact ? 'px-5 py-4' : 'px-6 py-7 sm:px-8'}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
