'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Icon from '@/components/Icons';
import Logo from '@/components/Logo';

const LINKS = [['#how', 'How it works'], ['#who', 'Who we help'], ['#food', 'What we share'], ['#impact', 'Our impact']];
const nav = 'whitespace-nowrap text-xs font-semibold uppercase tracking-[0.14em] text-cream hover:text-mustard';

// Centred stacked wordmark with the links on the left and the account links on the right.
export default function SiteHeader() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 60);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className="sticky top-0 z-50 bg-cocoa shadow-soft">
      <div className={`mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 transition-all duration-300 ${scrolled ? 'py-2.5' : 'py-3'}`}>
        <nav className="hidden items-center gap-5 lg:flex xl:gap-8" aria-label="Main">
          {LINKS.map(([href, label]) => <a key={href} href={href} className={nav}>{label}</a>)}
        </nav>
        <button className="justify-self-start rounded-lg p-2 text-cream lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          <Icon name={open ? 'x' : 'menu'} />
        </button>
        <Link href="/" aria-label="SharePlate home"><Logo stacked={!scrolled} small light /></Link>
        <div className="flex items-center justify-end gap-5">
          {ready && user ? (
            <Link href="/dashboard" className="btn bg-cream text-olive hover:bg-paper">Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className={`hidden sm:inline ${nav}`}>Log in</Link>
              <Link href="/register" className={`${nav} inline-flex items-center gap-2`}>Join now <span className="h-2.5 w-2.5 rounded-full bg-mustard" /></Link>
            </>
          )}
        </div>
      </div>
      {open && (
        <nav className="border-t border-cream/20 bg-cocoa px-5 py-3 lg:hidden" aria-label="Mobile">
          {LINKS.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)} className={`block py-2 ${nav}`}>{label}</a>)}
          {!(ready && user) && <Link href="/login" className={`block py-2 ${nav} !text-mustard`}>Log in</Link>}
        </nav>
      )}
    </header>
  );
}
