'use client';

import { useCallback, useEffect, useState } from 'react';
import FoodThumb from '@/components/FoodThumb';
import Guard, { Message } from '@/components/Guard';
import ReasonDialog from '@/components/ReasonDialog';
import ChipPicker from '@/components/ChipPicker';
import RequestBox from '@/components/RequestBox';
import SafetyBadges from '@/components/SafetyBadges';
import { RatingBadge } from '@/components/Stars';
import { api, formatDate } from '@/lib/api';
import { ALLERGENS } from '@/lib/safety';
import { CATEGORIES } from '@/lib/validate';

export default function BrowsePage() {
  const [listings, setListings] = useState([]);
  const [category, setCategory] = useState('');
  const [sortBy, setSortBy] = useState('expiry');
  const [message, setMessage] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [filters, setFilters] = useState({ halal: false, vegetarian: false, no_refrigeration: false, avoid_allergens: '' });

  const load = useCallback(() => {
    const params = new URLSearchParams({ sort_by: sortBy });
    if (category) params.set('category', category);
    ['halal', 'vegetarian', 'no_refrigeration'].forEach((k) => { if (filters[k]) params.set(k, 'true'); });
    if (filters.avoid_allergens) params.set('avoid_allergens', filters.avoid_allergens);
    api(`/api/listings?${params}`).then(setListings).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, [category, sortBy, filters]);
  useEffect(() => { load(); }, [load]);

  async function sendReport(reason) {
    await api(`/api/listings/${reporting.listing_id}/report`, { method: 'POST', body: { reason } });
    setReporting(null);
    setMessage({ type: 'success', text: 'Thank you. An administrator will review this listing.' });
  }
  const report = (listing) => setReporting(listing);

  return (
    <Guard roles={['NGO']}>
      <h1 className="mb-4 text-4xl font-black">Browse available food</h1>
      <div className="mb-3 flex flex-wrap gap-3">
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input w-auto" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="expiry">Sort by expiry time</option>
          <option value="distance">Sort by distance</option>
        </select>
      </div>
      <div className="mb-3 space-y-3 rounded-2xl bg-paper p-4" role="group" aria-label="Food safety filters">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {[['halal', 'Halal only'], ['vegetarian', 'Vegetarian only'], ['no_refrigeration', 'No refrigeration needed']].map(([key, text]) => (
            <label key={key} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-olive">
              <input type="checkbox" className="h-4 w-4 accent-terracotta" checked={filters[key]} onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.checked }))} />
              {text}
            </label>
          ))}
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-olive">Hide food containing</p>
          <ChipPicker options={ALLERGENS} value={filters.avoid_allergens} label="Allergens to avoid" onChange={(v) => setFilters((f) => ({ ...f, avoid_allergens: v }))} />
        </div>
      </div>
      {message && <Message type={message.type}>{message.text}</Message>}
      {reporting && <ReasonDialog title="Report this listing" intro={`Why are you reporting "${reporting.food_name}"? An administrator will review it.`}
        label="What is wrong?" confirmLabel="Send report" onCancel={() => setReporting(null)} onSubmit={sendReport} />}
      <div className="card mt-3 overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">Category</th><th className="th">Available</th><th className="th">Distance</th><th className="th">Expires</th><th className="th">Request</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {listings.length === 0 && <tr><td className="td text-olive/60" colSpan={7}>No food matches right now.</td></tr>}
            {listings.map((l) => (
              <tr key={l.listing_id}>
                <td className="td font-medium"><div className="flex items-center gap-3"><FoodThumb category={l.category} src={l.image_url} /><div>{l.food_name}<div className="text-xs text-olive/60">{l.donor_name}</div><RatingBadge rating={l.donor_rating} /><SafetyBadges listing={l} /></div></div></td>
                <td className="td">{l.category}</td><td className="td">{l.available_quantity}</td>
                <td className="td">{l.distance_km === null ? '-' : `${l.distance_km} km`}</td>
                <td className="td">{formatDate(l.expires_at)}</td>
                <td className="td"><RequestBox listing={l} onDone={load} onMessage={setMessage} /></td>
                <td className="td"><button className="text-xs text-terracotta underline" onClick={() => report(l)}>Report</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
