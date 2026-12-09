'use client';

import { useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import { useAuth } from '@/components/AuthProvider';
import AdminDashboard from '@/components/dashboard/AdminDashboard';
import DonorDashboard from '@/components/dashboard/DonorDashboard';
import NgoDashboard from '@/components/dashboard/NgoDashboard';
import { StatTile } from '@/components/dashboard/ui';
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
          <section>
            <h2 className="mb-3 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-terracotta">Across SharePlate</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile icon="check" value={data.impact.successful_donations} label="Successful donations" tone="sage" />
              <StatTile icon="box" value={data.impact.total_quantity_distributed} label="Boxes distributed" tone="peach" />
              <StatTile icon="heart" value={data.impact.participating_ngos} label="NGOs participating" tone="lavender" />
              <StatTile icon="utensils" value={data.impact.estimated_meals} label="Estimated meals" tone="pink" />
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default function DashboardPage() {
  return <Guard><Content /></Guard>;
}
