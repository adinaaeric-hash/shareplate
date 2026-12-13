'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import ReasonDialog from '@/components/ReasonDialog';
import StatusBadge from '@/components/StatusBadge';
import { RatingBadge } from '@/components/Stars';
import { api, formatDate } from '@/lib/api';

export default function DonorRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [message, setMessage] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  const load = useCallback(() => {
    api('/api/requests').then(setRequests).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);     // new requests appear without reloading (FR-48)
    return () => clearInterval(timer);
  }, [load]);

  async function approve(request) {
    try {
      await api(`/api/requests/${request.request_id}/approve`, { method: 'PATCH' });
      setMessage({ type: 'success', text: 'Request approved. A pickup has been scheduled.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    load();
  }

  async function sendReject(reason) {
    await api(`/api/requests/${rejecting.request_id}/reject`, { method: 'PATCH', body: { reason: reason || null } });
    setRejecting(null);
    setMessage({ type: 'success', text: 'Request rejected.' });
    load();
  }
  const reject = (request) => setRejecting(request);

  return (
    <Guard roles={['DONOR']}>
      <h1 className="mb-4 text-4xl font-black">Requests for my listings</h1>
      {message && <Message type={message.type}>{message.text}</Message>}
      {rejecting && <ReasonDialog title="Reject this request" intro="The NGO will see your reason, so keep it short and kind."
        label="Reason" required={false} min={3} confirmLabel="Reject request" onCancel={() => setRejecting(null)} onSubmit={sendReject} />}
      <div className="card mt-3 overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">NGO</th><th className="th">Listing</th><th className="th">Boxes</th><th className="th">Requested</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {requests.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No requests yet.</td></tr>}
            {requests.map((r) => (
              <tr key={r.request_id}>
                <td className="td font-medium">{r.ngo.org_name}<div><RatingBadge rating={r.ngo.rating} /></div></td><td className="td">{r.listing.food_name}</td>
                <td className="td">{r.requested_quantity}</td><td className="td">{formatDate(r.created_at)}</td>
                <td className="td"><StatusBadge status={r.status} />{r.reason && <span className="ml-2 text-xs text-olive/60">{r.reason}</span>}</td>
                <td className="td space-x-2">
                  {r.status === 'PENDING' && (
                    <>
                      <button className="btn-primary" onClick={() => approve(r)}>Approve</button>
                      <button className="btn-secondary" onClick={() => reject(r)}>Reject</button>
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
