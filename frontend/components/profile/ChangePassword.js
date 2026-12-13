'use client';

import { useState } from 'react';
import { Message } from '@/components/Guard';
import Modal from '@/components/Modal';
import PasswordInput from '@/components/PasswordInput';
import { Field, PasswordStrength } from '@/components/Field';
import { useAuth } from '@/components/AuthProvider';
import { api } from '@/lib/api';
import { checkPassword } from '@/lib/validate';

const empty = { current: '', next: '', confirm: '' };

// Opens only when the person clicks "Change password" (see ProfileView).
export default function ChangePassword({ onClose }) {
  const { user } = useAuth();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(event) {
    event.preventDefault();
    setMessage(null);
    const found = {
      current: form.current ? '' : 'Please type your current password.',
      next: checkPassword(form.next, { label: 'The new password', email: user?.email, name: user?.name })
        || (form.next === form.current ? 'The new password must be different from the current one.' : ''),
      confirm: !form.confirm ? 'Please type the new password again.' : form.confirm !== form.next ? 'The two new passwords do not match.' : '',
    };
    Object.keys(found).forEach((k) => { if (!found[k]) delete found[k]; });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { current_password: form.current, new_password: form.next } });
      setForm(empty);
      setErrors({});
      setDone(true);
      setMessage({ type: 'success', text: 'Password changed. Use the new one next time you log in.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      const map = { current_password: 'current', new_password: 'next' };
      if (map[e.details?.field]) setErrors({ [map[e.details.field]]: e.message });
    }
    setBusy(false);
  }

  return (
    <Modal title="Change password" onClose={onClose} size="max-w-md">
      <form onSubmit={submit} noValidate className="space-y-6">
        <p className="text-sm text-olive/75">Choose a new password with at least 8 characters, including a letter and a number. You will use it the next time you log in.</p>
        {message && <Message type={message.type}>{message.text}</Message>}
        {!done && <>
          <Field id="cp-current" label="Current password" required error={errors.current}>
            <PasswordInput id="cp-current" value={form.current} onChange={set('current')} autoComplete="current-password" error={errors.current} />
          </Field>
          <Field id="cp-new" label="New password" required error={errors.next}>
            <PasswordInput id="cp-new" value={form.next} onChange={set('next')} autoComplete="new-password" error={errors.next} maxLength={72} />
            <PasswordStrength value={form.next} />
          </Field>
          <Field id="cp-confirm" label="Confirm new password" required error={errors.confirm}>
            <PasswordInput id="cp-confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" error={errors.confirm} maxLength={72} />
          </Field>
        </>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{done ? 'Close' : 'Cancel'}</button>
          {!done && <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Update password'}</button>}
        </div>
      </form>
    </Modal>
  );
}
