'use client';

import Link from 'next/link';
import { useState } from 'react';
import AuthShell from '@/components/AuthShell';
import { Field, inputProps } from '@/components/Field';
import { Message } from '@/components/Guard';
import { Wave } from '@/components/Illustrations';
import { api } from '@/lib/api';
import { checkEmail } from '@/lib/validate';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const problem = checkEmail(email);
    setError(problem);
    setServerError('');
    if (problem) return;
    setBusy(true);
    try {
      await api('/api/auth/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
    } catch (e) {
      setServerError(e.message);
    }
    setBusy(false);
  }

  return (
    <AuthShell>
      <p className="eyebrow">Locked out?</p>
      <h1 className="mt-2 font-display text-4xl font-black">Forgot your password?</h1>
      <Wave className="mb-6 mt-3 w-24" />
      <div className="card space-y-4">
        {sent ? (
          <>
            <Message type="success">If that email has an account, the administrator has been asked to help.</Message>
            <p className="text-sm text-olive/80">
              An administrator will give you a temporary password, usually by phone. Log in with it, then choose your own
              under My Profile, then Change password.
            </p>
            <Link href="/login" className="btn-primary w-full py-3">Back to login</Link>
          </>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <p className="text-sm text-olive/80">Enter the email you registered with. An administrator will issue a temporary password for you.</p>
            <Message type="error">{serverError}</Message>
            <Field id="forgot-email" label="Email" required error={error}>
              <input {...inputProps('forgot-email', error)} type="email" inputMode="email" autoComplete="email" maxLength={254} autoFocus
                     value={email} placeholder="name@organisation.org"
                     onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }} />
            </Field>
            <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Sending...' : 'Ask for help'}</button>
            <p className="text-center text-sm"><Link href="/login" className="font-semibold text-terracotta underline">Back to login</Link></p>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
