'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import AuthShell from '@/components/AuthShell';
import CategoryPicker from '@/components/CategoryPicker';
import { Field, PasswordStrength, focusFirst, inputProps } from '@/components/Field';
import { Message } from '@/components/Guard';
import { Wave } from '@/components/Illustrations';
import PasswordInput from '@/components/PasswordInput';
import {
  DONOR_TYPES, blockNonInteger, checkAddress, checkCoordinates, checkEmail, checkInt, checkName, checkPassword,
  checkPhone, checkRegistrationNo, clean as keepErrors, sanitizeDecimal, sanitizeInt, sanitizePhone,
} from '@/lib/validate';

const empty = {
  role: 'DONOR', name: '', email: '', password: '', confirm: '', phone: '', donor_type: 'RESTAURANT',
  org_name: '', registration_no: '', address: '', latitude: '', longitude: '',
  storage_capacity: '', required_quantity: '', category_prefs: '',
};

function validate(f) {
  const e = {
    name: checkName(f.name, f.role === 'DONOR' ? 'Name' : 'Contact person'),
    phone: checkPhone(f.phone).error,
    email: checkEmail(f.email),
    password: checkPassword(f.password, { email: f.email, name: f.name }),
    confirm: !f.confirm ? 'Please type the password again.' : f.confirm !== f.password ? 'The two passwords do not match.' : '',
  };
  if (f.role === 'DONOR') {
    e.donor_type = DONOR_TYPES.some(([key]) => key === f.donor_type) ? '' : 'Please choose a donor type.';
  } else {
    e.org_name = checkName(f.org_name, 'Organization name', { max: 150 });
    e.registration_no = checkRegistrationNo(f.registration_no);
    e.address = checkAddress(f.address, 'Address', { required: true });
    Object.assign(e, checkCoordinates(f.latitude, f.longitude));
    e.storage_capacity = checkInt(f.storage_capacity, 'Storage capacity', { min: 1, max: 100000, required: true });
    e.required_quantity = checkInt(f.required_quantity, 'Required quantity', { min: 1, max: 100000 });
  }
  return keepErrors(e);
}

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // /register?role=NGO opens the form on the NGO tab
  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get('role');
    if (role === 'NGO') setForm((f) => ({ ...f, role: 'NGO' }));
  }, []);

  // re-check some boxes of `next` and show or clear their messages
  function recheck(next, keys) {
    const all = validate(next);
    setErrors((prev) => { const out = { ...prev }; keys.forEach((k) => { out[k] = all[k] || ''; }); return out; });
  }
  const update = (key, value) => {
    const next = { ...form, [key]: value };
    setForm(next);
    const keys = [key];
    if (key === 'password' && errors.confirm) keys.push('confirm');
    if (key === 'latitude' || key === 'longitude') keys.push('latitude', 'longitude');
    if (keys.some((k) => errors[k])) recheck(next, keys);
  };
  const set = (key, clean = (v) => v) => (e) => update(key, clean(e.target.value));
  const blur = (...keys) => () => recheck(form, keys);

  function tidyPhone() {
    const { value, error: problem } = checkPhone(form.phone);
    if (!problem && value) setForm((f) => ({ ...f, phone: value }));
    else recheck(form, ['phone']);
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Your browser cannot share your location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setErrors((prev) => ({ ...prev, latitude: '', longitude: '' }));
      },
      () => setError('Could not read your location. Please type it in.'),
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      setError('Please fix the highlighted boxes.');
      focusFirst(found, 'reg');
      return;
    }
    const number = (v) => (v === '' ? null : Number(v));
    const body = {
      role: form.role, name: form.name.replace(/\s+/g, ' ').trim(), email: form.email.trim().toLowerCase(),
      password: form.password, phone: checkPhone(form.phone).value,
    };
    if (form.role === 'DONOR') {
      body.donor_type = form.donor_type;
    } else {
      Object.assign(body, {
        org_name: form.org_name.replace(/\s+/g, ' ').trim(), registration_no: form.registration_no.trim() || null,
        address: form.address.replace(/\s+/g, ' ').trim(), latitude: number(form.latitude), longitude: number(form.longitude),
        storage_capacity: number(form.storage_capacity), required_quantity: number(form.required_quantity),
        category_prefs: form.category_prefs || null,
      });
    }
    setBusy(true);
    try {
      await api('/api/auth/register', { method: 'POST', body });
      router.push('/login');
    } catch (err) {
      setError(err.message);
      const field = err.details?.field;
      if (field && field in empty) setErrors((prev) => ({ ...prev, [field]: err.message }));
      setBusy(false);
    }
  }

  const isNgo = form.role === 'NGO';
  const p = (key, extra) => inputProps(`reg-${key}`, errors[key], extra);

  return (
    <AuthShell>
      <p className="eyebrow">Join SharePlate</p>
      <h1 className="mt-2 font-display text-4xl font-black">Create your account</h1>
      <Wave className="mb-6 mt-3 w-24" />
      <form onSubmit={submit} noValidate className="card space-y-4">
        <Message type="error">{error}</Message>
        <div className="flex gap-2">
          {['DONOR', 'NGO'].map((role) => (
            <button type="button" key={role} onClick={() => { setForm({ ...form, role }); setErrors({}); setError(''); }}
                    className={form.role === role ? 'btn-primary flex-1' : 'btn-secondary flex-1'}>
              {role === 'DONOR' ? 'I am a Donor' : 'I am an NGO'}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="reg-name" label={isNgo ? 'Contact person' : 'Your name'} required error={errors.name}>
            <input {...p('name')} value={form.name} onChange={set('name')} onBlur={blur('name')} maxLength={100} autoComplete="name" />
          </Field>
          <Field id="reg-phone" label="Phone" required error={errors.phone} hint="For example 0300 1234567">
            <input {...p('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" maxLength={20}
                   value={form.phone} onChange={set('phone', sanitizePhone)} onBlur={tidyPhone} />
          </Field>
          <Field id="reg-email" label="Email" required error={errors.email} className="sm:col-span-2">
            <input {...p('email')} type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder="name@example.com"
                   value={form.email} onChange={set('email')} onBlur={blur('email')} />
          </Field>
          <Field id="reg-password" label="Password" required error={errors.password}
                 hint="At least 8 characters, with a letter and a number.">
            <PasswordInput id="reg-password" value={form.password} onChange={set('password')} onBlur={blur('password')}
                           autoComplete="new-password" error={errors.password} maxLength={72} />
            <PasswordStrength value={form.password} />
          </Field>
          <Field id="reg-confirm" label="Confirm password" required error={errors.confirm}>
            <PasswordInput id="reg-confirm" value={form.confirm} onChange={set('confirm')} onBlur={blur('confirm')}
                           autoComplete="new-password" error={errors.confirm} maxLength={72} />
          </Field>
        </div>

        {!isNgo ? (
          <Field id="reg-donor_type" label="Donor type" required error={errors.donor_type}>
            <select {...p('donor_type')} value={form.donor_type} onChange={set('donor_type')}>
              {DONOR_TYPES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </Field>
        ) : (
          <div className="space-y-4 rounded-xl bg-lavender/30 p-4">
            <p className="text-sm text-olive/80">Organization details. An administrator must verify your NGO before you can request food.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="reg-org_name" label="Organization name" required error={errors.org_name}>
                <input {...p('org_name')} value={form.org_name} onChange={set('org_name')} onBlur={blur('org_name')} maxLength={150} autoComplete="organization" />
              </Field>
              <Field id="reg-registration_no" label="Registration number" optional error={errors.registration_no}>
                <input {...p('registration_no')} value={form.registration_no} onChange={set('registration_no')} onBlur={blur('registration_no')} maxLength={50} />
              </Field>
              <Field id="reg-address" label="Address" required error={errors.address} className="sm:col-span-2">
                <input {...p('address')} value={form.address} onChange={set('address')} onBlur={blur('address')} maxLength={250} autoComplete="street-address" />
              </Field>
              <Field id="reg-latitude" label="Latitude" optional error={errors.latitude}>
                <input {...p('latitude')} inputMode="decimal" placeholder="33.7215" value={form.latitude} onChange={set('latitude', sanitizeDecimal)} onBlur={blur('latitude', 'longitude')} />
              </Field>
              <Field id="reg-longitude" label="Longitude" optional error={errors.longitude}>
                <input {...p('longitude')} inputMode="decimal" placeholder="73.0433" value={form.longitude} onChange={set('longitude', sanitizeDecimal)} onBlur={blur('latitude', 'longitude')} />
              </Field>
              <Field id="reg-storage_capacity" label="Storage capacity (boxes)" required error={errors.storage_capacity}>
                <input {...p('storage_capacity')} inputMode="numeric" value={form.storage_capacity} onKeyDown={blockNonInteger}
                       onChange={set('storage_capacity', sanitizeInt)} onBlur={blur('storage_capacity')} />
              </Field>
              <Field id="reg-required_quantity" label="Usual required quantity" optional error={errors.required_quantity}>
                <input {...p('required_quantity')} inputMode="numeric" value={form.required_quantity} onKeyDown={blockNonInteger}
                       onChange={set('required_quantity', sanitizeInt)} onBlur={blur('required_quantity')} />
              </Field>
              <Field id="reg-category_prefs" label="Food categories you accept" optional className="sm:col-span-2" hint="Leave all unticked to see every kind of food.">
                <CategoryPicker value={form.category_prefs} onChange={(v) => update('category_prefs', v)} />
              </Field>
            </div>
            <button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button>
          </div>
        )}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Creating account...' : 'Register'}</button>
        <p className="text-center text-sm">Already registered? <Link href="/login" className="font-semibold text-terracotta underline">Log in</Link></p>
      </form>
    </AuthShell>
  );
}
