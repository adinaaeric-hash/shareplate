'use client';

import { useRef, useState } from 'react';
import { Message } from '@/components/Guard';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import { toLocalInput, toUtcIso } from '@/lib/api';
import PhotoCropper from '@/components/PhotoCropper';
import ChipPicker from '@/components/ChipPicker';
import { ALLERGENS, PACKAGING } from '@/lib/safety';
import { Field, focusFirst, inputProps } from '@/components/Field';
import {
  CATEGORIES, blockNonInteger, checkAddress, checkCoordinates, checkInt, checkListingTimes, checkText,
  clean as keepErrors, localStamp, sanitizeDecimal, sanitizeInt,
} from '@/lib/validate';

const tidy = (v) => (v || '').replace(/\s+/g, ' ').trim();

function validate(f, creating) {
  let food = checkText(f.food_name, 'Food name', { min: 2, max: 120 });
  if (!food && (tidy(f.food_name).match(/\p{L}/gu) || []).length < 2) food = 'Food name must contain at least 2 letters.';
  return keepErrors({
    food_name: food,
    category: CATEGORIES.includes(f.category) ? '' : 'Please choose a category.',
    quantity: checkInt(f.quantity, 'Quantity', { min: 1, max: 1000, required: true }),
    ...checkListingTimes(f.prepared_at, f.expires_at, { creating }),
    pickup_address: checkAddress(f.pickup_address, 'Pickup address', { required: true }),
    ...checkCoordinates(f.latitude, f.longitude),
    ingredients: tidy(f.ingredients) && tidy(f.ingredients).length < 2 ? 'Ingredients must be at least 2 characters.' : '',
  });
}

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
    halal: !!initial?.halal,
    vegetarian: !!initial?.vegetarian,
    needs_refrigeration: !!initial?.needs_refrigeration,
    allergens: initial?.allergens || '',
    packaging: initial?.packaging || '',
    ingredients: initial?.ingredients || '',
  });
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const creating = !initial;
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
  // show or clear the messages of some boxes after the form changed
  function recheck(next, keys) {
    const all = validate(next, creating);
    setErrors((prev) => { const out = { ...prev }; keys.forEach((k) => { out[k] = all[k] || ''; }); return out; });
  }
  const linked = { prepared_at: ['prepared_at', 'expires_at'], expires_at: ['expires_at'], latitude: ['latitude', 'longitude'], longitude: ['latitude', 'longitude'] };
  const set = (key, clean = (v) => v) => (e) => {
    const next = { ...form, [key]: clean(e.target.value) };
    setForm(next);
    const keys = linked[key] || [key];
    if (keys.some((k) => errors[k])) recheck(next, keys);
  };
  // leaving a box never scolds the next, still empty, one
  const blur = (key) => () => recheck(form, (linked[key] || [key]).filter((k) => k === key || form[k] !== ''));

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Your browser cannot share your location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setErrors((prev) => ({ ...prev, latitude: '', longitude: '' }));
      },
      () => setError('Could not read your location. Please type it in.'),
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const found = validate(form, creating);
    setErrors(found);
    if (Object.keys(found).length) {
      setError('Please fix the highlighted boxes.');
      focusFirst(found, 'lf');
      return;
    }
    const number = (v) => (v === '' ? null : Number(v));
    setBusy(true);
    try {
      await onSubmit({
        food_name: tidy(form.food_name), category: form.category, quantity: number(form.quantity),
        prepared_at: toUtcIso(form.prepared_at), expires_at: toUtcIso(form.expires_at),
        pickup_address: tidy(form.pickup_address), latitude: number(form.latitude), longitude: number(form.longitude),
        halal: form.halal, vegetarian: form.vegetarian, needs_refrigeration: form.needs_refrigeration,
        allergens: form.allergens, packaging: form.packaging, ingredients: tidy(form.ingredients),
        ...(photo ? { image: photo } : {}),
        ...(!photo && !current && initial?.image_url ? { remove_image: true } : {}),
      });
    } catch (err) {
      setError(err.message);
      const field = err.details?.field;
      if (field && field in form) setErrors((prev) => ({ ...prev, [field]: err.message }));
      setBusy(false);
    }
  }

  const p = (key, extra) => inputProps(`lf-${key}`, errors[key], extra);
  const now = new Date();
  const preparedMax = localStamp(new Date(now.getTime() + 30 * 60000));
  const expiresMin = form.prepared_at && form.prepared_at > localStamp(now) ? form.prepared_at : localStamp(now);

  return (
    <form onSubmit={submit} noValidate className="card w-full space-y-4">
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
        <Field id="lf-food_name" label="Food name" required error={errors.food_name}>
          <input {...p('food_name')} value={form.food_name} onChange={set('food_name')} onBlur={blur('food_name')} maxLength={120} />
        </Field>
        <Field id="lf-category" label="Category" required error={errors.category}>
          <select {...p('category')} value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="lf-quantity" label="Quantity (meal boxes, 1-1000)" required error={errors.quantity}>
          <input {...p('quantity')} inputMode="numeric" maxLength={4} value={form.quantity} onKeyDown={blockNonInteger}
                 onChange={set('quantity', sanitizeInt)} onBlur={blur('quantity')} />
        </Field>
        <div />
        <Field id="lf-prepared_at" label="Prepared at" required error={errors.prepared_at}>
          <input {...p('prepared_at')} type="datetime-local" max={preparedMax} value={form.prepared_at} onChange={set('prepared_at')} onBlur={blur('prepared_at')} />
        </Field>
        <Field id="lf-expires_at" label="Expires at" required error={errors.expires_at} hint="At least 15 minutes from now, and within 72 hours of preparation.">
          <input {...p('expires_at')} type="datetime-local" min={expiresMin} value={form.expires_at} onChange={set('expires_at')} onBlur={blur('expires_at')} />
        </Field>
        <Field id="lf-pickup_address" label="Pickup address" required error={errors.pickup_address} className="sm:col-span-2">
          <input {...p('pickup_address')} value={form.pickup_address} onChange={set('pickup_address')} onBlur={blur('pickup_address')} maxLength={250} />
        </Field>
        <Field id="lf-latitude" label="Latitude" optional error={errors.latitude}>
          <input {...p('latitude')} inputMode="decimal" placeholder="33.7215" value={form.latitude} onChange={set('latitude', sanitizeDecimal)} onBlur={blur('latitude')} />
        </Field>
        <Field id="lf-longitude" label="Longitude" optional error={errors.longitude}>
          <input {...p('longitude')} inputMode="decimal" placeholder="73.0433" value={form.longitude} onChange={set('longitude', sanitizeDecimal)} onBlur={blur('longitude')} />
        </Field>
      </div>
      <p className="text-xs text-olive/60">Coordinates let the system rank the food for NGOs that are nearby.</p>

      <fieldset className="space-y-4 rounded-2xl bg-paper p-4">
        <legend className="px-1 text-sm font-bold text-olive">Food safety <span className="font-normal text-olive/60">(optional, but NGOs filter on it)</span></legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {[['halal', 'Halal'], ['vegetarian', 'Vegetarian'], ['needs_refrigeration', 'Keep refrigerated']].map(([key, text]) => (
            <label key={key} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-olive">
              <input type="checkbox" className="h-4 w-4 accent-terracotta" checked={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} />
              {text}
            </label>
          ))}
        </div>
        <div>
          <p className="label">Contains <span className="font-normal text-olive/60">(tick every allergen that applies, or add your own)</span></p>
          <ChipPicker options={ALLERGENS} value={form.allergens} label="Allergens in this food" onChange={(v) => setForm((f) => ({ ...f, allergens: v }))} />
        </div>
        <Field id="lf-ingredients" label="Ingredients" optional error={errors.ingredients}
               hint="List what is in the food so NGOs can check it, e.g. rice, chicken, yoghurt, spices.">
          <textarea {...p('ingredients')} rows={2} maxLength={300} value={form.ingredients} onChange={set('ingredients')} onBlur={blur('ingredients')} />
        </Field>
        <Field id="lf-packaging" label="Packaging" optional>
          <select {...p('packaging')} value={form.packaging} onChange={set('packaging')}>
            <option value="">Not specified</option>
            {PACKAGING.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
      </fieldset>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary" onClick={useMyLocation}>Use my current location</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  );
}