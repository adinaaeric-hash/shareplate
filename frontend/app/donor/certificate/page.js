'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Guard, { Message } from '@/components/Guard';
import { api } from '@/lib/api';
import { certificateHtml } from '@/lib/certificate';

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });

export default function CertificatePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => { api('/api/dashboard').then((d) => setStats(d.role_data)).catch((e) => setMessage({ type: 'error', text: e.message })); }, []);

  const donations = stats?.completed_donations ?? 0;
  const info = { name: user?.name || '', boxes: stats?.boxes_donated ?? 0, meals: stats?.meals_provided ?? 0, ngos: stats?.ngos_helped ?? 0, donations, date: today() };

  function download() {
    const win = window.open('', '_blank');
    if (!win) { setMessage({ type: 'error', text: 'Your browser blocked the new window. Allow pop-ups for this site and try again.' }); return; }
    win.document.write(certificateHtml(info));
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);      // choose "Save as PDF" in the print window
  }

  return (
    <Guard roles={['DONOR']}>
      <h1 className="mb-1 text-4xl font-black">Impact certificate</h1>
      <p className="mb-4 text-sm text-olive/70">A certificate with your real numbers, ready to print or save as a PDF.</p>
      {message && <Message type={message.type}>{message.text}</Message>}
      {stats && donations === 0 && <Message type="info">Your certificate is ready after your first completed donation. Mark a pickup as collected and come back.</Message>}
      <div className="mt-3 rounded-3xl border-4 border-double border-terracotta/70 bg-paper p-6 text-center sm:p-10" aria-label="Certificate preview">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-terracotta">SharePlate</p>
        <h2 className="mt-2 font-display text-3xl font-black sm:text-4xl">Certificate of Impact</h2>
        <p className="mt-4 text-olive/80">Proudly presented to</p>
        <p className="my-2 inline-block border-b-2 border-terracotta px-6 font-display text-3xl italic sm:text-4xl">{info.name}</p>
        <p className="text-olive/80">for sharing surplus food with people who need it.</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[['Meals provided', info.meals], ['Boxes donated', info.boxes], ['Completed donations', info.donations], ['NGOs helped', info.ngos]].map(([label, value]) => (
            <div key={label}><dd className="font-display text-4xl font-black text-terracotta">{value}</dd><dt className="text-xs font-semibold uppercase tracking-wider text-olive/70">{label}</dt></div>
          ))}
        </dl>
        <p className="mt-6 text-sm text-olive/60">{info.date}</p>
      </div>
      <div className="mt-4"><button className="btn-primary" onClick={download} disabled={!stats || donations === 0}>Download as PDF / Print</button></div>
    </Guard>
  );
}
