'use client';

import Modal from '@/components/Modal';
import StatusBadge from '@/components/StatusBadge';
import { formatDate } from '@/lib/api';

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-3 gap-3 border-b border-olive/10 py-2.5 text-sm last:border-0">
      <dt className="font-semibold text-olive/70">{label}</dt>
      <dd className="col-span-2 break-words text-olive">{children || <span className="text-olive/40">Not provided</span>}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mb-5">
      <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-terracotta">{title}</h3>
      <dl className="rounded-2xl bg-paper px-4">{children}</dl>
    </section>
  );
}

// Things an administrator should look at before trusting an organization
function checks(o) {
  const c = o.contact || {};
  return [
    { ok: !!o.registration_no, text: 'Registration number' },
    { ok: !!o.address && o.address.length >= 5, text: 'Address' },
    { ok: !!c.phone, text: 'Phone number' },
    { ok: o.latitude != null && o.longitude != null, text: 'Location (coordinates)' },
    { ok: (o.storage_capacity || 0) > 0, text: 'Storage capacity' },
    { ok: !!c.website, text: 'Website (optional)', optional: true },
  ];
}

// The window an administrator sees after clicking an NGO: everything it entered, then Verify / Reject.
export default function OrgReview({ org, onClose, onDecide }) {
  const c = org.contact || {};
  const list = checks(org);
  const map = org.latitude != null && org.longitude != null ? `https://www.google.com/maps?q=${org.latitude},${org.longitude}` : null;
  return (
    <Modal title={org.org_name} onClose={onClose} size="max-w-xl">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <StatusBadge status={org.verification_status} />
        {c.created_at && <span className="text-sm text-olive/70">Signed up {formatDate(c.created_at)}</span>}
        {c.is_active === false && <span className="rounded-full bg-coral/20 px-2.5 py-0.5 text-xs font-semibold text-coral">Account deactivated</span>}
      </div>

      <Section title="Organization">
        <Row label="Name">{org.org_name}</Row>
        <Row label="Registration no.">{org.registration_no}</Row>
        <Row label="Address">{org.address}</Row>
        <Row label="Location">{map && <a className="underline" href={map} target="_blank" rel="noreferrer">{org.latitude}, {org.longitude} (open map)</a>}</Row>
        <Row label="Storage capacity">{org.storage_capacity != null ? `${org.storage_capacity} boxes` : ''}</Row>
        <Row label="Boxes needed">{org.required_quantity != null ? `${org.required_quantity} boxes` : ''}</Row>
        <Row label="Food they want">{org.category_prefs}</Row>
      </Section>

      <Section title="Contact person">
        <Row label="Name">{c.name}</Row>
        <Row label="Email">{c.email && <a className="underline" href={`mailto:${c.email}`}>{c.email}</a>}</Row>
        <Row label="Phone">{c.phone && <a className="underline" href={`tel:${c.phone}`}>{c.phone}</a>}</Row>
        <Row label="Website">{c.website && <a className="underline" href={c.website} target="_blank" rel="noreferrer">{c.website}</a>}</Row>
        <Row label="Opening hours">{c.opening_hours}</Row>
        <Row label="About">{c.bio}</Row>
      </Section>

      <Section title="Quick checklist">
        {list.map((i) => (
          <div key={i.text} className="flex items-center gap-2 border-b border-olive/10 py-2 text-sm last:border-0">
            <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-cream ${i.ok ? 'bg-moss' : i.optional ? 'bg-olive/30' : 'bg-coral'}`}>{i.ok ? '✓' : '!'}</span>
            <span className={i.ok || i.optional ? 'text-olive' : 'font-semibold text-coral'}>{i.text}{i.ok ? ' provided' : i.optional ? ' not provided' : ' is missing'}</span>
          </div>
        ))}
      </Section>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
        <button type="button" className="btn-secondary" onClick={() => onDecide(org, 'REJECTED')} disabled={org.verification_status === 'REJECTED'}>Reject</button>
        <button type="button" className="btn-primary" onClick={() => onDecide(org, 'VERIFIED')} disabled={org.verification_status === 'VERIFIED'}>Verify</button>
      </div>
    </Modal>
  );
}
