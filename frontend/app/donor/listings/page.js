'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import FoodThumb from '@/components/FoodThumb';
import Guard, { Message } from '@/components/Guard';
import SafetyBadges from '@/components/SafetyBadges';
import StatusBadge from '@/components/StatusBadge';
import { api, formatDate } from '@/lib/api';

export default function MyListingsPage() {
  const [listings, setListings] = useState([]);
  const [message, setMessage] = useState(null);

  const load = useCallback(() => {
    api('/api/listings').then(setListings).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function repeat(listing) {
    try {
      const copy = await api(`/api/listings/${listing.listing_id}/repeat`, { method: 'POST' });
      setMessage({ type: 'success', text: `"${copy.food_name}" is listed again, ready for NGOs now. Open Edit to change anything.` });
      load();
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
  }

  async function remove(listing) {
    if (!confirm(`Remove "${listing.food_name}"? Pending requests will be rejected.`)) return;
    try {
      await api(`/api/listings/${listing.listing_id}`, { method: 'DELETE' });
      setMessage({ type: 'success', text: 'Listing removed.' });
      load();
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
  }

  return (
    <Guard roles={['DONOR']}>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-4xl font-black">My Listings</h1>
        <Link href="/donor/listings/new" className="btn-primary">New Listing</Link>
      </div>
      {message && <Message type={message.type}>{message.text}</Message>}
      <div className="card mt-3 overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">Category</th><th className="th">Available / total</th><th className="th">Expires</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {listings.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>You have not created any listings yet.</td></tr>}
            {listings.map((l) => (
              <tr key={l.listing_id}>
                <td className="td font-medium"><div className="flex items-center gap-3"><FoodThumb category={l.category} src={l.image_url} /><div>{l.food_name}<SafetyBadges listing={l} /></div></div></td><td className="td">{l.category}</td>
                <td className="td">{l.available_quantity} / {l.quantity}</td><td className="td">{formatDate(l.expires_at)}</td>
                <td className="td"><StatusBadge status={l.status} /></td>
                <td className="td space-x-2">
                  {l.status !== 'REMOVED' && <button className="text-terracotta underline" onClick={() => repeat(l)} title="Post the same food again, prepared now">Repeat</button>}
                  {['AVAILABLE', 'FULLY_ALLOCATED'].includes(l.status) && (
                    <>
                      <Link href={`/donor/listings/${l.listing_id}/edit`} className="text-terracotta underline">Edit</Link>
                      <button className="text-terracotta underline" onClick={() => remove(l)}>Remove</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
