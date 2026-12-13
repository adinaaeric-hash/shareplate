'use client';

import { useState } from 'react';
import { Field, focusFirst } from '@/components/Field';
import { Message } from '@/components/Guard';
import Modal from '@/components/Modal';
import { StarInput } from '@/components/Stars';
import { api } from '@/lib/api';
import { checkReason, checkText } from '@/lib/validate';

function validate(f) {
  const errors = {};
  if (!f.rating) errors.rating = 'Please choose 1 to 5 stars.';
  const comment = checkText(f.comment, 'Comment', { required: false, min: 3, max: 300, multiline: true });
  if (comment) errors.comment = comment;
  if (f.report) {
    const reason = checkReason(f.report_reason, { required: true, min: 5 });
    if (reason) errors.report_reason = reason.replace('Reason', 'Problem description').replace('Please write a reason.', 'Please describe the problem.');
  }
  return errors;
}

// Both sides use this after the food was collected: stars, an optional comment and an optional problem report.
export default function RateDialog({ pickup, onClose, onDone }) {
  const [form, setForm] = useState({ rating: 0, comment: '', report: false, report_reason: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: validate(next)[key] || '' }));
  };

  async function submit(event) {
    event.preventDefault();
    setServerError('');
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      if (found.rating) document.querySelector('#rate-rating-group button')?.focus(); else focusFirst(found, 'rate');
      return;
    }
    setBusy(true);
    try {
      await api(`/api/pickups/${pickup.pickup_id}/review`, { method: 'POST', body: {
        rating: form.rating,
        comment: form.comment.trim() || null,
        report_reason: form.report ? form.report_reason.replace(/\s+/g, ' ').trim() : null,
      } });
      onDone();
    } catch (e) {
      const field = e.details?.field;
      if (field && field in form) setErrors((prev) => ({ ...prev, [field]: e.message })); else setServerError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Rate ${pickup.other_name}`} onClose={onClose} size="max-w-lg" compact>
      <form onSubmit={submit} noValidate className="space-y-5">
        <p className="text-sm text-olive/80">How was the hand-over of <span className="font-semibold">{pickup.food_name}</span>? Your rating is shown on their profile.</p>
        <Message type="error">{serverError}</Message>
        <Field id="rate-rating" label="Your rating" required error={errors.rating}>
          <StarInput id="rate-rating-group" value={form.rating} onChange={set('rating')} invalid={!!errors.rating} />
        </Field>
        <Field id="rate-comment" label="Comment" optional error={errors.comment} hint={`${form.comment.trim().length}/300`}>
          <textarea id="rate-comment" className={`input min-h-[5rem] ${errors.comment ? 'input-error' : ''}`} maxLength={300} value={form.comment}
                    placeholder="What went well? What could be better?" aria-invalid={errors.comment ? 'true' : undefined}
                    onChange={(e) => set('comment')(e.target.value)} />
        </Field>
        <div className="rounded-2xl bg-paper p-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-olive">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-terracotta" checked={form.report} onChange={(e) => set('report')(e.target.checked)} />
            <span>Report a problem with this pickup
              <span className="block text-xs font-normal text-olive/70">Spoiled food, a no-show, rude behaviour or anything unsafe. Only the administrator sees this.</span>
            </span>
          </label>
          {form.report && (
            <Field id="rate-report_reason" label="Describe the problem" required error={errors.report_reason} className="mt-3" hint={`${form.report_reason.trim().length}/250 · at least 5 characters`}>
              <textarea id="rate-report_reason" className={`input min-h-[5rem] ${errors.report_reason ? 'input-error' : ''}`} maxLength={250} autoFocus
                        value={form.report_reason} aria-invalid={errors.report_reason ? 'true' : undefined}
                        onChange={(e) => set('report_reason')(e.target.value)} />
            </Field>
          )}
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : form.report ? 'Send rating and report' : 'Send rating'}</button>
        </div>
      </form>
    </Modal>
  );
}
