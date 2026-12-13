'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';
import { Message } from '@/components/Guard';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import StatusBadge from '@/components/StatusBadge';
import { AreaChart, BarChart, Donut, Ring } from '@/components/charts/Charts';
import PhotoUpload from '@/components/profile/PhotoUpload';
import ChangePassword from '@/components/profile/ChangePassword';
import ReviewsPanel from '@/components/profile/ReviewsPanel';
import Modal from '@/components/Modal';
import { Empty, FoodRow, Panel, Pill, StatTile, timeAgo } from '@/components/dashboard/ui';
import CategoryPicker from '@/components/CategoryPicker';
import { Field, focusFirst, inputProps } from '@/components/Field';
import { api, formatDate } from '@/lib/api';
import {
  DONOR_TYPES, blockNonInteger, checkAddress, checkCoordinates, checkInt, checkName, checkPhone, checkRegistrationNo,
  checkText, checkUrl, clean as keepErrors, sanitizeDecimal, sanitizeInt, sanitizePhone,
} from '@/lib/validate';
import { COVER_CHOICES, coverUrl } from '@/lib/images';

const DEFAULT_COVER = { DONOR: 'restaurant', NGO: 'volunteers', ADMIN: 'distribution' };
const ROLE_TITLE = { DONOR: 'Restaurant Partner', NGO: 'NGO Partner', ADMIN: 'Administrator' };
const ORG_FIELDS = ['org_name', 'registration_no', 'address', 'latitude', 'longitude', 'storage_capacity', 'required_quantity', 'category_prefs'];
const number = (v) => (v === '' || v == null ? null : Number(v));

function validateProfile(f, role, hasOrg) {
  const e = {
    name: checkName(f.name, role === 'DONOR' ? 'Restaurant name' : role === 'NGO' ? 'Contact person' : 'Name'),
    phone: checkPhone(f.phone).error,
    opening_hours: checkText(f.opening_hours, 'Opening hours', { required: false, max: 100 }),
    website: checkUrl(f.website, 'Website'),
    bio: checkText(f.bio, 'About text', { required: false, max: 500, multiline: true }),
    image_url: f.image_url && !f.image_url.startsWith('/') ? checkUrl(f.image_url, 'Photo address', 300) : '',
  };
  if (role === 'DONOR') {
    e.donor_type = !f.donor_type || DONOR_TYPES.some(([k]) => k === f.donor_type) ? '' : 'Please choose a type of business.';
    e.address = checkAddress(f.address, 'Address');
  }
  if (role === 'NGO' && hasOrg) {
    e.org_org_name = checkName(f.org_org_name, 'Organization name', { max: 150 });
    e.org_registration_no = checkRegistrationNo(f.org_registration_no);
    e.org_address = checkAddress(f.org_address, 'Address');
    const c = checkCoordinates(f.org_latitude, f.org_longitude);
    e.org_latitude = c.latitude;
    e.org_longitude = c.longitude;
    e.org_storage_capacity = checkInt(f.org_storage_capacity, 'Storage capacity', { min: 1, max: 100000 });
    e.org_required_quantity = checkInt(f.org_required_quantity, 'Required quantity', { min: 1, max: 100000 });
  }
  return keepErrors(e);
}

function Detail({ icon, children }) {
  if (!children) return null;
  return <li className="flex gap-3 text-sm"><Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" /><span className="min-w-0 break-words">{children}</span></li>;
}

