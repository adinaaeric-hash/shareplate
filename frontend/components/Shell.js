'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import Logo from '@/components/Logo';
import { api } from '@/lib/api';

// [path, label, icon]
const NAV = {
  DONOR: [
    ['/dashboard', 'Dashboard', 'dashboard'],
    ['/donor/listings/new', 'Add Food Donation', 'plus'],
    ['/donor/listings', 'My Listings', 'list'],
    ['/donor/requests', 'Donation Requests', 'clipboard'],
    ['/donor/pickups', 'Pickup Schedule', 'truck'],
    ['/donor/certificate', 'Impact Certificate', 'leaf'],
    ['/history', 'Donation History', 'clock'],
  ],
  NGO: [
    ['/dashboard', 'Dashboard', 'dashboard'],
    ['/ngo/recommendations', 'Recommended Food', 'heart'],
    ['/ngo/browse', 'Browse Food', 'search'],
    ['/ngo/map', 'Food Map', 'pin'],
    ['/ngo/requests', 'My Requests', 'clipboard'],
    ['/history', 'Distribution History', 'clock'],
  ],
  ADMIN: [
    ['/dashboard', 'Dashboard', 'dashboard'],
    ['/admin', 'Admin Panel', 'shield'],
    ['/history', 'History', 'clock'],
  ],
};
const ROLE_NAME = { DONOR: 'Restaurant Partner', NGO: 'NGO Partner', ADMIN: 'Administrator' };

export default function Shell({ children }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  // Poll for new notifications every 15 seconds (FR-48)
  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    async function load() {
      try {
        const data = await api('/api/notifications');
        if (active) setUnread(data.unread);
      } catch (error) {
        // ignore: the next poll will try again
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [user]);

  useEffect(() => setOpen(false), [pathname]);

  if (!user) return null;
  const dark = true; // brown sidebar for every role
  const items = [...(NAV[user.role] || []), ['/notifications', 'Notifications', 'bell']];
  const lower = [['/profile', 'My Profile', 'user']];
  const isActive = (href) => pathname === href || (href !== '/dashboard' && href !== '/donor/listings' && pathname.startsWith(`${href}/`));

  const link = (href, label, icon) => {
    const on = isActive(href);
    const tone = on
      ? 'bg-cream text-cocoa shadow-soft'
      : dark ? 'text-cream/80 hover:bg-paper/10' : 'text-olive/80 hover:bg-olive/10';
    return (
      <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition duration-200 hover:translate-x-0.5 ${tone}`}>
        <Icon name={icon} className="h-[18px] w-[18px]" />
        <span className="flex-1">{label}</span>
        {href === '/notifications' && unread > 0 && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? 'bg-terracotta text-cream' : 'bg-mustard text-olive'}`}>{unread}</span>
        )}
      </Link>
    );
  };

  const sidebar = (
    <div className={`flex h-full flex-col ${dark ? 'bg-cocoa text-cream' : 'border-r border-olive/10 bg-cream'}`}>
      <Link href="/dashboard" className="block px-5 pb-4 pt-6">
        <Logo light={dark} />
        <p className={`mt-1 text-[11px] ${dark ? 'text-cream/60' : 'text-olive/60'}`}>Share Food. Fight Hunger.</p>
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
        {items.map(([href, label, icon]) => link(href, label, icon))}
        <div className={`my-3 border-t ${dark ? 'border-cream/15' : 'border-olive/10'}`} />
        {lower.map(([href, label, icon]) => link(href, label, icon))}
        <button onClick={logout} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${dark ? 'text-cream/80 hover:bg-paper/10' : 'text-olive/80 hover:bg-olive/10'}`}>
          <Icon name="logout" className="h-[18px] w-[18px]" /> Logout
        </button>
      </nav>
      <p className={`px-5 py-4 text-xs italic ${dark ? 'text-cream/50' : 'text-olive/50'}`}>Fighting hunger. One meal at a time.</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-olive/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85%] shadow-soft">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0 flex-1 bg-peach/25">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-olive/10 bg-cream/70 px-4 py-3 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-olive hover:bg-olive/10 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <div className="lg:hidden"><Logo /></div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            <Link href="/notifications" className="relative rounded-full bg-paper/70 p-2.5 text-olive shadow-soft hover:bg-paper" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
              <span className={unread > 0 ? 'bell-ring' : 'inline-block'}><Icon name="bell" /></span>
              {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-terracotta px-1 text-[11px] font-bold text-cream">{unread}</span>}
            </Link>
            <Link href="/profile" className="flex items-center gap-2.5 rounded-full bg-paper/70 py-1 pl-1 pr-4 shadow-soft hover:bg-paper">
              <Avatar user={user} />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[10rem] truncate text-sm font-semibold">{user.name}</span>
                <span className="block text-xs text-olive/60">{ROLE_NAME[user.role]}</span>
              </span>
            </Link>
          </div>
        </header>
        <main key={pathname} className="anim-fade-in mx-auto max-w-7xl p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
