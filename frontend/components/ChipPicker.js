'use client';

import { useState } from 'react';
import { toList, toText } from '@/lib/safety';

const OWN = /^[^\W\d_][^\W\d_ '-]*(?:[ '-][^\W\d_]+)*$/u;   // letters only, may contain single spaces or hyphens
export const MAX_CHOSEN = 8;

// "mustard" -> "Mustard"
const tidyName = (v) => { const t = v.trim().replace(/\s+/g, ' '); return t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : ''; };

// Tick any of `options`, or type your own. `value` is a comma separated string, like the server stores it.
export default function ChipPicker({ options, value, onChange, label, allowOther = true, otherLabel = 'Something else?' }) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const chosen = toList(value);
  const has = (name) => chosen.some((c) => c.toLowerCase() === name.toLowerCase());
  const custom = chosen.filter((c) => !options.some((o) => o.toLowerCase() === c.toLowerCase()));

  function toggle(name) {
    setError('');
    if (has(name)) return onChange(toText(chosen.filter((c) => c.toLowerCase() !== name.toLowerCase())));
    if (chosen.length >= MAX_CHOSEN) return setError(`Choose at most ${MAX_CHOSEN}.`);
    onChange(toText([...chosen, name]));
  }
  function addTyped() {
    const name = tidyName(typed);
    if (!name) return setError('Type a name first.');
    if (name.length < 2 || name.length > 25 || !OWN.test(name)) return setError('Use letters only, 2 to 25 characters.');
    if (has(name)) { setTyped(''); return setError(`${name} is already chosen.`); }
    if (chosen.length >= MAX_CHOSEN) return setError(`Choose at most ${MAX_CHOSEN}.`);
    onChange(toText([...chosen, options.find((o) => o.toLowerCase() === name.toLowerCase()) || name]));
    setTyped(''); setError('');
  }
  const chip = (on) => `rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${on ? 'border-terracotta bg-terracotta text-cream' : 'border-olive/25 bg-paper text-olive hover:border-terracotta'}`;

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((o) => (
          <button type="button" key={o} onClick={() => toggle(o)} aria-pressed={has(o)} className={chip(has(o))}>{o}</button>
        ))}
        {custom.map((o) => (
          <button type="button" key={o} onClick={() => toggle(o)} aria-pressed="true" aria-label={`Remove ${o}`} className={chip(true)}>
            {o} <span aria-hidden="true">&times;</span>
          </button>
        ))}
      </div>
      {allowOther && (
        <div className="mt-3">
          <div className="flex gap-2">
            <input className="input !py-2 text-sm" style={{ maxWidth: '16rem' }} maxLength={25} value={typed}
                   placeholder={`${otherLabel} e.g. Mustard`} aria-label={`${label}: add your own`} aria-invalid={error ? 'true' : undefined}
                   onChange={(e) => { setTyped(e.target.value.replace(/[^\p{L} '-]/gu, '')); setError(''); }}
                   onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } }} />
            <button type="button" className="btn-secondary !py-2 text-sm" onClick={addTyped}>Add</button>
          </div>
          {error && <p role="alert" className="mt-1.5 text-xs font-semibold text-coral">{error}</p>}
        </div>
      )}
    </div>
  );
}