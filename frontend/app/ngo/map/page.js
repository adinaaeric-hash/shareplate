'use client';

import { useEffect, useMemo, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import ListingMap from '@/components/ListingMap';
import SafetyBadges from '@/components/SafetyBadges';
import { RatingBadge } from '@/components/Stars';
import { api, formatDate } from '@/lib/api';

export default function NgoMapPage() {
  const [listings, setListings] = useState([]);
  const [org, setOrg] = useState(null);
  const [message, setMessage] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api('/api/listings?sort_by=distance').then((d) => { setListings(d); setLoaded(true); }).catch((e) => setMessage({ type: 'error', text: e.message }));
    api('/api/organization').then(setOrg).catch(() => {});
  }, []);

  const placed = useMemo(() => listings.filter((l) => l.latitude != null && l.longitude != null), [listings]);
  const unplaced = listings.length - placed.length;
  const origin = org && org.latitude != null && org.longitude != null ? { lat: org.latitude, lon: org.longitude, name: org.org_name } : null;

  return (
    <Guard roles={['NGO']}>
      <h1 className="mb-1 text-4xl font-black">Food near you</h1>
      <p className="mb-4 text-sm text-olive/70">
        Orange pins expire within 3 hours.{origin ? ' The blue dot is your organization.' : ' Add your location in your profile to see yourself on the map.'}
      </p>
      {message && <Message type={message.type}>{message.text}</Message>}
      <ListingMap listings={placed} origin={origin} />
      {loaded && unplaced > 0 && <p className="mt-2 text-xs text-olive/60">{unplaced} listing{unplaced === 1 ? ' has' : 's have'} no location and {unplaced === 1 ? 'is' : 'are'} only in the list below.</p>}

      <h2 className="mb-2 mt-6 text-xl font-semibold">Pins on the map</h2>
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-olive/15">
          <thead><tr><th className="th">#</th><th className="th">Food</th><th className="th">Boxes</th><th className="th">Distance</th><th className="th">Expires</th><th className="th">Pickup address</th></tr></thead>
          <tbody className="divide-y divide-olive/15">
            {listings.length === 0 && <tr><td className="td text-olive/60" colSpan={6}>No food available right now.</td></tr>}
            {listings.map((l) => {
              const number = placed.indexOf(l) + 1;
              return (
                <tr key={l.listing_id}>
                  <td className="td">{number > 0 ? number : '-'}</td>
                  <td className="td font-medium">{l.food_name}<div className="text-xs font-normal text-olive/60">{l.donor_name}</div><RatingBadge rating={l.donor_rating} /><SafetyBadges listing={l} /></td>
                  <td className="td">{l.available_quantity}</td>
                  <td className="td">{l.distance_km == null ? '-' : `${l.distance_km} km`}</td>
                  <td className="td">{formatDate(l.expires_at)}</td>
                  <td className="td">
                    {l.pickup_address || '-'}
                    {l.latitude != null && l.longitude != null && (
                      <div><a className="text-xs text-terracotta underline" target="_blank" rel="noreferrer"
                              href={`https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=16/${l.latitude}/${l.longitude}`}>Open in OpenStreetMap</a></div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Guard>
  );
}
