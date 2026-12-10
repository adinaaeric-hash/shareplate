'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

// Quantity field and "Request Food" button for one listing.
export default function RequestBox({ listing, onDone, onMessage }) {
  const [quantity, setQuantity] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      await api('/api/requests', { method: 'POST', body: { listing_id: listing.listing_id, quantity: quantity === '' ? null : Number(quantity) } });
      onMessage({ type: 'success', text: `Request sent for ${listing.food_name}. The donor has been notified.` });
      setQuantity('');
      onDone?.();
    } catch (err) {
      onMessage({ type: 'error', text: err.message });
    }
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-2">
      <input type="number" min="1" className="input w-24" placeholder="Boxes" value={quantity}
             onChange={(e) => setQuantity(e.target.value)} />
      <button className="btn-primary" onClick={send} disabled={busy}>Request Food</button>
    </div>
  );
}
