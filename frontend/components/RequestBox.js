'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { blockNonInteger, checkInt, sanitizeInt } from '@/lib/validate';

// Quantity field and "Request Food" button for one listing.
export default function RequestBox({ listing, onDone, onMessage }) {
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const max = Math.max(1, Math.min(1000, Number(listing.available_quantity) || 1000));

  const check = (value) => {
    const problem = checkInt(value, 'Boxes', { min: 1, max, required: true });
    return problem.includes('between') ? `Enter 1 to ${max} boxes (only ${max} left).` : problem;
  };

  async function send() {
    const problem = check(quantity);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await api('/api/requests', { method: 'POST', body: { listing_id: listing.listing_id, quantity: Number(quantity) } });
      onMessage({ type: 'success', text: `Request sent for ${listing.food_name}. The donor has been notified.` });
      setQuantity('');
      onDone?.();
    } catch (err) {
      onMessage({ type: 'error', text: err.message });
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <input inputMode="numeric" className={`input w-24 ${error ? 'input-error' : ''}`} placeholder="Boxes" value={quantity}
               maxLength={4} aria-label={`Boxes to request of ${listing.food_name}`} aria-invalid={error ? 'true' : undefined}
               onKeyDown={blockNonInteger}
               onChange={(e) => { const v = sanitizeInt(e.target.value); setQuantity(v); if (error) setError(check(v)); }} />
        <button className="btn-primary" onClick={send} disabled={busy}>Request Food</button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs font-semibold text-coral">{error}</p>}
    </div>
  );
}
