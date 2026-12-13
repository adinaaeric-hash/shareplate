'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '@/components/Modal';
import { assetUrl } from '@/lib/api';

const MAX_UPLOAD = 15 * 1024 * 1024;
const FRAME_MAX_W = 460;
const CHROME = 250;                 // height of everything in the pop-up except the picture window            // size of the preview window on screen (the saved picture uses outW x outH)

// Pop-up for adjusting a picture before it is saved: drag to move, slider to zoom, button to rotate.
// Give it either a `file` (just chosen) or a `url` (a picture that is already saved).
// onSave receives a JPEG data URL of exactly outW x outH pixels.
export default function PhotoCropper({ file, url, title = 'Adjust your photo', outW, outH, round = false, onCancel, onSave }) {
  const [source, setSource] = useState(null);          // an <img> or a rotated <canvas>
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });      // top-left of the picture, in preview pixels
  const [frameW, setFrameW] = useState(FRAME_MAX_W);
  const [wrapEl, setWrapEl] = useState(null);       // the pop-up body (exists only after the pop-up has opened)
  const drag = useRef(null);
  const frameH = Math.round((frameW * outH) / outW);

  // load the picture
  useEffect(() => {
    // `stale` stops an old run (React's dev mode starts every effect twice) from reporting a bogus error
    let stale = false;
    let objectUrl = null;
    const img = new Image();
    img.onload = () => { if (!stale) setSource(img); };
    img.onerror = () => { if (!stale) setError('That file could not be read as a picture.'); };
    if (file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setError('Please choose a JPEG, PNG or WebP picture.'); return undefined; }
      if (file.size > MAX_UPLOAD) { setError('That picture is too big. Please choose one under 15 MB.'); return undefined; }
      objectUrl = URL.createObjectURL(file);
      img.src = objectUrl;
    } else if (url) {
      img.src = assetUrl(url);
    }
    return () => { stale = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, url]);

  // preview window fits the pop-up on small screens
  useEffect(() => {
    if (!wrapEl) return undefined;
    // as wide as the pop-up allows, but never so tall that the pop-up needs a scrollbar
    const fit = () => {
      const byWidth = Math.floor(wrapEl.clientWidth) || FRAME_MAX_W;
      const byHeight = Math.floor(((window.innerHeight - CHROME) * outW) / outH);
      setFrameW(Math.max(160, Math.min(FRAME_MAX_W, byWidth, byHeight)));
    };
    fit();
    const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    watcher?.observe(wrapEl);
    window.addEventListener('resize', fit);
    return () => { watcher?.disconnect(); window.removeEventListener('resize', fit); };
  }, [wrapEl, outW, outH]);

  const sw = source ? source.naturalWidth || source.width : 1;
  const sh = source ? source.naturalHeight || source.height : 1;
  const base = Math.max(frameW / sw, frameH / sh);      // smallest scale that still covers the window
  const scale = base * zoom;
  const w = sw * scale;
  const h = sh * scale;

  const clamp = useCallback((p, nextW = w, nextH = h) => ({
    x: Math.min(0, Math.max(frameW - nextW, p.x)),
    y: Math.min(0, Math.max(frameH - nextH, p.y)),
  }), [w, h, frameW, frameH]);

  // centre the picture whenever it (or the window) changes
  useEffect(() => {
    if (!source) return;
    const b = Math.max(frameW / sw, frameH / sh);
    setZoom(1);
    setPos({ x: (frameW - sw * b) / 2, y: (frameH - sh * b) / 2 });
  }, [source, frameW, frameH, sw, sh]);

  function changeZoom(next) {
    // keep the middle of the window where it is while zooming
    const nextScale = base * next;
    const cx = (frameW / 2 - pos.x) / scale;
    const cy = (frameH / 2 - pos.y) / scale;
    const moved = { x: frameW / 2 - cx * nextScale, y: frameH / 2 - cy * nextScale };
    setZoom(next);
    setPos(clamp(moved, sw * nextScale, sh * nextScale));
  }

  function rotate() {
    if (!source) return;
    const c = document.createElement('canvas');
    c.width = sh; c.height = sw;
    const ctx = c.getContext('2d');
    ctx.translate(sh, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, 0, 0);
    setSource(c);
  }

  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY, start: pos }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => {
    if (!drag.current) return;
    setPos(clamp({ x: drag.current.start.x + e.clientX - drag.current.x, y: drag.current.start.y + e.clientY - drag.current.y }));
  };
  const up = () => { drag.current = null; };
  const nudge = (dx, dy) => setPos((p) => clamp({ x: p.x + dx, y: p.y + dy }));

  function save() {
    const k = outW / frameW;
    const canvas = document.createElement('canvas');
    canvas.width = outW; canvas.height = outH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F6E8DB';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(source, pos.x * k, pos.y * k, w * k, h * k);
    try {
      onSave(canvas.toDataURL('image/jpeg', 0.85));
    } catch (e) {
      setError('This picture cannot be edited here. Please upload it from your device instead.');
    }
  }

  return (
    <Modal title={title} onClose={onCancel} size="max-w-xl" compact>
      <div ref={setWrapEl} className="mx-auto w-full" style={{ maxWidth: FRAME_MAX_W }}>
        {error ? <p className="rounded-xl bg-coral/20 p-4 text-sm font-semibold" role="alert">{error}</p> : !source ? <p className="p-6 text-center text-sm text-olive/60">Loading your picture...</p> : (
          <>
            <div
              className={`relative mx-auto touch-none select-none overflow-hidden bg-olive/10 ${round ? 'rounded-full' : 'rounded-2xl'} cursor-grab active:cursor-grabbing`}
              style={{ width: frameW, height: frameH }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              tabIndex={0} role="img" aria-label="Preview. Drag to move the picture, or use the arrow keys."
              onKeyDown={(e) => {
                const step = 12;
                if (e.key === 'ArrowLeft') { nudge(step, 0); e.preventDefault(); }
                if (e.key === 'ArrowRight') { nudge(-step, 0); e.preventDefault(); }
                if (e.key === 'ArrowUp') { nudge(0, step); e.preventDefault(); }
                if (e.key === 'ArrowDown') { nudge(0, -step); e.preventDefault(); }
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {source instanceof HTMLCanvasElement
                ? <canvas ref={(c) => { if (c && c.__src !== source) { c.__src = source; c.width = source.width; c.height = source.height; c.getContext('2d').drawImage(source, 0, 0); } }}
                    className="pointer-events-none absolute max-w-none" style={{ left: pos.x, top: pos.y, width: w, height: h }} />
                : <img src={source.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ left: pos.x, top: pos.y, width: w, height: h }} />}
            </div>
            <p className="mt-2 text-center text-xs text-olive/60">Drag the picture to move it.</p>

            <div className="mt-3 flex items-center gap-4">
              <label htmlFor="crop-zoom" className="text-sm font-semibold">Zoom</label>
              <input id="crop-zoom" type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} className="h-2 flex-1 accent-terracotta" />
              <button type="button" onClick={rotate} className="btn-secondary !px-3 !py-2 !text-xs">Rotate</button>
            </div>
          </>
        )}
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-primary" disabled={!source || !!error} onClick={save}>Save photo</button>
        </div>
      </div>
    </Modal>
  );
}
