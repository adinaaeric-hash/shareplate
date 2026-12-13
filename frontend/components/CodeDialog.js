'use client';

import { useState } from 'react';
import { Field } from '@/components/Field';
import { Message } from '@/components/Guard';
import Modal from '@/components/Modal';

// The donor types the 4-digit code the NGO shows at the hand-over. onSubmit(code) may throw; its message is shown here.
export default function CodeDialog({ pickup, onCancel, onSubmit }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!/^\d{4}$/.test(code)) { setError('Enter the 4 digits shown by the NGO.'); return; }
    setBusy(true);
    setError('');
    try {
      await onSubmit(code);
    } catch (e) {
      setError(e.message);
      setCode('');
      setBusy(false);
    }
  }

  return (
    <Modal title="Confirm the hand-over" onClose={onCancel} size="max-w-md" compact>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-olive/80">
          Ask <span className="font-semibold">{pickup.ngo_name}</span> for their 4-digit pickup code for <span className="font-semibold">{pickup.food_name}</span>.
          It proves the food was really collected.
        </p>
        <Field id="pickup-code" label="Pickup code" required error={error}>
          <input id="pickup-code" className={`input text-center font-mono text-3xl tracking-[0.5em] ${error ? 'input-error' : ''}`} inputMode="numeric"
                 autoComplete="one-time-code" maxLength={4} autoFocus placeholder="0000" value={code} aria-invalid={error ? 'true' : undefined}
                 onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 4)); if (error) setError(''); }} />
        </Field>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Checking...' : 'Mark collected'}</button>
        </div>
      </form>
    </Modal>
  );
}
