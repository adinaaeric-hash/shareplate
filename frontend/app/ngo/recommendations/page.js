'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import Photo from '@/components/Photo';
import RequestBox from '@/components/RequestBox';
import { photoKeyForCategory } from '@/lib/images';
import { api, formatDate } from '@/lib/api';

function ScoreBadge({ score }) {
  const color = score >= 75 ? 'bg-moss' : score >= 50 ? 'bg-mustard' : 'bg-coral';
  return <span className={`rounded-full px-3 py-1 text-sm font-bold text-cream ${color}`}>Match {score}</span>;
}

export default function RecommendationsPage() {
  const [matches, setMatches] = useState([]);
  const [strategy, setStrategy] = useState('weighted');
  const [message, setMessage] = useState(null);

  const load = useCallback(() => {
    api(`/api/matches?strategy=${strategy}`).then(setMatches).catch((e) => setMessage({ type: 'error', text: e.message }));
  }, [strategy]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <Guard roles={['NGO']}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-4xl font-black">Recommended donations</h1>
        <select className="input w-auto" value={strategy} onChange={(e) => setStrategy(e.target.value)}>
          <option value="weighted">Best overall match</option>
          <option value="urgency">Most urgent first</option>
        </select>
      </div>
      <p className="mb-3 text-sm text-olive/60">Ranked using distance, time left, quantity and your storage capacity. Only food you can accept is shown.</p>
      {message && <Message type={message.type}>{message.text}</Message>}
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {matches.length === 0 && <p className="text-olive/60">No matching food right now. Check that your organization is verified and your profile has a location.</p>}
        {matches.map((m) => (
          <div key={m.listing_id} className="card space-y-3 overflow-hidden">
            <Photo src={m.image_url || undefined} name={photoKeyForCategory(m.category)} alt={m.category} className="-mx-5 -mt-5 mb-1 block h-36 w-[calc(100%+2.5rem)] max-w-none" width={700} />
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-semibold">{m.food_name}</h3>
                <p className="text-sm text-olive/60">{m.category} - from {m.donor_name}</p>
              </div>
              <ScoreBadge score={m.match_score} />
            </div>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              <div><dt className="text-olive/60">Available</dt><dd className="font-medium">{m.available_quantity} boxes</dd></div>
              <div><dt className="text-olive/60">Distance</dt><dd className="font-medium">{m.distance_km === null ? 'Unknown' : `${m.distance_km} km`}</dd></div>
              <div><dt className="text-olive/60">Time left</dt><dd className="font-medium">{m.hours_left} h</dd></div>
            </dl>
            <p className="text-xs text-olive/60">Pickup: {m.pickup_address || '-'} - expires {formatDate(m.expires_at)}</p>
            <RequestBox listing={m} onDone={load} onMessage={setMessage} />
          </div>
        ))}
      </div>
    </Guard>
  );
}
