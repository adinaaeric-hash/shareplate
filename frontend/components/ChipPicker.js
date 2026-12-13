'use client';

import { toList, toText } from '@/lib/safety';

// Tick any of `options`. `value` is a comma separated string, like the server stores it.
export default function ChipPicker({ options, value, onChange, label }) {
  const chosen = toList(value).map((v) => v.toLowerCase());
  function toggle(option) {
    const on = chosen.includes(option.toLowerCase());
    onChange(toText(options.filter((o) => (o === option ? !on : chosen.includes(o.toLowerCase())))));
  }
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => {
        const on = chosen.includes(o.toLowerCase());
        return (
          <button type="button" key={o} onClick={() => toggle(o)} aria-pressed={on}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${on ? 'border-terracotta bg-terracotta text-cream' : 'border-olive/25 bg-paper text-olive hover:border-terracotta'}`}>
            {o}
          </button>
        );
      })}
    </div>
  );
}
