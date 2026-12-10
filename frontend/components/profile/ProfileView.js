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
import Modal from '@/components/Modal';
import { Empty, FoodRow, Panel, Pill, StatTile, timeAgo } from '@/components/dashboard/ui';
import { api, formatDate } from '@/lib/api';
import { COVER_CHOICES, coverUrl } from '@/lib/images';

const DEFAULT_COVER = { DONOR: 'restaurant', NGO: 'volunteers', ADMIN: 'distribution' };
const ROLE_TITLE = { DONOR: 'Restaurant Partner', NGO: 'NGO Partner', ADMIN: 'Administrator' };
const ORG_FIELDS = ['org_name', 'registration_no', 'address', 'latitude', 'longitude', 'storage_capacity', 'required_quantity', 'category_prefs'];
const number = (v) => (v === '' || v == null ? null : Number(v));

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
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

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
    setMessage(null);
    setEditing(true);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const body = { name: form.name, bio: form.bio, website: form.website, opening_hours: form.opening_hours };
      if (!form.image_url.startsWith('/')) body.image_url = form.image_url;   // uploaded pictures are saved by the upload button
      if (form.phone.trim()) body.phone = form.phone;           // the server does not accept an empty phone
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
    }
    setBusy(false);
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setForm((f) => ({ ...f, org_latitude: pos.coords.latitude.toFixed(6), org_longitude: pos.coords.longitude.toFixed(6) })),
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
        <form onSubmit={save} className="space-y-10">
          {message && <Message type={message.type}>{message.text}</Message>}
          <div className="space-y-5">
          <h3 className="font-display text-lg font-extrabold">Basic details</h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className="label">{role === 'DONOR' ? 'Restaurant name' : role === 'NGO' ? 'Contact person' : 'Name'}</label><input className="input" value={form.name} onChange={set('name')} required /></div>
            <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set('phone')} placeholder="+92 300 1234567" /></div>
            {role === 'DONOR' && <>
              <div><label className="label">Type of business</label><input className="input" value={form.donor_type} onChange={set('donor_type')} placeholder="Restaurant, Bakery, Hotel..." /></div>
              <div><label className="label">Opening hours</label><input className="input" value={form.opening_hours} onChange={set('opening_hours')} placeholder="Mon - Sun: 9 AM - 11 PM" /></div>
              <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={form.address} onChange={set('address')} /></div>
            </>}
            {role === 'NGO' && <div><label className="label">Office hours</label><input className="input" value={form.opening_hours} onChange={set('opening_hours')} placeholder="Mon - Fri: 9 AM - 5 PM" /></div>}
            {role !== 'ADMIN' && <div><label className="label">Website</label><input className="input" value={form.website} onChange={set('website')} placeholder="https://" /></div>}
            <div className="sm:col-span-2">
              <label className="label">{role === 'NGO' ? 'Our mission' : 'About'} <span className="text-olive/50">({(form.bio || '').length}/500)</span></label>
              <textarea className="input min-h-[7rem]" maxLength={500} value={form.bio} onChange={set('bio')} />
            </div>
          </div>
          </div>

          {role === 'NGO' && (
            <div className="grid gap-5 border-t border-olive/10 pt-8 sm:grid-cols-2">
              <h3 className="font-display text-lg font-extrabold sm:col-span-2">Organization details</h3>
              <div><label className="label">Organization name</label><input className="input" value={form.org_org_name} onChange={set('org_org_name')} /></div>
              <div><label className="label">Registration number</label><input className="input" value={form.org_registration_no} onChange={set('org_registration_no')} /></div>
              <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={form.org_address} onChange={set('org_address')} /></div>
              <div><label className="label">Latitude</label><input className="input" value={form.org_latitude} onChange={set('org_latitude')} /></div>
              <div><label className="label">Longitude</label><input className="input" value={form.org_longitude} onChange={set('org_longitude')} /></div>
              <div><label className="label">Storage capacity (boxes)</label><input type="number" min="1" className="input" value={form.org_storage_capacity} onChange={set('org_storage_capacity')} /></div>
              <div><label className="label">Usual required quantity</label><input type="number" min="1" className="input" value={form.org_required_quantity} onChange={set('org_required_quantity')} /></div>
              <div className="sm:col-span-2"><label className="label">Food categories you accept (comma separated)</label><input className="input" value={form.org_category_prefs} onChange={set('org_category_prefs')} placeholder="Bakery, Meals" /></div>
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
              <input className="input mt-3" value={form.image_url.startsWith('/') ? '' : form.image_url} onChange={set('image_url')} placeholder="...or paste the address of a photo online (https://...)" />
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
