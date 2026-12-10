'use client';

import Guard from '@/components/Guard';
import ProfileView from '@/components/profile/ProfileView';

export default function ProfilePage() {
  return <Guard><ProfileView /></Guard>;
}
