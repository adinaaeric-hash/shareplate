'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Icon from '@/components/Icons';
import CountUp from '@/components/CountUp';
import HeroSlider from '@/components/HeroSlider';
import { Wave } from '@/components/Illustrations';
import Photo from '@/components/Photo';
import Sticker from '@/components/Sticker';
import SiteHeader from '@/components/SiteHeader';
import Reveal from '@/components/Reveal';
import { api } from '@/lib/api';

const TRUST = [
  ['heart', 'Smart', 'matching'],
  ['clock', 'Expiry-first', 'listings'],
  ['shield', 'Verified', 'NGOs'],
  ['box', 'Every box', 'counted'],
];

const WHO = [
  { photo: 'baker', tint: 'bg-moss', tag: 'Restaurants and bakeries', title: 'Turn surplus into meals', text: 'List unsold food in a minute and see the impact you made.', href: '/register' },
  { photo: 'volunteers', tint: 'bg-mustard', tag: 'NGOs and charities', title: 'Find food before it expires', text: 'Ranked by distance, freshness and your storage space.', href: '/register?role=NGO' },
  { photo: 'foodShelf', tint: 'bg-coral', tag: 'The community', title: 'Trusted and tracked', text: 'Every NGO is verified and every donation is counted.', href: '#how' },
];

const STEPS = [
  ['List surplus food', 'Restaurants add what is left, how much, and when it expires.'],
  ['Match with an NGO', 'Distance, time left, quantity and storage decide who sees it first.'],
  ['Collect and count', 'The donor approves, the NGO collects, every meal is counted.'],
];

const FOOD = [
  ['bakery', 'Bread and bakery'], ['meal', 'Cooked meals'], ['produce', 'Fresh produce'], ['groceries', 'Packaged groceries'],
];

