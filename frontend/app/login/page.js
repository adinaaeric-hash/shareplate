'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import AuthShell from '@/components/AuthShell';
import { Message } from '@/components/Guard';
import { Wave } from '@/components/Illustrations';
import PasswordInput from '@/components/PasswordInput';
import { Field, inputProps } from '@/components/Field';
import { checkEmail } from '@/lib/validate';

export default function LoginPage() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    const found = {
      email: checkEmail(form.email, { hints: false }),
      password: form.password ? '' : 'Password is required.',
    };
    if (found.email || found.password) {
      setErrors(found);
      document.getElementById(found.email ? 'email' : 'password')?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await login(form.email.trim().toLowerCase(), form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <p className="eyebrow">Welcome back</p>
      <h1 className="mt-2 font-display text-4xl font-black">Log in to your account</h1>
      <Wave className="mb-6 mt-3 w-24" />
      <form onSubmit={submit} noValidate className="card space-y-4">
        <Message type="error">{error}</Message>
        <Field id="email" label="Email" error={errors.email}>
          <input {...inputProps('email', errors.email)} type="email" inputMode="email" autoComplete="email" maxLength={254}
                 value={form.email} placeholder="name@organisation.org"
                 onChange={(e) => { setForm({ ...form, email: e.target.value }); if (errors.email) setErrors({ ...errors, email: '' }); }} />
        </Field>
        <Field id="password" label="Password" error={errors.password}>
          <PasswordInput id="password" value={form.password} autoComplete="current-password" error={errors.password}
                 onChange={(e) => { setForm({ ...form, password: e.target.value }); if (errors.password) setErrors({ ...errors, password: '' }); }}
                 placeholder="Enter your password" />
        </Field>
        <p className="-mt-1 text-right text-sm"><Link href="/forgot-password" className="font-semibold text-terracotta underline">Forgot password?</Link></p>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Logging in...' : 'Login'}</button>
        <p className="text-center text-sm">
          New here? <Link href="/register" className="font-semibold text-terracotta underline">Register as Donor or NGO</Link>
        </p>
      </form>
    </AuthShell>
  );
}
