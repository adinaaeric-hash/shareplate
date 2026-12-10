'use client';

import { useRef, useState } from 'react';
import { Message } from '@/components/Guard';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import { toLocalInput, toUtcIso } from '@/lib/api';
import PhotoCropper from '@/components/PhotoCropper';

const CATEGORIES = ['Bakery', 'Meals', 'Fruits and Vegetables', 'Dairy', 'Packaged Food', 'Other'];

export default function ListingForm({ initial, submitLabel, onSubmit }) {
  const [form, setForm] = useState({
    food_name: initial?.food_name || '',
    category: initial?.category || 'Meals',
    quantity: initial?.quantity ?? '',
    prepared_at: toLocalInput(initial?.prepared_at),
    expires_at: toLocalInput(initial?.expires_at),
    pickup_address: initial?.pickup_address || '',
    latitude: initial?.latitude ?? '',
    longitude: initial?.longitude ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Food photo: `photo` is a new picture waiting to be saved (data URL), `current` the saved one.
  const [photo, setPhoto] = useState(null);
  const [current, setCurrent] = useState(initial?.image_url || null);
  const fileInput = useRef(null);
  const shown = photo || current;

  const [crop, setCrop] = useState(null);     // { file } or { url } while the adjust window is open
  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) { setError(''); setCrop({ file }); }
  }
  function removePhoto() { setPhoto(null); setCurrent(null); }
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Your browser cannot share your location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) })),
      () => setError('Could not read your location. Please type it in.'),
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const number = (v) => (v === '' ? null : Number(v));
    setBusy(true);
    try {
      await onSubmit({
        food_name: form.food_name, category: form.category, quantity: number(form.quantity),
        prepared_at: toUtcIso(form.prepared_at), expires_at: toUtcIso(form.expires_at),
        pickup_address: form.pickup_address, latitude: number(form.latitude), longitude: number(form.longitude),
        ...(photo ? { image: photo } : {}),
        ...(!photo && !current && initial?.image_url ? { remove_image: true } : {}),
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card w-full space-y-4">
      <Message type="error">{error}</Message>
      {crop && <PhotoCropper file={crop.file} url={crop.url} outW={900} outH={600} title="Adjust the food photo"
        onCancel={() => setCrop(null)} onSave={(data) => { setPhoto(data); setCrop(null); }} />}
      <div>
        <label className="label">Photo of the food <span className="font-normal text-olive/60">(optional)</span></label>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choosePhoto} aria-label="Choose a photo of the food" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {shown ? (
            photo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photo} alt="Food preview" className="h-40 w-full rounded-2xl object-cover sm:w-60" />
              : <Photo src={current} alt="Food" className="h-40 w-full rounded-2xl sm:w-60" width={600} />
          ) : (
            <button type="button" onClick={() => fileInput.current?.click()}
              className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-olive/30 bg-paper/60 text-olive/70 transition hover:border-terracotta hover:text-terracotta sm:w-60">
              <Icon name="camera" className="h-7 w-7" />
              <span className="text-sm font-semibold">Add a photo</span>
            </button>
          )}
          <div className="space-y-2">
            <p className="text-sm text-olive/70">A clear photo helps NGOs see what is on offer. JPEG, PNG or WebP.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary !px-4 !py-2" onClick={() => fileInput.current?.click()}>{shown ? 'Change photo' : 'Choose photo'}</button>
              {shown && <button type="button" className="btn-secondary !px-4 !py-2" onClick={() => setCrop(photo ? { url: photo } : { url: current })}>Adjust</button>}
              {shown && <button type="button" className="btn-secondary !px-4 !py-2" onClick={removePhoto}>Remove</button>}
            </div>
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">Food name</label><input className="input" value={form.food_name} onChange={set('food_name')} /></div>
        <div><label className="label">Category</label>
          <select className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className="label">Quantity (meal boxes, 1-1000)</label><input type="number" className="input" value={form.quantity} onChange={set('quantity')} /></div>
        <div />
        <div><label className="label">Prepared at</label><input type="datetime-local" className="input" value={form.prepared_at} onChange={set('prepared_at')} /></div>
        <div><label className="label">Expires at</label><input type="datetime-local" className="input" value={form.expires_at} onChange={set('expires_at')} /></div>
        <div className="sm:col-span-2"><label className="label">Pickup address</label><input className="input" value={form.pickup_address} onChange={set('pickup_address')} /></div>
        <div><label className="label">Latitude</label><input className="input" value={form.latitude} onChange={set('latitude')} /></div>
        <div><label className="label">Longitude</label><input className="input" value={form.longitude} onChange={set('longitude')} /></div>
      </div>
      <p className="text-xs text-olive/60">Coordinates let the system rank the food for NGOs that are nearby.</p>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  );
}