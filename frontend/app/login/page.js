'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import AuthShell from '@/components/AuthShell';
import { Message } from '@/components/Guard';
import { Wave } from '@/components/Illustrations';
import PasswordInput from '@/components/PasswordInput';

export default function LoginPage() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!form.email || !form.password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await login(form.email, form.password);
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
      <form onSubmit={submit} className="card space-y-4">
        <Message type="error">{error}</Message>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" value={form.email}
                 onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@organisation.org" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <PasswordInput id="password" value={form.password} autoComplete="current-password"
                 onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Logging in...' : 'Login'}</button>
        <p className="text-center text-sm">
          New here? <Link href="/register" className="font-semibold text-terracotta underline">Register as Donor or NGO</Link>
        </p>
      </form>
    </AuthShell>
  );
}
