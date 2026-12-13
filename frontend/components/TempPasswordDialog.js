'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';

// Shown once to the administrator after a temporary password was issued.
export default function TempPasswordDialog({ result, onClose }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(result.temporary_password); setCopied(true); } catch { setCopied(false); }
  }
  return (
    <Modal title="Temporary password" onClose={onClose} size="max-w-md" compact>
      <div className="space-y-4 text-sm text-olive/90">
        <p>A new password was set for <span className="font-semibold">{result.name}</span> ({result.email}). The old password no longer works.</p>
        <div className="rounded-2xl bg-paper p-4 text-center">
          <p className="select-all font-mono text-3xl font-bold tracking-wider text-olive" aria-label="Temporary password">{result.temporary_password}</p>
          <button type="button" className="btn-secondary mt-3 !py-1.5" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs text-olive/70">
          <li>This is the only time it is shown. It is not saved anywhere readable.</li>
          <li>Give it to the user yourself{result.phone ? `, for example by phone on ${result.phone}` : ''}.</li>
          <li>Ask them to log in and choose their own password under My Profile, then Change password.</li>
        </ul>
        <div className="flex justify-end"><button type="button" className="btn-primary" onClick={onClose}>Done</button></div>
      </div>
    </Modal>
  );
}
