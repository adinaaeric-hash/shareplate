

'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import StatusBadge from '@/components/StatusBadge';
import Icon from '@/components/Icons';
import Pager, { usePaged } from '@/components/Pager';
import ReasonDialog from '@/components/ReasonDialog';
import OrgReview from '@/components/OrgReview';
import { Stars } from '@/components/Stars';
import TempPasswordDialog from '@/components/TempPasswordDialog';
import { api, formatDate } from '@/lib/api';
import { downloadCsv, toCsv } from '@/lib/csv';

const TABS = ['NGO verification', 'Users', 'Reports', 'Activity', 'Password resets', 'Audit log'];
const SEARCH_HINT = {
  'NGO verification': 'Search organizations', Users: 'Search name, email or role', Reports: 'Search reports',
  Activity: 'Search activity', 'Password resets': 'Search name or email', 'Audit log': 'Search the log',
};
const ACTION_NAMES = {
  NGO_VERIFIED: 'Verified an NGO', NGO_REJECTED: 'Rejected an NGO', LISTING_REMOVED: 'Removed a listing',
  USER_DEACTIVATED: 'Deactivated a user', REPORT_REVIEWED: 'Reviewed a pickup report',
  PASSWORD_RESET: 'Issued a temporary password', PASSWORD_RESET_DISMISSED: 'Dismissed a password request',
};
const role = (r) => (r === 'DONOR' ? 'Restaurant' : r === 'NGO' ? 'NGO' : r);
const matches = (q, values) => !q || values.some((v) => (v ?? '').toString().toLowerCase().includes(q));

