'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { api } from '@/lib/api';

const LINKS = {
  DONOR: [
    ['/dashboard', 'Dashboard'],
    ['/donor/listings', 'My Listings'],
    ['/donor/listings/new', 'New Listing'],
    ['/donor/requests', 'Requests'],
    ['/donor/pickups', 'Pickups'],
  ],
  NGO: [
    ['/dashboard', 'Dashboard'],
    ['/ngo/recommendations', 'Recommendations'],
    ['/ngo/browse', 'Browse'],
    ['/ngo/requests', 'My Requests'],
    ['/ngo/profile', 'Profile'],
  ],
  ADMIN: [
    ['/dashboard', 'Dashboard'],
    ['/admin', 'Admin Panel'],
  ],
};

export default function Navbar() {
  const { user, logout } = useAuth();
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
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  if (!user) return null;
  const links = [...(LINKS[user.role] || []), ['/history', 'History']];

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between p-3 sm:px-6">
        <Link href="/dashboard" className="text-lg font-bold text-brand-700">SharePlate</Link>
        <button className="sm:hidden btn-secondary" onClick={() => setOpen(!open)}>Menu</button>
        <nav className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-14 z-10 flex-col gap-1 border-b bg-white p-3 sm:static sm:flex sm:flex-row sm:items-center sm:border-0 sm:p-0`}>
          {links.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}
                  className="rounded px-2 py-1 text-sm text-gray-700 hover:bg-brand-50 hover:text-brand-700">
              {label}
            </Link>
          ))}
          <Link href="/notifications" onClick={() => setOpen(false)}
                className="relative rounded px-2 py-1 text-sm text-gray-700 hover:bg-brand-50">
            Notifications
            {unread > 0 && (
              <span className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs text-white">{unread}</span>
            )}
          </Link>
          <span className="px-2 text-xs text-gray-500">{user.name} ({user.role})</span>
          <button onClick={logout} className="btn-secondary">Logout</button>
        </nav>
      </div>
    </header>
  );
}
