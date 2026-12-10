'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import Shell from '@/components/Shell';

// Wraps a page: sends visitors to /login and blocks the wrong role.
export default function Guard({ roles, children }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);

  if (!ready || !user) return <p className="p-8 text-center text-olive/60">Loading...</p>;

  if (roles && !roles.includes(user.role)) {
    return (
      <Shell>
        <Message type="error">You do not have access to this page.</Message>
      </Shell>
    );
  }
  return (
    <Shell>{children}</Shell>
  );
}

export function Message({ type = 'error', children }) {
  if (!children) return null;
  const styles = {
    error: 'bg-coral/15 border-coral/40 text-terracotta/90',
    success: 'bg-moss/10 border-moss/30 text-moss',
    info: 'bg-lavender/40 border-plum/30 text-olive',
  };
  return <div className={`rounded-lg border px-4 py-3 text-sm ${styles[type]}`}>{children}</div>;
}
