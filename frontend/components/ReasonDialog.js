'use client';

import { useState } from 'react';
import { Field } from '@/components/Field';
import { Message } from '@/components/Guard';
import Modal from '@/components/Modal';
import { checkReason } from '@/lib/validate';

// Asks for a short written reason (rejecting a request, reporting or removing a listing).
// onSubmit(reason) may throw; its message is shown inside the window.
export default function ReasonDialog({ title, intro, label = 'Reason', required = true, min = 5, initial = '', confirmLabel = 'Send', onCancel, onSubmit }) {
  const [reason, setReason] = useState(initial);
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const problem = checkReason(reason, { required, min });
    setError(problem);
    setServerError('');
    if (problem) return;
    setBusy(true);
    try {
      await onSubmit(reason.replace(/\s+/g, ' ').trim());
    } catch (e) {
      setServerError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onCancel} size="max-w-lg" compact>
      <form onSubmit={submit} noValidate className="space-y-4">
        {intro && <p className="text-sm text-olive/80">{intro}</p>}
        <Message type="error">{serverError}</Message>
        <Field id="reason-text" label={label} required={required} optional={!required} error={error}
               hint={`${reason.trim().length}/250${required ? ` · at least ${min} characters` : ''}`}>
          <textarea id="reason-text" className={`input min-h-[6rem] ${error ? 'input-error' : ''}`} maxLength={250} autoFocus
                    value={reason} onChange={(e) => { setReason(e.target.value); if (error) setError(checkReason(e.target.value, { required, min })); }}
                    aria-invalid={error ? 'true' : undefined} />
        </Field>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
