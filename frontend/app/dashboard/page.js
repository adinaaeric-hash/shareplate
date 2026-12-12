'use client';

import { useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import { useAuth } from '@/components/AuthProvider';
import AdminDashboard from '@/components/dashboard/AdminDashboard';
import DonorDashboard from '@/components/dashboard/DonorDashboard';
import NgoDashboard from '@/components/dashboard/NgoDashboard';
import { api } from '@/lib/api';

const GREETING = {
  DONOR: 'Thank you for sharing your surplus food.',
  NGO: 'Together we can end hunger and reduce food waste.',
  ADMIN: 'Here is how the platform is doing.',
};

function Content() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  const role = data?.role_data;
  const name = role?.org_name || user.name;
  return (
    <>
      <div className="mb-5">
        <h1 className="text-3xl font-black sm:text-4xl">Welcome back, {name}!</h1>
        <p className="mt-1 text-olive/70">{GREETING[user.role]}</p>
      </div>
      <Message>{error}</Message>
      {!data && !error && <p className="text-olive/60">Loading your dashboard...</p>}
      {role && (
        <div className="space-y-6">
          {role.role === 'NGO' && <NgoDashboard user={user} role={role} />}
          {role.role === 'DONOR' && <DonorDashboard user={user} role={role} />}
          {role.role === 'ADMIN' && <AdminDashboard role={role} />}
        </div>
      )}
    </>
  );
}

export default function DashboardPage() {
  return <Guard><Content /></Guard>;
}
