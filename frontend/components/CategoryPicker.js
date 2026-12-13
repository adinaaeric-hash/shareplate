'use client';

import { CATEGORIES } from '@/lib/validate';

// Tick the kinds of food an NGO accepts. `value` is a comma separated string, like the server stores it.
export default function CategoryPicker({ value, onChange }) {
  const chosen = (value || '').split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
  function toggle(category) {
    const on = chosen.includes(category.toLowerCase());
    const next = CATEGORIES.filter((c) => (c === category ? !on : chosen.includes(c.toLowerCase())));
    onChange(next.join(', '));
  }
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Food categories you accept">
      {CATEGORIES.map((c) => {
        const on = chosen.includes(c.toLowerCase());
        return (
          <button type="button" key={c} onClick={() => toggle(c)} aria-pressed={on}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${on ? 'border-terracotta bg-terracotta text-cream' : 'border-olive/25 bg-paper text-olive hover:border-terracotta'}`}>
            {c}
          </button>
        );
      })}
    </div>
  );
}
