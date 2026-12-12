'use client';

import { useState } from 'react';
import { assetUrl } from '@/lib/api';
import { photoSources } from '@/lib/images';

// A real photo with a graceful fallback: online photo -> your local copy -> soft colour block.
// `src` can be a full http(s) address (e.g. a profile cover) or one of the keys in lib/images.js.
export default function Photo({ name, src, alt = '', className = '', width = 600, eager = false, focus = 'center' }) {
  const list = src ? [assetUrl(src)] : photoSources(name, width);
  const [index, setIndex] = useState(0);
  if (index >= list.length) {
    return <div role="img" aria-label={alt} className={`bg-peach/70 ${className}`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={list[index]} alt={alt} loading={eager ? 'eager' : 'lazy'} onError={() => setIndex(index + 1)} style={{ objectPosition: focus }} className={`bg-peach/40 object-cover ${className}`} />;
}
