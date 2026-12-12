'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import { Wave } from '@/components/Illustrations';
import Photo from '@/components/Photo';
import Sticker from '@/components/Sticker';

const SLIDES = [
  { photo: 'sharing', alt: 'People sharing a table full of food', tag: 'Food sharing platform',
    title: ['Share surplus', 'food. Feed', 'your community.'],
    text: 'SharePlate connects restaurants and bakeries with verified NGOs, so good food reaches people who need it before it expires.' },
  { photo: 'baker', alt: 'A baker with fresh bread', tag: 'For restaurants and bakeries',
    title: ['Fresh today.', 'Shared today.'],
    text: 'List the food you cannot sell in under a minute. The closest-to-expiry food is matched first, so nothing good goes in the bin.' },
  { photo: 'volunteers', alt: 'Volunteers sorting donated food', tag: 'For NGOs and shelters',
    title: ['Real food for', 'real families.'],
    text: 'Verified NGOs see what is available nearby, request what they need and collect it, tracked down to the last box.' },
  { photo: 'distribution', alt: 'Food being handed out to people', tag: 'Every box counts',
    title: ['From a kitchen', 'to a table.'],
    text: 'Every donation is tracked from listing to pickup, so donors can see the meals they helped put on a plate.' },
];

const INTERVAL = 6500;

// Split hero: words on cream (left), a cross-fading photo slideshow with a wavy edge (right).
// Auto-advances, pauses on hover/focus, arrows + dots, swipe on phones, calm for "reduce motion".
export default function HeroSlider({ loggedIn }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touch = useRef(null);

  useEffect(() => { setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  const go = useCallback((n) => setI((n + SLIDES.length) % SLIDES.length), []);
  useEffect(() => {
    if (paused || reduced) return undefined;
    const t = setTimeout(() => go(i + 1), INTERVAL);
    return () => clearTimeout(t);
  }, [i, paused, reduced, go]);

  const s = SLIDES[i];
  return (
    <section
      className="relative overflow-hidden bg-cream"
      aria-roledescription="carousel" aria-label="SharePlate highlights"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
        touch.current = null;
      }}
    >
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <clipPath id="hero-wave" clipPathUnits="objectBoundingBox"><path d="M0.2,0 C0.05,0.2 0.24,0.34 0.11,0.52 C0.02,0.66 0.1,0.86 0.04,1 L1,1 L1,0 Z" /></clipPath>
        </defs>
      </svg>

      <div className="mx-auto grid max-w-[90rem] md:grid-cols-[1fr_1.15fr] lg:h-[calc(100svh_-_6.5rem)] lg:min-h-[26rem]">
        {/* words */}
        <div key={i} className="relative z-10 flex min-w-0 flex-col justify-center px-5 pb-10 pt-6 sm:px-10 md:min-h-[36rem] md:pb-16 lg:min-h-0 lg:py-4 lg:pl-16">
          <p style={{ '--d': '60ms' }} className="anim-fade-up eyebrow">{s.tag}</p>
          <h1 style={{ '--d': '160ms' }} className="anim-fade-up mt-4 font-display text-5xl font-black leading-[0.98] sm:text-6xl lg:mt-[1.5svh] lg:text-[clamp(2.25rem,8.5svh,4.5rem)]">
            {s.title.map((line, n) => <span key={n} className="block">{line}</span>)}
          </h1>
          <Wave color="#9D81A9" className="anim-fade-up mt-5 h-3 w-32 lg:mt-[2svh]" />
          <p style={{ '--d': '320ms' }} className="anim-fade-up mt-6 max-w-md text-lg leading-relaxed text-olive/85 lg:mt-[2.5svh] lg:text-[clamp(0.95rem,2.4svh,1.125rem)]">{s.text}</p>
          <div style={{ '--d': '440ms' }} className="anim-fade-up mt-8 flex flex-wrap items-center gap-3 lg:mt-[3svh]">
            <Link href={loggedIn ? '/dashboard' : '/register'} className="btn-primary px-6 py-3.5">{loggedIn ? 'Open dashboard' : 'Donate food'}<Icon name="arrow" className="h-4 w-4" /></Link>
            {!loggedIn && <Link href="/register?role=NGO" className="link-line">I need food for my NGO</Link>}
          </div>

          <div className="mt-10 flex items-center gap-3 lg:mt-[4svh]">
            <button type="button" onClick={() => go(i - 1)} aria-label="Previous slide" className="flex h-10 w-10 items-center justify-center rounded-full border border-olive/30 text-lg text-olive transition hover:border-terracotta hover:text-terracotta">‹</button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next slide" className="flex h-10 w-10 items-center justify-center rounded-full border border-olive/30 text-lg text-olive transition hover:border-terracotta hover:text-terracotta">›</button>
            <div className="ml-2 flex items-center gap-2">
              {SLIDES.map((sl, n) => (
                <button key={sl.photo} type="button" onClick={() => go(n)} aria-label={`Go to slide ${n + 1}`} aria-current={n === i}
                  className="relative h-1.5 w-9 overflow-hidden rounded-full bg-olive/20">
                  {n < i && <span className="absolute inset-0 bg-olive/60" />}
                  {n === i && <span key={`${i}-${paused}`} className="absolute inset-y-0 left-0 bg-terracotta"
                    style={{ width: reduced || paused ? '100%' : undefined, animation: reduced || paused ? 'none' : `slide-progress ${INTERVAL}ms linear forwards` }} />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* slideshow */}
        <div className="relative min-h-0 min-w-0">
          <div className="hero-wave relative h-full min-h-[20rem] bg-terracotta md:min-h-[36rem] lg:min-h-0">
            {SLIDES.map((sl, n) => (
              <div key={sl.photo} aria-hidden={n !== i} className={`absolute inset-0 transition-opacity duration-[1200ms] ease-in-out ${n === i ? 'opacity-100' : 'opacity-0'}`}>
                <Photo name={sl.photo} alt={sl.alt} eager={n < 2} width={1600} focus={sl.focus || 'center 25%'} className="h-full w-full" />
              </div>
            ))}
          </div>
          <Sticker className="absolute bottom-4 right-4 h-28 w-28 sm:h-36 sm:w-36 md:bottom-8 md:right-10" />
        </div>
      </div>
    </section>
  );
}
