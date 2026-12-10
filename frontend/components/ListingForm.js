'use client';

import { useState } from 'react';
import { Message } from '@/components/Guard';
import { toLocalInput, toUtcIso } from '@/lib/api';

const CATEGORIES = ['Bakery', 'Meals', 'Fruits and Vegetables', 'Dairy', 'Packaged Food', 'Other'];

export default function ListingForm({ initial, submitLabel, onSubmit }) {
  const [form, setForm] = useState({
    food_name: initial?.food_name || '',
    category: initial?.category || 'Meals',
    quantity: initial?.quantity ?? '',
    prepared_at: toLocalInput(initial?.prepared_at),
    expires_at: toLocalInput(initial?.expires_at),
    pickup_address: initial?.pickup_address || '',
    latitude: initial?.latitude ?? '',
    longitude: initial?.longitude ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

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
    setBusy(true);
    try {
      await onSubmit({
        food_name: form.food_name, category: form.category, quantity: number(form.quantity),
        prepared_at: toUtcIso(form.prepared_at), expires_at: toUtcIso(form.expires_at),
        pickup_address: form.pickup_address, latitude: number(form.latitude), longitude: number(form.longitude),
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card w-full space-y-4">
      <Message type="error">{error}</Message>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">Food name</label><input className="input" value={form.food_name} onChange={set('food_name')} /></div>
        <div><label className="label">Category</label>
          <select className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className="label">Quantity (meal boxes, 1-1000)</label><input type="number" className="input" value={form.quantity} onChange={set('quantity')} /></div>
        <div />
        <div><label className="label">Prepared at</label><input type="datetime-local" className="input" value={form.prepared_at} onChange={set('prepared_at')} /></div>
        <div><label className="label">Expires at</label><input type="datetime-local" className="input" value={form.expires_at} onChange={set('expires_at')} /></div>
        <div className="sm:col-span-2"><label className="label">Pickup address</label><input className="input" value={form.pickup_address} onChange={set('pickup_address')} /></div>
        <div><label className="label">Latitude</label><input className="input" value={form.latitude} onChange={set('latitude')} /></div>
        <div><label className="label">Longitude</label><input className="input" value={form.longitude} onChange={set('longitude')} /></div>
      </div>
      <p className="text-xs text-olive/60">Coordinates let the system rank the food for NGOs that are nearby.</p>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  );
}
