'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import StatusBadge from '@/components/StatusBadge';
import CodeDialog from '@/components/CodeDialog';
import RateCell from '@/components/RateCell';
import RateDialog from '@/components/RateDialog';
import { RatingBadge } from '@/components/Stars';
import { api, formatDate } from '@/lib/api';

const NEXT = { SCHEDULED: ['READY', 'CANCELLED'], READY: ['COLLECTED', 'CANCELLED'] };

export default function DonorPickupsPage() {
  const [pickups, setPickups] = useState([]);
  const [message, setMessage] = useState(null);
  const [rating, setRating] = useState(null);     // the pickup being rated
  const [collecting, setCollecting] = useState(null);   // the pickup whose code is being entered

  const load = useCallback(() => {
    api('/api/pickups').then(setPickups).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function change(pickup, status) {
    try {
      await api(`/api/pickups/${pickup.pickup_id}/status`, { method: 'PATCH', body: { status } });
      setMessage({ type: 'success', text: `Pickup marked ${status.toLowerCase()}.` });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    load();
  }

  async function collect(code) {
    await api(`/api/pickups/${collecting.pickup_id}/status`, { method: 'PATCH', body: { status: 'COLLECTED', code } });
    setCollecting(null);
    setMessage({ type: 'success', text: 'Pickup marked collected. Thank you!' });
    load();
  }

  return (
    <Guard roles={['DONOR']}>
      <h1 className="mb-4 text-4xl font-black">Pickup status</h1>
      {message && <Message type={message.type}>{message.text}</Message>}
      {collecting && <CodeDialog pickup={collecting} onCancel={() => { setCollecting(null); load(); }} onSubmit={collect} />}
      {rating && <RateDialog pickup={rating} onClose={() => setRating(null)}
        onDone={() => { setRating(null); setMessage({ type: 'success', text: 'Thank you! Your rating was sent.' }); load(); }} />}
      <div className="card mt-3 overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Food</th><th className="th">NGO</th><th className="th">Boxes</th><th className="th">Scheduled</th><th className="th">Status</th><th className="th">Update</th><th className="th">Rating</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {pickups.length === 0 && <tr><td className="td text-olive/60" colSpan={7}>No approved pickups yet.</td></tr>}
            {pickups.map((p) => (
              <tr key={p.pickup_id}>
                <td className="td font-medium">{p.food_name}</td><td className="td">{p.ngo_name}<div><RatingBadge rating={p.other_rating} /></div></td>
                <td className="td">{p.allocated_quantity}</td><td className="td">{formatDate(p.scheduled_at)}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
                <td className="td space-x-2">
                  {(NEXT[p.status] || []).map((s) => (
                    <button key={s} className={s === 'CANCELLED' ? 'btn-secondary' : 'btn-primary'}
                            onClick={() => (s === 'COLLECTED' && p.needs_code ? setCollecting(p) : change(p, s))}>
                      {s === 'READY' ? 'Mark ready' : s === 'COLLECTED' ? 'Mark collected' : 'Cancel'}
                    </button>
                  ))}
                </td>
                <td className="td"><RateCell pickup={p} onRate={setRating} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