export default function Home() {
  const { user, ready } = useAuth();
  const [impact, setImpact] = useState(null);
  useEffect(() => { api('/api/impact').then(setImpact).catch(() => setImpact(null)); }, []);
  const show = (key) => (impact ? impact[key] : '-');
  const loggedIn = ready && user;

  return (
    <div className="overflow-x-clip bg-cream">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs><clipPath id="panel-wave" clipPathUnits="objectBoundingBox"><path d="M0,0 L0.9,0 C0.97,0.25 0.84,0.45 0.93,0.7 C0.97,0.84 0.92,0.94 0.95,1 L0,1 Z" /></clipPath></defs>
      </svg>

      <SiteHeader />
      <HeroSlider loggedIn={loggedIn} />

      {/* ---------- lavender trust strip ---------- */}
      <section className="bg-lavender">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-6 px-5 py-7 md:grid-cols-4">
          {TRUST.map(([icon, a, b], n) => (
            <Reveal key={a} delay={n * 80} className={`flex items-center justify-center gap-3 ${n % 2 === 1 ? 'border-l' : ''} ${n > 0 ? 'md:border-l' : ''} border-olive/25`}>
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-terracotta text-terracotta"><Icon name={icon} className="h-6 w-6" /></span>
              <p className="text-[11px] font-semibold uppercase leading-tight tracking-[0.16em]">{a}<br />{b}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- who we help: colour-block cards ---------- */}
      <section id="who" className="mx-auto grid max-w-7xl gap-8 px-5 py-14 lg:min-h-[calc(100svh_-_3.5rem)] lg:grid-cols-[0.8fr_3fr] lg:content-center lg:gap-10 lg:py-6">
        <Reveal className="self-center">
          <p className="eyebrow">Our community</p>
          <h2 className="mt-3 font-display text-4xl font-black leading-[1.02] sm:text-5xl">One plate,<br />three ways<br />to help.</h2>
          <Wave color="#9D81A9" className="mt-4 h-3 w-24" />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-olive/80">Restaurants give, NGOs collect and everyone can see the difference it makes.</p>
          <Link href="/register" className="link-line mt-5 inline-block">Join SharePlate</Link>
        </Reveal>
        <div className="grid gap-5 sm:grid-cols-3">
          {WHO.map(({ photo, tint, tag, title, text, href }, n) => (
            <Reveal as="article" key={tag} delay={n * 120} className="lift overflow-hidden rounded-3xl bg-paper">
              <div className={`${tint} p-3`}>
                <Photo name={photo} alt="" focus="center 30%" className="h-52 w-full rounded-2xl lg:h-[clamp(9rem,30svh,16rem)]" width={700} />
              </div>
              <div className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta">{tag}</p>
                  <h3 className="mt-1.5 font-display text-lg font-extrabold leading-snug">{title}</h3>
                  <p className="mt-1 text-sm text-olive/75">{text}</p>
                </div>
                <Link href={href} aria-label={title} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum text-cream transition hover:scale-110 hover:bg-terracotta"><Icon name="plus" className="h-4 w-4" /></Link>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- how it works / photo / impact (three joined panels) ---------- */}
      <section id="how" className="grid lg:min-h-[calc(100svh_-_3.5rem)] lg:grid-cols-[1.15fr_1fr]">
        <div className="panel-wave flex items-center bg-terracotta px-6 py-14 text-cream sm:px-10 lg:py-6 lg:pl-16 lg:pr-24">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/85">How it works</p>
            <h2 className="mt-3 font-display text-4xl font-black leading-[1.02] !text-cream sm:text-5xl lg:text-[clamp(2rem,6.5svh,3.25rem)]">Three simple<br />steps to a<br />full plate.</h2>
            <ol className="mt-6 space-y-4 lg:mt-[3svh] lg:space-y-[2svh]">
              {STEPS.map(([t, d], n) => (
                <li key={t} className="flex gap-3">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-cream font-display text-base font-black text-terracotta">{n + 1}</span>
                  <p className="text-sm leading-snug text-cream/90"><b className="block text-base text-cream">{t}</b>{d}</p>
                </li>
              ))}
            </ol>
            <Link href={loggedIn ? '/dashboard' : '/register'} className="mt-8 inline-block lg:mt-[3svh] border-b border-cream pb-0.5 text-xs font-bold uppercase tracking-widest text-cream hover:opacity-80">Start sharing</Link>
          </Reveal>
        </div>
        <Photo name="distribution" alt="Volunteers packing donated food" className="h-80 w-full lg:h-full" width={1000} />
      </section>

      {/* ---------- our impact (its own section so the menu link lands here) ---------- */}
      <section id="impact" className="bg-lavender">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-8 px-5 py-14 lg:min-h-[calc(100svh_-_3.5rem)] lg:flex-row lg:gap-16 lg:py-6">
          <Sticker className="h-40 w-40 shrink-0 lg:h-[clamp(10rem,44svh,22rem)] lg:w-[clamp(10rem,44svh,22rem)]" text="OUR IMPACT · LIVE NUMBERS · " fill="#F6E8DB" />
          <div className="text-center lg:text-left">
            <p className="eyebrow">Our impact</p>
            <h2 className="mt-3 font-display text-4xl font-black leading-[1.02] sm:text-5xl lg:text-[clamp(2.5rem,8svh,4.5rem)]">Every box is counted.</h2>
            <div className="mt-8 grid grid-cols-3 gap-6 lg:gap-12">
              {[['estimated_meals', 'Meals shared'], ['participating_ngos', 'NGOs helped'], ['successful_donations', 'Donations']].map(([k, l]) => (
                <div key={k}>
                  <p className="font-display text-4xl font-black leading-none sm:text-5xl lg:text-[clamp(3rem,13svh,6rem)]"><CountUp value={show(k)} /></p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-olive/75">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- what we share ---------- */}
      <section id="food" className="mx-auto flex max-w-7xl flex-col justify-center px-5 py-14 lg:min-h-[calc(100svh_-_3.5rem)] lg:py-6">
        <Reveal>
          <p className="eyebrow">What we share</p>
          <h2 className="mt-3 max-w-xl font-display text-4xl font-black leading-[1.02] sm:text-5xl">Real food, from real kitchens.</h2>
          <Wave color="#9D81A9" className="mt-4 h-3 w-24" />
        </Reveal>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4 lg:mt-[4svh]">
          {FOOD.map(([photo, label], n) => (
            <Reveal as="figure" key={photo} delay={n * 90}>
              <Photo name={photo} alt={label} className="h-52 w-full rounded-3xl transition duration-500 hover:scale-[1.03] md:h-64 lg:h-[clamp(10rem,40svh,18rem)]" width={800} />
              <figcaption className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em]">{label}</figcaption>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- footer with call to action ---------- */}
      <footer className="border-t border-olive/15 bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 md:grid-cols-[1.2fr_1fr_auto]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Join SharePlate</p>
            <p className="mt-2 max-w-sm text-sm text-olive/80">Join restaurants, bakeries and NGOs already turning surplus food into meals.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="btn-primary">Donate food</Link>
            <Link href="/register?role=NGO" className="btn-secondary">Register your NGO</Link>
          </div>
          <nav className="flex gap-6 text-[11px] font-semibold uppercase tracking-[0.16em]" aria-label="Footer">
            <a href="#how" className="hover:text-terracotta">How</a>
            <a href="#who" className="hover:text-terracotta">Who</a>
            <Link href="/login" className="hover:text-terracotta">Log in</Link>
          </nav>
        </div>
        <p className="border-t border-olive/10 px-5 py-4 text-center text-xs text-olive/60">
          SharePlate - Software Construction (SEL-311), Bahria University Islamabad. Built by Adina Eric Gill and Jaweriya. Photos from Unsplash.
        </p>
      </footer>
    </div>
  );
}
