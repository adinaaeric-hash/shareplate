'use client';

import { useState } from 'react';
import { Message } from '@/components/Guard';
import Modal from '@/components/Modal';
import PasswordInput from '@/components/PasswordInput';
import { api } from '@/lib/api';

const empty = { current: '', next: '', confirm: '' };

// Opens only when the person clicks "Change password" (see ProfileView).
export default function ChangePassword({ onClose }) {
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(event) {
    event.preventDefault();
    setMessage(null);
    if (form.next.length < 8) return setMessage({ type: 'error', text: 'The new password must be at least 8 characters.' });
    if (form.next !== form.confirm) return setMessage({ type: 'error', text: 'The two new passwords do not match.' });
    setBusy(true);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { current_password: form.current, new_password: form.next } });
      setForm(empty);
      setDone(true);
      setMessage({ type: 'success', text: 'Password changed. Use the new one next time you log in.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    setBusy(false);
  }

  return (
    <Modal title="Change password" onClose={onClose} size="max-w-md">
      <form onSubmit={submit} className="space-y-6">
        <p className="text-sm text-olive/75">Choose a new password with at least 8 characters. You will use it the next time you log in.</p>
        {message && <Message type={message.type}>{message.text}</Message>}
        {!done && <>
          <div><label className="label" htmlFor="cp-current">Current password</label>
            <PasswordInput id="cp-current" value={form.current} onChange={set('current')} autoComplete="current-password" required /></div>
          <div><label className="label" htmlFor="cp-new">New password</label>
            <PasswordInput id="cp-new" value={form.next} onChange={set('next')} autoComplete="new-password" required /></div>
          <div><label className="label" htmlFor="cp-confirm">Confirm new password</label>
            <PasswordInput id="cp-confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required /></div>
        </>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{done ? 'Close' : 'Cancel'}</button>
          {!done && <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Update password'}</button>}
        </div>
      </form>
    </Modal>
  );
}
