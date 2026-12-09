'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import AuthShell from '@/components/AuthShell';
import { Message } from '@/components/Guard';
import { Wave } from '@/components/Illustrations';
import PasswordInput from '@/components/PasswordInput';

const empty = {
  role: 'DONOR', name: '', email: '', password: '', phone: '', donor_type: 'RESTAURANT',
  org_name: '', registration_no: '', address: '', latitude: '', longitude: '',
  storage_capacity: '', required_quantity: '', category_prefs: '',
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  // /register?role=NGO opens the form on the NGO tab
  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get('role');
    if (role === 'NGO') setForm((f) => ({ ...f, role: 'NGO' }));
  }, []);

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Your browser cannot share your location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) })),
      () => setError('Could not read your location. Please type it in.'),
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const number = (v) => (v === '' ? null : Number(v));
    const body = { ...form, latitude: number(form.latitude), longitude: number(form.longitude),
                   storage_capacity: number(form.storage_capacity), required_quantity: number(form.required_quantity) };
    if (form.role === 'DONOR') {
      ['org_name', 'registration_no', 'address', 'category_prefs', 'latitude', 'longitude', 'storage_capacity', 'required_quantity']
        .forEach((k) => { body[k] = null; });
    }
    setBusy(true);
    try {
      await api('/api/auth/register', { method: 'POST', body });
      router.push('/login');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <p className="eyebrow">Join SharePlate</p>
      <h1 className="mt-2 font-display text-4xl font-black">Create your account</h1>
      <Wave className="mb-6 mt-3 w-24" />
      <form onSubmit={submit} className="card space-y-4">
        <Message type="error">{error}</Message>
        <div className="flex gap-2">
          {['DONOR', 'NGO'].map((role) => (
            <button type="button" key={role} onClick={() => setForm({ ...form, role })}
                    className={form.role === role ? 'btn-primary flex-1' : 'btn-secondary flex-1'}>
              {role === 'DONOR' ? 'I am a Donor' : 'I am an NGO'}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Your name</label><input className="input" value={form.name} onChange={set('name')} /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} /></div>
          <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={set('email')} /></div>
          <div><label className="label">Password (min 8 characters)</label><PasswordInput value={form.password} onChange={set('password')} autoComplete="new-password" /></div>
        </div>

        {form.role === 'DONOR' ? (
          <div>
            <label className="label">Donor type</label>
            <select className="input" value={form.donor_type} onChange={set('donor_type')}>
              <option>RESTAURANT</option><option>BAKERY</option><option>EVENT_ORGANIZER</option><option>INDIVIDUAL</option>
            </select>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl bg-lavender/30 p-4">
            <p className="text-sm text-olive/80">Organization details. An administrator must verify your NGO before you can request food.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Organization name</label><input className="input" value={form.org_name} onChange={set('org_name')} /></div>
              <div><label className="label">Registration number</label><input className="input" value={form.registration_no} onChange={set('registration_no')} /></div>
              <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
              <div><label className="label">Latitude</label><input className="input" value={form.latitude} onChange={set('latitude')} /></div>
              <div><label className="label">Longitude</label><input className="input" value={form.longitude} onChange={set('longitude')} /></div>
              <div><label className="label">Storage capacity (boxes)</label><input type="number" min="1" className="input" value={form.storage_capacity} onChange={set('storage_capacity')} /></div>
              <div><label className="label">Usual required quantity</label><input type="number" min="1" className="input" value={form.required_quantity} onChange={set('required_quantity')} /></div>
              <div className="sm:col-span-2"><label className="label">Food categories you accept (comma separated, optional)</label><input className="input" value={form.category_prefs} onChange={set('category_prefs')} placeholder="Bakery, Meals" /></div>
            </div>
            <button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button>
          </div>
        )}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Creating account...' : 'Register'}</button>
        <p className="text-center text-sm">Already registered? <Link href="/login" className="font-semibold text-terracotta underline">Log in</Link></p>
      </form>
    </AuthShell>
  );
}
