'use client';

import { useEffect, useRef, useState } from 'react';

// Leaflet (free, no account) is loaded from a CDN the first time a map is shown. Map pictures come from OpenStreetMap.
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';

function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.L) return Promise.resolve(window.L);
  if (window.__leafletLoading) return window.__leafletLoading;
  window.__leafletLoading = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET_CSS;
    document.head.appendChild(css);
    const script = document.createElement('script');
    script.src = LEAFLET_JS;
    script.async = true;
    script.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet did not start')));
    script.onerror = () => { window.__leafletLoading = null; reject(new Error('Leaflet could not be loaded')); };
    document.head.appendChild(script);
  });
  return window.__leafletLoading;
}

const hoursLeft = (iso) => (new Date(iso).getTime() - Date.now()) / 3600000;

// A numbered round pin; red-orange when the food expires within 3 hours
function pin(L, label, urgent) {
  const colour = urgent ? '#b9451f' : '#5a6b2d';
  return L.divIcon({
    className: '',
    html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${colour};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);color:#fff;font:700 12px sans-serif">${label}</span></div>`,
    iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28],
  });
}

// The text inside a pin's pop-up, built with textContent so food names can never inject HTML
function popup(listing) {
  const box = document.createElement('div');
  box.style.minWidth = '170px';
  const add = (tag, text, style) => { const el = document.createElement(tag); el.textContent = text; if (style) el.style.cssText = style; box.appendChild(el); return el; };
  add('strong', listing.food_name, 'display:block;font-size:14px');
  add('div', `${listing.available_quantity} boxes · ${listing.category}`, 'font-size:12px;margin-top:2px');
  add('div', `from ${listing.donor_name}`, 'font-size:12px;color:#555');
  const h = hoursLeft(listing.expires_at);
  add('div', h < 1 ? 'Expires in under an hour' : `Expires in about ${Math.round(h)} h`, `font-size:12px;margin-top:2px;color:${h < 3 ? '#b9451f' : '#555'};font-weight:600`);
  if (listing.distance_km != null) add('div', `${listing.distance_km} km away`, 'font-size:12px');
  const link = add('a', 'Request this food', 'display:inline-block;margin-top:6px;font-size:12px;font-weight:700;color:#b9451f');
  link.href = '/ngo/browse';
  return box;
}

export default function ListingMap({ listings, origin, height = '60vh' }) {
  const holder = useRef(null);
  const state = useRef({ map: null, layer: null });
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  // start the map once
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !holder.current || state.current.map) return;
      const map = L.map(holder.current, { scrollWheelZoom: false }).setView([33.6844, 73.0479], 11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      state.current = { map, layer: L.layerGroup().addTo(map) };
      setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      if (state.current.map) { state.current.map.remove(); state.current = { map: null, layer: null }; }
    };
  }, []);

  // draw the pins whenever the data changes
  useEffect(() => {
    const { map, layer } = state.current;
    if (!ready || !map || !window.L) return;
    const L = window.L;
    layer.clearLayers();
    const points = [];
    listings.filter((l) => l.latitude != null && l.longitude != null).forEach((l, i) => {
      const at = [Number(l.latitude), Number(l.longitude)];
      L.marker(at, { icon: pin(L, String(i + 1), hoursLeft(l.expires_at) < 3), title: l.food_name }).bindPopup(popup(l)).addTo(layer);
      points.push(at);
    });
    if (origin && origin.lat != null && origin.lon != null) {
      const at = [Number(origin.lat), Number(origin.lon)];
      L.circleMarker(at, { radius: 9, color: '#fff', weight: 3, fillColor: '#2f6fed', fillOpacity: 1 }).bindTooltip(origin.name || 'Your organization').addTo(layer);
      points.push(at);
    }
    if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 14);
  }, [listings, origin, ready]);

  if (failed) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-olive/20 bg-paper p-6 text-center text-sm text-olive/80" style={{ height: '12rem' }} role="status">
        The map could not be loaded. It needs an internet connection to OpenStreetMap. The list below still works.
      </div>
    );
  }
  return <div ref={holder} className="z-0 w-full overflow-hidden rounded-2xl border border-olive/15 bg-paper" style={{ height }} role="region" aria-label="Map of available food" />;
}
