'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import { api } from '@/lib/api';

export default function HistoryPage() {
  const [rows, setRows] = useState([]);
  const [range, setRange] = useState({ start: '', end: '' });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (range.start) params.set('start', range.start);
    if (range.end) params.set('end', range.end);
    api(`/api/history?${params}`).then(setRows).catch((e) => setError(e.message));
  }, [range]);

  useEffect(() => { load(); }, [load]);

  return (
    <Guard>
      <h1 className="mb-4 text-4xl font-black">Donation history</h1>
      <Message>{error}</Message>
      <div className="my-3 flex flex-wrap items-end gap-3">
        <div><label className="label">From</label><input type="date" className="input" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} /></div>
        <div><label className="label">To</label><input type="date" className="input" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} /></div>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">Date</th><th className="th">Food</th><th className="th">Boxes</th><th className="th">Donor</th><th className="th">NGO</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {rows.length === 0 && <tr><td className="td text-olive/60" colSpan={5}>No completed donations in this period.</td></tr>}
            {rows.map((r, i) => (
              <tr key={i}><td className="td">{r.date}</td><td className="td">{r.food_name}</td><td className="td">{r.quantity}</td><td className="td">{r.donor_name}</td><td className="td">{r.ngo_name}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
