'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import StatusBadge from '@/components/StatusBadge';
import Icon from '@/components/Icons';
import ReasonDialog from '@/components/ReasonDialog';
import OrgReview from '@/components/OrgReview';
import { api, formatDate } from '@/lib/api';

const TABS = ['NGO verification', 'Users', 'Reports', 'Activity'];

export default function AdminPage() {
  const [tab, setTab] = useState(TABS[0]);
  const [orgs, setOrgs] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [activity, setActivity] = useState([]);
  const [message, setMessage] = useState(null);
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState(null);
  const [reviewing, setReviewing] = useState(null);   // the NGO whose details window is open

  // The dashboard's quick links open a tab directly, e.g. /admin?tab=Users
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (TABS.includes(wanted)) setTab(wanted);
  }, []);

  const load = useCallback(() => {
    const fail = (e) => setMessage({ type: 'error', text: e.message });
    api('/api/admin/organizations').then(setOrgs).catch(fail);
    api('/api/admin/users').then(setUsers).catch(fail);
    api('/api/admin/reports').then(setReports).catch(fail);
    api('/api/admin/activity').then(setActivity).catch(fail);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(call, success) {
    try {
      await call();
      setMessage({ type: 'success', text: success });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    load();
  }

  const verify = (org, decision) => run(
    () => api(`/api/admin/ngos/${org.org_id}/verify`, { method: 'PATCH', body: { decision } }),
    `${org.org_name} is now ${decision.toLowerCase()}.`);
  async function decide(org, decision) {
    await verify(org, decision);
    setReviewing(null);
  }
  const deactivate = (user) => confirm(`Deactivate ${user.name}?`) && run(
    () => api(`/api/admin/users/${user.user_id}/deactivate`, { method: 'PATCH' }), `${user.name} was deactivated.`);
  const removeListing = (report) => setRemoving(report);
  async function sendRemove(reason) {
    await api(`/api/admin/listings/${removing.listing_id}/remove`, { method: 'PATCH', body: { reason } });
    setRemoving(null);
    setMessage({ type: 'success', text: 'Listing removed.' });
    load();
  }

  const q = search.trim().toLowerCase();
  const shownOrgs = orgs.filter((o) => !q || [o.org_name, o.address, o.registration_no].some((v) => (v || '').toLowerCase().includes(q)));
  const shownUsers = users.filter((u) => !q || [u.name, u.email, u.role].some((v) => (v || '').toLowerCase().includes(q)));
  const pending = orgs.filter((o) => o.verification_status === 'UNVERIFIED').length;
  const openReports = reports.filter((r) => r.status === 'OPEN').length;

  return (
    <Guard roles={['ADMIN']}>
      <h1 className="mb-4 text-4xl font-black">Admin panel</h1>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button key={t} onClick={() => { setTab(t); setSearch(''); }} className={tab === t ? 'btn-primary' : 'btn-secondary'}>
              {t}
              {t === 'NGO verification' && pending > 0 && <span className="rounded-full bg-cream px-1.5 text-[11px] text-terracotta">{pending}</span>}
              {t === 'Reports' && openReports > 0 && <span className="rounded-full bg-cream px-1.5 text-[11px] text-terracotta">{openReports}</span>}
            </button>
          ))}
        </div>
        {(tab === 'NGO verification' || tab === 'Users') && (
          <div className="relative w-full sm:w-64">
            <Icon name="search" className="absolute left-3 top-2.5 h-4 w-4 text-olive/50" />
            <input className="input pl-9" placeholder={tab === 'Users' ? 'Search name, email or role' : 'Search organizations'} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
          </div>
        )}
      </div>
      {message && <Message type={message.type}>{message.text}</Message>}
      {removing && <ReasonDialog title="Remove this listing" intro={`"${removing.food_name}" will be taken down and its donor and any waiting NGOs will be told why.`}
        label="Reason for removing" initial={removing.reason || ''} confirmLabel="Remove listing" onCancel={() => setRemoving(null)} onSubmit={sendRemove} />}
      {reviewing && <OrgReview org={reviewing} onClose={() => setReviewing(null)} onDecide={decide} />}
      <div className="card mt-3 overflow-x-auto p-0">
        {tab === 'NGO verification' && (
          <table className="min-w-full divide-y divide-olive/15">
            <thead><tr><th className="th">Organization</th><th className="th">Registration</th><th className="th">Address</th><th className="th">Capacity</th><th className="th">Status</th><th className="th">Decision</th></tr></thead>
            <tbody className="divide-y divide-olive/15">
              {shownOrgs.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No organizations found.</td></tr>}
              {shownOrgs.map((o) => (
                <tr key={o.org_id} className="cursor-pointer transition hover:bg-olive/5" onClick={() => setReviewing(o)}>
                  <td className="td font-medium">
                    <button type="button" className="text-left underline decoration-olive/30 underline-offset-4 hover:decoration-terracotta"
                      onClick={(e) => { e.stopPropagation(); setReviewing(o); }} aria-label={`View details of ${o.org_name}`}>{o.org_name}</button>
                  </td><td className="td">{o.registration_no || '-'}</td>
                  <td className="td">{o.address || '-'}</td><td className="td">{o.storage_capacity ?? '-'}</td>
                  <td className="td"><StatusBadge status={o.verification_status} /></td>
                  <td className="td space-x-2" onClick={(e) => e.stopPropagation()}>
                    <button className="btn-secondary" onClick={() => setReviewing(o)}>Details</button>
                    <button className="btn-primary" disabled={o.verification_status === 'VERIFIED'} onClick={() => verify(o, 'VERIFIED')}>Verify</button>
                    <button className="btn-secondary" onClick={() => verify(o, 'REJECTED')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'Users' && (
          <table className="min-w-full divide-y divide-olive/15">
            <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Active</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-olive/15">
              {shownUsers.map((u) => (
                <tr key={u.user_id}>
                  <td className="td font-medium">{u.name}</td><td className="td">{u.email}</td><td className="td"><span className="rounded-full bg-lavender/50 px-2.5 py-0.5 text-xs font-semibold">{u.role === 'DONOR' ? 'RESTAURANT' : u.role}</span></td>
                  <td className="td">{u.is_active ? 'Yes' : 'No'}</td>
                  <td className="td">{u.role !== 'ADMIN' && u.is_active && <button className="btn-secondary" onClick={() => deactivate(u)}>Deactivate</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'Reports' && (
          <table className="min-w-full divide-y divide-olive/15">
            <thead><tr><th className="th">Listing</th><th className="th">Reported by</th><th className="th">Reason</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-olive/15">
              {reports.length === 0 && <tr><td className="td text-olive/60" colSpan={5}>No reported listings.</td></tr>}
              {reports.map((r) => (
                <tr key={r.report_id}>
                  <td className="td font-medium">{r.food_name}</td><td className="td">{r.reported_by}</td><td className="td">{r.reason}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                  <td className="td">{r.status === 'OPEN' && <button className="btn-danger" onClick={() => removeListing(r)}>Remove listing</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'Activity' && (
          <table className="min-w-full divide-y divide-olive/15">
            <thead><tr><th className="th">When</th><th className="th">NGO</th><th className="th">Food</th><th className="th">Boxes</th><th className="th">Status</th><th className="th">Pickup</th></tr></thead>
            <tbody className="divide-y divide-olive/15">
              {activity.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No donation activity yet.</td></tr>}
              {activity.map((a) => (
                <tr key={a.request_id}>
                  <td className="td">{formatDate(a.created_at)}</td><td className="td">{a.ngo.org_name}</td><td className="td">{a.listing.food_name}</td>
                  <td className="td">{a.requested_quantity}</td><td className="td"><StatusBadge status={a.status} /></td>
                  <td className="td">{a.pickup_status ? <StatusBadge status={a.pickup_status} /> : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Guard>
  );
}
