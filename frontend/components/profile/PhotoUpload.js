'use client';

import { useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import { api } from '@/lib/api';
import { coverUrl } from '@/lib/images';
import PhotoCropper from '@/components/PhotoCropper';

const DEFAULT_COVER = { DONOR: 'restaurant', NGO: 'volunteers', ADMIN: 'distribution' };

// Upload (or remove) the user's own profile picture or cover photo. kind = 'avatar' | 'cover'
export default function PhotoUpload({ kind, onMessage, overlay = false }) {
  const { user, refresh } = useAuth();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const isAvatar = kind === 'avatar';
  const uploaded = isAvatar ? !!user.avatar_url : !!user.image_url?.startsWith('/api/');

  const [crop, setCrop] = useState(null);          // { file } or { url } while the adjust window is open
  const [w, h] = isAvatar ? [480, 480] : [1400, 440];
  const savedUrl = isAvatar ? user.avatar_url : (uploaded ? user.image_url : null);

  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';                       // lets the same file be picked again later
    if (file) setCrop({ file });
  }

  async function save(data) {
    setCrop(null);
    setBusy(true);
    try {
      await api(`/api/profile/photo/${kind}`, { method: 'PUT', body: { data } });
      await refresh();
      onMessage({ type: 'success', text: isAvatar ? 'Profile picture updated.' : 'Cover photo updated.' });
    } catch (e) {
      onMessage({ type: 'error', text: e.message });
    }
    setBusy(false);
  }

  const cropper = crop && (
    <PhotoCropper file={crop.file} url={crop.url} outW={w} outH={h} round={isAvatar}
      title={isAvatar ? 'Adjust your profile picture' : 'Adjust your cover photo'} onCancel={() => setCrop(null)} onSave={save} />
  );

  async function remove() {
    setBusy(true);
    try {
      await api(`/api/profile/photo/${kind}`, { method: 'DELETE' });
      await refresh();
      onMessage({ type: 'success', text: 'Picture removed.' });
    } catch (e) {
      onMessage({ type: 'error', text: e.message });
    }
    setBusy(false);
  }

  if (overlay) {
    const label = isAvatar ? 'Change profile picture' : (uploaded ? 'Change cover photo' : 'Add cover photo');
    return (
      <>
        {cropper}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choose} aria-label={label} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label={label} title={label}
          className={isAvatar
            ? 'absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-cream bg-terracotta text-cream shadow-soft transition hover:scale-110 hover:bg-terracotta/90 disabled:opacity-60'
            : 'absolute right-3 top-3 inline-flex items-center gap-2 rounded-full bg-paper/90 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-olive shadow-soft transition hover:bg-paper disabled:opacity-60'}>
          <Icon name="camera" className="h-4 w-4" />{!isAvatar && (busy ? 'Working...' : label)}
        </button>
      </>
    );
  }

  return (
    <div className="flex items-center gap-4">
      {cropper}
      {isAvatar
        ? <Avatar user={user} initialsOnly size="h-20 w-20" text="text-2xl" />
        : <Photo src={user.image_url || coverUrl(DEFAULT_COVER[user.role])} alt="Cover" className="h-20 w-36 rounded-xl" width={400} />}
      <div className="space-y-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choose} aria-label={isAvatar ? 'Choose profile picture' : 'Choose cover photo'} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="plus" className="h-4 w-4" />{busy ? 'Working...' : uploaded ? 'Change photo' : 'Upload your own'}
          </button>
          {uploaded && <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" disabled={busy} onClick={() => setCrop({ url: savedUrl })}>Adjust</button>}
          {uploaded && <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" disabled={busy} onClick={remove}>Remove</button>}
        </div>
        <p className="text-xs text-olive/60">JPEG, PNG or WebP. You can move and zoom it before saving.</p>
      </div>
    </div>
  );
}
