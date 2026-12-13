'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import StatusBadge from '@/components/StatusBadge';
import RateCell from '@/components/RateCell';
import RateDialog from '@/components/RateDialog';
import { RatingBadge } from '@/components/Stars';
import { api, formatDate } from '@/lib/api';

export default function NgoRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [message, setMessage] = useState(null);
  const [rating, setRating] = useState(null);     // the pickup being rated

  const load = useCallback(() => {
    api('/api/requests').then(setRequests).catch((e) => setMessage({ type: 'error', text: e.message }));
    api('/api/pickups').then(setPickups).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);     // status changes show up without reloading (FR-48)
    return () => clearInterval(timer);
  }, [load]);

  async function cancel(request) {
    try {
      await api(`/api/requests/${request.request_id}/cancel`, { method: 'PATCH' });
      setMessage({ type: 'success', text: 'Request cancelled.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    load();
  }

  return (
    <Guard roles={['NGO']}>
      <h1 className="mb-4 text-4xl font-black">My requests</h1>
      {message && <Message type={message.type}>{message.text}</Message>}
      {rating && <RateDialog pickup={rating} onClose={() => setRating(null)}
        onDone={() => { setRating(null); setMessage({ type: 'success', text: 'Thank you! Your rating was sent.' }); load(); }} />}
      <div className="card mt-3 overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">Boxes</th><th className="th">Requested</th><th className="th">Status</th><th className="th">Pickup</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {requests.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>You have not requested any food yet.</td></tr>}
            {requests.map((r) => (
              <tr key={r.request_id}>
                <td className="td font-medium">{r.listing.food_name}</td><td className="td">{r.requested_quantity}</td>
                <td className="td">{formatDate(r.created_at)}</td>
                <td className="td"><StatusBadge status={r.status} />{r.reason && <span className="ml-2 text-xs text-olive/60">{r.reason}</span>}</td>
                <td className="td">{r.pickup_status ? <StatusBadge status={r.pickup_status} /> : '-'}</td>
                <td className="td">{r.status === 'PENDING' && <button className="btn-secondary" onClick={() => cancel(r)}>Cancel</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-1 mt-8 text-xl font-semibold">Approved donations</h2>
      <p className="mb-2 text-sm text-olive/70">When you collect the food, show the 4-digit pickup code to the donor. They enter it to confirm the hand-over.</p>
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">Donor</th><th className="th">Boxes</th><th className="th">Pickup address</th><th className="th">Status</th><th className="th">Pickup code</th><th className="th">Rating</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {pickups.length === 0 && <tr><td className="td text-olive/60" colSpan={7}>No approved donations yet.</td></tr>}
            {pickups.map((p) => (
              <tr key={p.pickup_id}>
                <td className="td font-medium">{p.food_name}</td><td className="td">{p.donor_name}<div><RatingBadge rating={p.other_rating} /></div></td>
                <td className="td">{p.allocated_quantity}</td><td className="td">{p.pickup_address || '-'}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
                <td className="td">{p.pickup_code ? <span className="rounded-lg bg-mustard/30 px-2.5 py-1 font-mono text-lg font-bold tracking-widest text-olive" title="Show this code to the donor when you collect the food">{p.pickup_code}</span> : <span className="text-olive/40">-</span>}</td>
                <td className="td"><RateCell pickup={p} onRate={setRating} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
