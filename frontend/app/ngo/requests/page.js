'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import StatusBadge from '@/components/StatusBadge';
import { api, formatDate } from '@/lib/api';

export default function NgoRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [message, setMessage] = useState(null);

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

      <h2 className="mb-2 mt-8 text-xl font-semibold">Approved donations</h2>
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">Donor</th><th className="th">Boxes</th><th className="th">Pickup address</th><th className="th">Status</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {pickups.length === 0 && <tr><td className="td text-olive/60" colSpan={5}>No approved donations yet.</td></tr>}
            {pickups.map((p) => (
              <tr key={p.pickup_id}>
                <td className="td font-medium">{p.food_name}</td><td className="td">{p.donor_name}</td>
                <td className="td">{p.allocated_quantity}</td><td className="td">{p.pickup_address || '-'}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