export default function AdminPage() {
  const [tab, setTab] = useState(TABS[0]);
  const [orgs, setOrgs] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [pickupReports, setPickupReports] = useState([]);   // problems reported together with a rating
  const [activity, setActivity] = useState([]);
  const [resets, setResets] = useState([]);
  const [audit, setAudit] = useState([]);
  const [message, setMessage] = useState(null);
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState(null);
  const [reviewing, setReviewing] = useState(null);   // the NGO whose details window is open
  const [issued, setIssued] = useState(null);         // the temporary password to show once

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
    api('/api/admin/review-reports').then(setPickupReports).catch(fail);
    api('/api/admin/activity').then(setActivity).catch(fail);
    api('/api/admin/password-resets').then(setResets).catch(fail);
    api('/api/admin/audit-log').then(setAudit).catch(fail);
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
  const markReviewed = (report) => run(
    () => api(`/api/admin/review-reports/${report.review_id}/review`, { method: 'PATCH' }), 'Report marked as reviewed.');
  const deactivate = (user) => confirm(`Deactivate ${user.name}?`) && run(
    () => api(`/api/admin/users/${user.user_id}/deactivate`, { method: 'PATCH' }), `${user.name} was deactivated.`);
  async function issuePassword(item) {
    if (!confirm(`Issue a new temporary password for ${item.name}? Their old password will stop working.`)) return;
    try {
      setIssued(await api(`/api/admin/password-resets/${item.request_id}/issue`, { method: 'POST' }));
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    load();
  }
  const dismissReset = (item) => run(
    () => api(`/api/admin/password-resets/${item.request_id}/dismiss`, { method: 'PATCH' }), 'Request dismissed.');
  const removeListing = (report) => setRemoving(report);
  async function sendRemove(reason) {
    await api(`/api/admin/listings/${removing.listing_id}/remove`, { method: 'PATCH', body: { reason } });
    setRemoving(null);
    setMessage({ type: 'success', text: 'Listing removed.' });
    load();
  }

  const q = search.trim().toLowerCase();
  const shownOrgs = orgs.filter((o) => matches(q, [o.org_name, o.address, o.registration_no, o.verification_status]));
  const shownUsers = users.filter((u) => matches(q, [u.name, u.email, u.role === 'DONOR' ? 'restaurant' : u.role, u.phone]));
  const shownReports = reports.filter((r) => matches(q, [r.food_name, r.reported_by, r.reason, r.status]));
  const shownPickupReports = pickupReports.filter((r) => matches(q, [r.food_name, r.reviewer_name, r.reviewee_name, r.report_reason, r.report_status]));
  const shownActivity = activity.filter((a) => matches(q, [a.ngo.org_name, a.listing.food_name, a.status, a.pickup_status]));
  const shownResets = resets.filter((r) => matches(q, [r.name, r.contact_name, r.email, r.phone, r.status]));
  const shownAudit = audit.filter((e) => matches(q, [e.actor_name, ACTION_NAMES[e.action] || e.action, e.target, e.detail]));

  const orgsPage = usePaged(shownOrgs);
  const usersPage = usePaged(shownUsers);
  const reportsPage = usePaged(shownReports, 5);
  const pickupReportsPage = usePaged(shownPickupReports, 5);
  const activityPage = usePaged(shownActivity);
  const resetsPage = usePaged(shownResets);
  const auditPage = usePaged(shownAudit, 15);

  const pending = orgs.filter((o) => o.verification_status === 'UNVERIFIED').length;
  const openReports = reports.filter((r) => r.status === 'OPEN').length + pickupReports.filter((r) => r.report_status === 'OPEN').length;
  const openResets = resets.filter((r) => r.status === 'OPEN').length;
  const badge = { 'NGO verification': pending, Reports: openReports, 'Password resets': openResets };

  // what "Export CSV" saves on each tab (everything that matches the search, not just the page on screen)
  const exports = {
    'NGO verification': ['ngos', shownOrgs, [['Organization', (o) => o.org_name], ['Registration no', (o) => o.registration_no], ['Address', (o) => o.address],
      ['Storage capacity', (o) => o.storage_capacity], ['Status', (o) => o.verification_status], ['Contact', (o) => o.contact?.name], ['Email', (o) => o.contact?.email], ['Phone', (o) => o.contact?.phone]]],
    Users: ['users', shownUsers, [['Name', (u) => u.name], ['Email', (u) => u.email], ['Phone', (u) => u.phone], ['Role', (u) => role(u.role)], ['Active', (u) => (u.is_active ? 'Yes' : 'No')],
      ['Rating', (u) => u.rating?.average], ['Ratings received', (u) => u.rating?.count], ['Joined', (u) => u.created_at]]],
    Reports: ['reports', shownReports, [['Type', () => 'Listing report'], ['Food', (r) => r.food_name], ['Reported by', (r) => r.reported_by], ['Problem', (r) => r.reason], ['Status', (r) => r.status], ['Date', (r) => r.created_at]]],
    Activity: ['activity', shownActivity, [['Date', (a) => a.created_at], ['NGO', (a) => a.ngo.org_name], ['Food', (a) => a.listing.food_name], ['Boxes', (a) => a.requested_quantity], ['Status', (a) => a.status], ['Pickup', (a) => a.pickup_status]]],
    'Password resets': ['password-resets', shownResets, [['Requested', (r) => r.created_at], ['Name', (r) => r.name], ['Email', (r) => r.email], ['Phone', (r) => r.phone], ['Role', (r) => role(r.role)], ['Status', (r) => r.status], ['Handled', (r) => r.handled_at]]],
    'Audit log': ['audit-log', shownAudit, [['When', (e) => e.created_at], ['Admin', (e) => e.actor_name], ['Action', (e) => ACTION_NAMES[e.action] || e.action], ['Target', (e) => e.target], ['Detail', (e) => e.detail]]],
  };
  function exportCsv() {
    const [name, rows, columns] = exports[tab];
    let csv = toCsv(rows, columns);
    if (tab === 'Reports') {      // pickup problems go into the same file
      const extra = toCsv(shownPickupReports, [['Type', () => 'Pickup problem'], ['Food', (r) => r.food_name], ['Reported by', (r) => r.reviewer_name], ['Problem', (r) => r.report_reason],
        ['Status', (r) => r.report_status], ['Date', (r) => r.created_at], ['About', (r) => r.reviewee_name], ['Rating', (r) => r.rating]]);
      csv += `\r\n\r\n${extra}`;
    }
    downloadCsv(`shareplate-${name}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }
  const exportCount = tab === 'Reports' ? shownReports.length + shownPickupReports.length : (exports[tab]?.[1].length ?? 0);

  return (
    <Guard roles={['ADMIN']}>
      <h1 className="mb-4 text-4xl font-black">Admin panel</h1>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button key={t} onClick={() => { setTab(t); setSearch(''); }} className={tab === t ? 'btn-primary' : 'btn-secondary'}>
              {t}
              {badge[t] > 0 && <span className="rounded-full bg-cream px-1.5 text-[11px] text-terracotta">{badge[t]}</span>}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Icon name="search" className="absolute left-3 top-2.5 h-4 w-4 text-olive/50" />
            <input className="input pl-9" placeholder={SEARCH_HINT[tab]} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
          </div>
          <button type="button" className="btn-secondary" onClick={exportCsv} disabled={exportCount === 0} title="Download what is listed here as a spreadsheet file">Export CSV</button>
        </div>
      </div>
      {message && <Message type={message.type}>{message.text}</Message>}
      {removing && <ReasonDialog title="Remove this listing" intro={`"${removing.food_name}" will be taken down and its donor and any waiting NGOs will be told why.`}
        label="Reason for removing" initial={removing.reason || ''} confirmLabel="Remove listing" onCancel={() => setRemoving(null)} onSubmit={sendRemove} />}
      {reviewing && <OrgReview org={reviewing} onClose={() => setReviewing(null)} onDecide={decide} />}
      {issued && <TempPasswordDialog result={issued} onClose={() => setIssued(null)} />}
      <div className={tab === 'Reports' ? 'mt-3 space-y-5' : 'card mt-3 overflow-x-auto p-0'}>
        {tab === 'NGO verification' && (
          <>
            <table className="min-w-full divide-y divide-olive/15">
              <thead><tr><th className="th">Organization</th><th className="th">Registration</th><th className="th">Address</th><th className="th">Capacity</th><th className="th">Status</th><th className="th">Decision</th></tr></thead>
              <tbody className="divide-y divide-olive/15">
                {shownOrgs.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No organizations found.</td></tr>}
                {orgsPage.rows.map((o) => (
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
            <Pager paged={orgsPage} />
          </>
        )}
        {tab === 'Users' && (
          <>
            <table className="min-w-full divide-y divide-olive/15">
              <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Active</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-olive/15">
                {shownUsers.length === 0 && <tr><td className="td text-olive/60" colSpan={5}>No users found.</td></tr>}
                {usersPage.rows.map((u) => (
                  <tr key={u.user_id}>
                    <td className="td font-medium">{u.name}</td><td className="td">{u.email}</td><td className="td"><span className="rounded-full bg-lavender/50 px-2.5 py-0.5 text-xs font-semibold">{u.role === 'DONOR' ? 'RESTAURANT' : u.role}</span></td>
                    <td className="td">{u.is_active ? 'Yes' : 'No'}</td>
                    <td className="td">{u.role !== 'ADMIN' && u.is_active && <button className="btn-secondary" onClick={() => deactivate(u)}>Deactivate</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager paged={usersPage} />
          </>
        )}
        {tab === 'Reports' && (
          <>
            <section className="card overflow-hidden p-0">
              <div className="flex items-center justify-between gap-3 border-b border-olive/15 bg-olive/5 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-olive/80">Reported listings</h2>
                  <p className="text-xs text-olive/60">NGOs flagged these food listings.</p>
                </div>
                <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-olive">{shownReports.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] divide-y divide-olive/15">
                  <thead><tr><th className="th">Listing</th><th className="th">Reported by</th><th className="th w-1/3">Reason</th><th className="th">Status</th><th className="th text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-olive/15">
                    {shownReports.length === 0 && <tr><td className="td py-8 text-center text-olive/60" colSpan={5}>No reported listings.</td></tr>}
                    {reportsPage.rows.map((r) => (
                      <tr key={r.report_id}>
                        <td className="td font-medium">{r.food_name}</td><td className="td">{r.reported_by}</td><td className="td">{r.reason}</td>
                        <td className="td"><StatusBadge status={r.status} /></td>
                        <td className="td text-right">{r.status === 'OPEN' && <button className="btn-danger" onClick={() => removeListing(r)}>Remove listing</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager paged={reportsPage} />
            </section>

            <section className="card overflow-hidden p-0">
              <div className="flex items-center justify-between gap-3 border-b border-olive/15 bg-olive/5 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-olive/80">Problems reported after pickups</h2>
                  <p className="text-xs text-olive/60">Reports sent with a star rating after food was collected.</p>
                </div>
                <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-olive">{shownPickupReports.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[56rem] divide-y divide-olive/15">
                  <thead><tr><th className="th">Food</th><th className="th">Reported by</th><th className="th">About</th><th className="th w-1/3">Problem</th><th className="th">Rating</th><th className="th">Status</th><th className="th text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-olive/15">
                    {shownPickupReports.length === 0 && <tr><td className="td py-8 text-center text-olive/60" colSpan={7}>No problems reported after pickups.</td></tr>}
                    {pickupReportsPage.rows.map((r) => (
                      <tr key={r.review_id}>
                        <td className="td font-medium">{r.food_name}</td>
                        <td className="td">{r.reviewer_name}<div className="text-xs text-olive/60">{role(r.reviewer_role)} · {formatDate(r.created_at)}</div></td>
                        <td className="td">{r.reviewee_name}<div className="text-xs text-olive/60">{role(r.reviewee_role)}</div></td>
                        <td className="td">{r.report_reason}{r.comment && <div className="mt-1 text-xs text-olive/60">Comment: {r.comment}</div>}</td>
                        <td className="td"><Stars value={r.rating} /></td>
                        <td className="td"><StatusBadge status={r.report_status} /></td>
                        <td className="td text-right">{r.report_status === 'OPEN' && <button className="btn-primary" onClick={() => markReviewed(r)}>Mark reviewed</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager paged={pickupReportsPage} />
            </section>
          </>
        )}
        {tab === 'Activity' && (
          <>
            <table className="min-w-full divide-y divide-olive/15">
              <thead><tr><th className="th">When</th><th className="th">NGO</th><th className="th">Food</th><th className="th">Boxes</th><th className="th">Status</th><th className="th">Pickup</th></tr></thead>
              <tbody className="divide-y divide-olive/15">
                {shownActivity.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No donation activity found.</td></tr>}
                {activityPage.rows.map((a) => (
                  <tr key={a.request_id}>
                    <td className="td">{formatDate(a.created_at)}</td><td className="td">{a.ngo.org_name}</td><td className="td">{a.listing.food_name}</td>
                    <td className="td">{a.requested_quantity}</td><td className="td"><StatusBadge status={a.status} /></td>
                    <td className="td">{a.pickup_status ? <StatusBadge status={a.pickup_status} /> : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager paged={activityPage} />
          </>
        )}
        {tab === 'Password resets' && (
          <>
            <p className="border-b border-olive/15 bg-olive/5 px-4 py-3 text-xs text-olive/70">
              People who forgot their password ask for help on the login page. Issue a temporary password, then give it to them yourself (for example by phone).
            </p>
            <table className="min-w-full divide-y divide-olive/15">
              <thead><tr><th className="th">Requested</th><th className="th">Account</th><th className="th">Email</th><th className="th">Phone</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-olive/15">
                {shownResets.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No password requests.</td></tr>}
                {resetsPage.rows.map((r) => (
                  <tr key={r.request_id}>
                    <td className="td">{formatDate(r.created_at)}</td>
                    <td className="td font-medium">{r.name}<div className="text-xs font-normal text-olive/60">{role(r.role)}{r.contact_name !== r.name ? ` · ${r.contact_name}` : ''}</div></td>
                    <td className="td">{r.email}</td><td className="td">{r.phone || '-'}</td>
                    <td className="td"><StatusBadge status={r.status} /></td>
                    <td className="td space-x-2">
                      {r.status === 'OPEN' && <>
                        <button className="btn-primary" onClick={() => issuePassword(r)}>Issue temporary password</button>
                        <button className="btn-secondary" onClick={() => dismissReset(r)}>Dismiss</button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager paged={resetsPage} />
          </>
        )}
        {tab === 'Audit log' && (
          <>
            <table className="min-w-full divide-y divide-olive/15">
              <thead><tr><th className="th">When</th><th className="th">Admin</th><th className="th">Action</th><th className="th">Target</th><th className="th">Detail</th></tr></thead>
              <tbody className="divide-y divide-olive/15">
                {shownAudit.length === 0 && <tr><td className="td text-olive/60" colSpan={5}>Nothing has been logged yet.</td></tr>}
                {auditPage.rows.map((e) => (
                  <tr key={e.log_id}>
                    <td className="td whitespace-nowrap">{formatDate(e.created_at)}</td><td className="td">{e.actor_name}</td>
                    <td className="td font-medium">{ACTION_NAMES[e.action] || e.action}</td><td className="td">{e.target || '-'}</td><td className="td max-w-xs">{e.detail || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager paged={auditPage} />
          </>
        )}
      </div>
    </Guard>
  );
}