export default function ProfileView() {
  const { user, refresh } = useAuth();
  const [stats, setStats] = useState(null);
  const [org, setOrg] = useState(null);
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [form, setForm] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const recheck = (next, keys) => {
    const all = validateProfile(next, user.role, !!org);
    setErrors((prev) => { const out = { ...prev }; keys.forEach((k) => { out[k] = all[k] || ''; }); return out; });
  };
  const pair = { org_latitude: ['org_latitude', 'org_longitude'], org_longitude: ['org_latitude', 'org_longitude'] };
  const set = (key, clean = (v) => v) => (e) => {
    const next = { ...form, [key]: clean(e.target.value) };
    setForm(next);
    const keys = pair[key] || [key];
    if (keys.some((k) => errors[k])) recheck(next, keys);
  };
  const blur = (key) => () => recheck(form, pair[key] || [key]);
  const p = (key, extra) => inputProps(`pf-${key}`, errors[key], extra);

  useEffect(() => {
    api('/api/dashboard').then((d) => setStats(d.role_data)).catch(() => setStats(null));
    if (user.role === 'NGO') api('/api/organization').then(setOrg).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, [user.role]);

  // keep the cover choice in step when a picture is uploaded or removed with its own button
  useEffect(() => { setForm((f) => (f.image_url === undefined ? f : { ...f, image_url: user.image_url || '' })); }, [user.image_url]);

  function startEditing() {
    const base = { name: user.name || '', phone: user.phone || '', bio: user.bio || '', image_url: user.image_url || '',
                   website: user.website || '', opening_hours: user.opening_hours || '', address: user.address || '',
                   donor_type: user.donor_type || '' };
    if (org) ORG_FIELDS.forEach((k) => { base[`org_${k}`] = org[k] ?? ''; });
    setForm(base);
    setErrors({});
    setMessage(null);
    setEditing(true);
  }

  async function save(event) {
    event.preventDefault();
    const found = validateProfile(form, user.role, !!org);
    setErrors(found);
    if (Object.keys(found).length) {
      setMessage({ type: 'error', text: 'Please fix the highlighted boxes.' });
      focusFirst(found, 'pf');
      return;
    }
    setMessage(null);
    setBusy(true);
    try {
      const body = { name: form.name, bio: form.bio, website: form.website, opening_hours: form.opening_hours };
      if (!form.image_url.startsWith('/')) body.image_url = form.image_url;   // uploaded pictures are saved by the upload button
      body.phone = checkPhone(form.phone).value;
      if (user.role === 'DONOR') { body.address = form.address; if (form.donor_type.trim()) body.donor_type = form.donor_type; }
      await api('/api/profile', { method: 'PUT', body });
      if (user.role === 'NGO') {
        const orgBody = {};
        ORG_FIELDS.forEach((k) => {
          const v = form[`org_${k}`];
          if (v === '' || v == null) return;
          orgBody[k] = ['latitude', 'longitude', 'storage_capacity', 'required_quantity'].includes(k) ? number(v) : v;
        });
        setOrg(await api('/api/organization', { method: 'PUT', body: orgBody }));
      }
      await refresh();
      setEditing(false);
      setMessage({ type: 'success', text: 'Profile saved.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      const field = e.details?.field;
      if (field) setErrors((prev) => ({ ...prev, [field in form ? field : `org_${field}`]: e.message }));
    }
    setBusy(false);
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setForm((f) => ({ ...f, org_latitude: pos.coords.latitude.toFixed(6), org_longitude: pos.coords.longitude.toFixed(6) })); setErrors((prev) => ({ ...prev, org_latitude: '', org_longitude: '' })); },
      () => setMessage({ type: 'error', text: 'Could not read your location. Please type it in.' }),
    );
  }

  const role = user.role;
  const displayName = role === 'NGO' && org ? org.org_name : user.name;
  const address = role === 'NGO' ? org?.address : user.address;
  const verified = role === 'NGO' ? org?.verification_status : null;
  const series = (name) => stats?.trend?.series?.find((s) => s.name === name)?.values || [];

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* header */}
      <section className="card overflow-hidden p-0">
        <div className="relative">
          <Photo src={user.image_url || coverUrl(DEFAULT_COVER[role])} alt="" className="h-40 w-full sm:h-56" width={1200} />
          <PhotoUpload kind="cover" overlay onMessage={setMessage} />
        </div>
        <div className="px-5 pb-6 sm:px-8">
          <div className="flex items-start justify-between gap-3">
            <div className="relative -mt-14 shrink-0 sm:-mt-16">
              <Avatar user={user} initialsOnly size="h-24 w-24 sm:h-28 sm:w-28" text="text-3xl" />
              <PhotoUpload kind="avatar" overlay onMessage={setMessage} />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3">
              {verified && <StatusBadge status={verified} />}
              <button className="btn-secondary" onClick={() => setChangingPassword(true)}><Icon name="lock" className="h-4 w-4" />Change password</button>
              <button className="btn-primary" onClick={startEditing}><Icon name="edit" className="h-4 w-4" />Edit profile</button>
            </div>
          </div>
          <div className="mt-4 min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 break-words text-3xl font-black leading-tight sm:text-4xl">{displayName}
              {verified === 'VERIFIED' && <Icon name="shield" className="h-6 w-6 shrink-0 text-moss" />}
            </h1>
            <p className="mt-1 text-sm text-olive/70">
              {ROLE_TITLE[role]}{role === 'DONOR' && user.donor_type ? ` · ${user.donor_type}` : ''}
              {user.created_at && ` · Member since ${new Date(user.created_at).toLocaleDateString('en-PK', { month: 'short', year: 'numeric' })}`}
            </p>
          </div>
        </div>
      </section>

      {message && !editing && <Message type={message.type}>{message.text}</Message>}
      {changingPassword && <ChangePassword onClose={() => setChangingPassword(false)} />}
      {role === 'NGO' && verified && verified !== 'VERIFIED' && (
        <Message type="info">Your organization is {verified.toLowerCase()}. You can request food once an administrator verifies it.</Message>
      )}

      {editing && (
        <Modal title="Edit profile" onClose={() => setEditing(false)} size="max-w-3xl">
        <form onSubmit={save} noValidate className="space-y-10">
          {message && <Message type={message.type}>{message.text}</Message>}
          <div className="space-y-5">
          <h3 className="font-display text-lg font-extrabold">Basic details</h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="pf-name" label={role === 'DONOR' ? 'Restaurant name' : role === 'NGO' ? 'Contact person' : 'Name'} required error={errors.name}>
              <input {...p('name')} value={form.name} onChange={set('name')} onBlur={blur('name')} maxLength={100} />
            </Field>
            <Field id="pf-phone" label="Phone" required error={errors.phone} hint="For example 0300 1234567">
              <input {...p('phone')} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={form.phone} placeholder="0300 1234567"
                     onChange={set('phone', sanitizePhone)}
                     onBlur={() => { const r = checkPhone(form.phone); if (!r.error && r.value) setForm((f) => ({ ...f, phone: r.value })); else recheck(form, ['phone']); }} />
            </Field>
            {role === 'DONOR' && <>
              <Field id="pf-donor_type" label="Type of business" error={errors.donor_type}>
                <select {...p('donor_type')} value={form.donor_type} onChange={set('donor_type')}>
                  {!DONOR_TYPES.some(([k]) => k === form.donor_type) && <option value={form.donor_type}>{form.donor_type || 'Choose a type'}</option>}
                  {DONOR_TYPES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </Field>
              <Field id="pf-opening_hours" label="Opening hours" optional error={errors.opening_hours}>
                <input {...p('opening_hours')} value={form.opening_hours} onChange={set('opening_hours')} onBlur={blur('opening_hours')} maxLength={100} placeholder="Mon - Sun: 9 AM - 11 PM" />
              </Field>
              <Field id="pf-address" label="Address" optional error={errors.address} className="sm:col-span-2">
                <input {...p('address')} value={form.address} onChange={set('address')} onBlur={blur('address')} maxLength={250} />
              </Field>
            </>}
            {role === 'NGO' && (
              <Field id="pf-opening_hours" label="Office hours" optional error={errors.opening_hours}>
                <input {...p('opening_hours')} value={form.opening_hours} onChange={set('opening_hours')} onBlur={blur('opening_hours')} maxLength={100} placeholder="Mon - Fri: 9 AM - 5 PM" />
              </Field>
            )}
            {role !== 'ADMIN' && (
              <Field id="pf-website" label="Website" optional error={errors.website}>
                <input {...p('website')} type="url" inputMode="url" value={form.website} onChange={set('website')} onBlur={blur('website')} maxLength={150} placeholder="https://" />
              </Field>
            )}
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pf-bio">{role === 'NGO' ? 'Our mission' : 'About'} <span className="text-olive/50">({(form.bio || '').length}/500)</span></label>
              <textarea {...p('bio', 'min-h-[7rem]')} maxLength={500} value={form.bio} onChange={set('bio')} onBlur={blur('bio')} />
              {errors.bio && <p id="pf-bio-error" role="alert" className="mt-1.5 text-xs font-semibold text-coral">{errors.bio}</p>}
            </div>
          </div>
          </div>

          {role === 'NGO' && (
            <div className="grid gap-5 border-t border-olive/10 pt-8 sm:grid-cols-2">
              <h3 className="font-display text-lg font-extrabold sm:col-span-2">Organization details</h3>
              <Field id="pf-org_org_name" label="Organization name" required error={errors.org_org_name}>
                <input {...p('org_org_name')} value={form.org_org_name} onChange={set('org_org_name')} onBlur={blur('org_org_name')} maxLength={150} />
              </Field>
              <Field id="pf-org_registration_no" label="Registration number" optional error={errors.org_registration_no}>
                <input {...p('org_registration_no')} value={form.org_registration_no} onChange={set('org_registration_no')} onBlur={blur('org_registration_no')} maxLength={50} />
              </Field>
              <Field id="pf-org_address" label="Address" error={errors.org_address} className="sm:col-span-2">
                <input {...p('org_address')} value={form.org_address} onChange={set('org_address')} onBlur={blur('org_address')} maxLength={250} />
              </Field>
              <Field id="pf-org_latitude" label="Latitude" optional error={errors.org_latitude}>
                <input {...p('org_latitude')} inputMode="decimal" value={form.org_latitude} onChange={set('org_latitude', sanitizeDecimal)} onBlur={blur('org_latitude')} />
              </Field>
              <Field id="pf-org_longitude" label="Longitude" optional error={errors.org_longitude}>
                <input {...p('org_longitude')} inputMode="decimal" value={form.org_longitude} onChange={set('org_longitude', sanitizeDecimal)} onBlur={blur('org_longitude')} />
              </Field>
              <Field id="pf-org_storage_capacity" label="Storage capacity (boxes)" error={errors.org_storage_capacity}>
                <input {...p('org_storage_capacity')} inputMode="numeric" value={form.org_storage_capacity} onKeyDown={blockNonInteger} onChange={set('org_storage_capacity', sanitizeInt)} onBlur={blur('org_storage_capacity')} />
              </Field>
              <Field id="pf-org_required_quantity" label="Usual required quantity" optional error={errors.org_required_quantity}>
                <input {...p('org_required_quantity')} inputMode="numeric" value={form.org_required_quantity} onKeyDown={blockNonInteger} onChange={set('org_required_quantity', sanitizeInt)} onBlur={blur('org_required_quantity')} />
              </Field>
              <Field id="pf-org_category_prefs" label="Food categories you accept" optional className="sm:col-span-2">
                <CategoryPicker value={form.org_category_prefs} onChange={(v) => setForm((f) => ({ ...f, org_category_prefs: v }))} />
              </Field>
              <div className="sm:col-span-2"><button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button></div>
            </div>
          )}

          <div className="space-y-8 border-t border-olive/10 pt-8">
            <h3 className="font-display text-lg font-extrabold">Photos</h3>
            <div>
              <label className="label">Profile picture</label>
              <PhotoUpload kind="avatar" onMessage={setMessage} />
            </div>
            <div>
              <label className="label">Cover photo</label>
              <PhotoUpload kind="cover" onMessage={setMessage} />
              <p className="mb-2 mt-4 text-sm text-olive/70">...or pick one of our photos:</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {COVER_CHOICES.map(([key, label]) => {
                  const url = coverUrl(key);
                  const on = form.image_url === url;
                  return (
                    <button type="button" key={key} onClick={() => setForm((f) => ({ ...f, image_url: url }))}
                            className={`overflow-hidden rounded-xl border-2 text-xs font-semibold transition hover:-translate-y-0.5 ${on ? 'border-terracotta' : 'border-transparent'}`} aria-pressed={on}>
                      <Photo name={key} alt={label} className="h-16 w-full" width={240} />
                      <span className="block bg-paper/80 py-1">{label}</span>
                    </button>
                  );
                })}
              </div>
              <input {...p('image_url', 'mt-3')} value={form.image_url.startsWith('/') ? '' : form.image_url} onChange={set('image_url')} onBlur={blur('image_url')} maxLength={300} placeholder="...or paste the address of a photo online (https://...)" />
              {errors.image_url && <p id="pf-image_url-error" role="alert" className="mt-1.5 text-xs font-semibold text-coral">{errors.image_url}</p>}
              <p className="mt-1 text-xs text-olive/60">Choosing one of our photos or pasting an address takes effect when you press Save profile.</p>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-olive/10 pt-6">
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save profile'}</button>
          </div>
        </form>
        </Modal>
      )}

      <div className="grid gap-6 sm:gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6 sm:space-y-8">
          <Panel title="About" icon="user" className="bg-lavender/60">
            <p className="text-sm">{user.bio || <span className="text-olive/60">No description yet. Click Edit profile to add one.</span>}</p>
            <ul className="mt-5 space-y-3.5">
              <Detail icon="pin">{address}</Detail>
              <Detail icon="phone">{user.phone}</Detail>
              <Detail icon="mail">{user.email}</Detail>
              <Detail icon="clock">{user.opening_hours}</Detail>
              <Detail icon="globe">{user.website && <a href={user.website} target="_blank" rel="noopener noreferrer" className="text-terracotta hover:underline">{user.website.replace(/^https?:\/\//, '')}</a>}</Detail>
            </ul>
          </Panel>
          {role === 'NGO' && org && (
            <Panel title="Organization" icon="store" className="bg-peach/50">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-olive/60">Registration no.</dt><dd className="font-medium">{org.registration_no || '-'}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-olive/60">Storage capacity</dt><dd className="font-medium">{org.storage_capacity ?? '-'} boxes</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-olive/60">Usual need</dt><dd className="font-medium">{org.required_quantity ?? '-'} boxes</dd></div>
              </dl>
              {org.category_prefs && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {org.category_prefs.split(',').map((c) => c.trim()).filter(Boolean).map((c) => <span key={c} className="rounded-full bg-lavender/60 px-2.5 py-0.5 text-xs font-semibold">{c}</span>)}
                </div>
              )}
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6 sm:space-y-8">
          {!stats ? <Empty>Loading your numbers...</Empty> : (
            <>
              {role === 'DONOR' && <>
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <StatTile icon="utensils" value={stats.boxes_donated} label="Boxes donated" tone="peach" />
                  <StatTile icon="check" value={stats.completed_donations} label="Completed donations" tone="pink" />
                  <StatTile icon="heart" value={stats.ngos_helped} label="NGOs helped" tone="lavender" />
                  <StatTile icon="leaf" value={stats.collection_rate == null ? '-' : `${stats.collection_rate}%`} label="Collection rate" tone="sage" />
                </div>
                <Panel title="Your giving, month by month" icon="chart"><AreaChart labels={stats.trend.labels} series={stats.trend.series} unit="boxes" caption="Boxes listed and collected per month" /></Panel>
              </>}
              {role === 'NGO' && <>
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <StatTile icon="box" value={stats.boxes_received ?? 0} label="Boxes received" tone="pink" spark={series('Received')} />
                  <StatTile icon="truck" value={stats.distributions ?? 0} label="Distributions" tone="lavender" />
                  <StatTile icon="heart" value={stats.donors_helped_by ?? 0} label="Restaurants supporting you" tone="peach" />
                  <StatTile icon="leaf" value={stats.success_rate == null ? '-' : `${stats.success_rate}%`} label="Request success rate" tone="sage" />
                </div>
                <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
                  <Panel title="Food received" icon="chart"><AreaChart labels={stats.trend.labels} series={stats.trend.series} unit="boxes" caption="Boxes requested and received per month" /></Panel>
                  <Panel title="Storage" icon="box"><div className="flex flex-col items-center gap-2">
                    <Ring value={stats.storage_capacity ? Math.round((stats.storage_used / stats.storage_capacity) * 100) : null} label="used" color="#55592A" />
                    <p className="text-xs text-olive/70">{stats.free_capacity} boxes free</p></div></Panel>
                </div>
              </>}
              {role === 'ADMIN' && <>
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <StatTile icon="users" value={stats.total_users} label="Users on the platform" tone="pink" />
                  <StatTile icon="shield" value={stats.verified_ngos ?? 0} label="Verified NGOs" tone="sage" />
                  <StatTile icon="clock" value={stats.pending_ngo_verifications} label="Awaiting verification" tone="peach" />
                  <StatTile icon="flag" value={stats.open_reports ?? 0} label="Open reports" tone="lavender" />
                </div>
                <Panel title="New sign-ups" icon="users"><BarChart labels={stats.growth.labels} series={stats.growth.series} unit="new" caption="New restaurants and NGOs per month" /></Panel>
              </>}

              {role !== 'ADMIN' && (
                <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
                  <Panel title={role === 'DONOR' ? 'Recent donations' : 'Recently received'} icon="truck">
                    {(stats.recent_donations || []).length === 0 ? <Empty>Completed pickups will appear here.</Empty> : (
                      <ul className="space-y-4">
                        {stats.recent_donations.slice(0, 3).map((d, i) => (
                          <FoodRow key={i} category={d.category} title={`${d.food_name} (${d.quantity} boxes)`}
                                   subtitle={role === 'DONOR' ? `to ${d.ngo_name}` : `from ${d.donor_name}`} right={timeAgo(d.date)} badge={<Pill tone="plum">Completed</Pill>} />
                        ))}
                      </ul>
                    )}
                  </Panel>
                  <Panel title="Food mix" icon="leaf"><Donut data={stats.categories || []} centerLabel="Boxes" /></Panel>
                </div>
              )}
              {role !== 'ADMIN' && <ReviewsPanel />}
              {role === 'ADMIN' && (
                <Panel title="Latest on the platform" icon="activity">
                  <ul className="divide-y divide-olive/15 text-sm">
                    {(stats.recent_activities || []).slice(0, 5).map((a, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{a.text}</span><span className="shrink-0 text-xs text-olive/60">{formatDate(a.when)}</span></li>)}
                  </ul>
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
