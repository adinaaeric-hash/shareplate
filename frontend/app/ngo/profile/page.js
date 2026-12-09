'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// The organization profile now lives on the shared profile page.
export default function NgoProfileRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/profile'); }, [router]);
  return <p className="p-8 text-center text-olive/60">Loading...</p>;
}
