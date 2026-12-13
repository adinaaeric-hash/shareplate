// Small labels about the food: halal, vegetarian, keep cold, allergens, packaging.
function Tag({ tone, children }) {
  const tones = { good: 'bg-moss/15 text-moss', cold: 'bg-lavender/50 text-plum', warn: 'bg-coral/20 text-terracotta/90', plain: 'bg-olive/10 text-olive/80' };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

export default function SafetyBadges({ listing, className = '' }) {
  const l = listing || {};
  const any = l.halal || l.vegetarian || l.needs_refrigeration || l.allergens || l.packaging || l.ingredients;
  if (!any) return null;
  return (
    <div className={`mt-1 flex flex-wrap gap-1 ${className}`}>
      {l.halal && <Tag tone="good">Halal</Tag>}
      {l.vegetarian && <Tag tone="good">Vegetarian</Tag>}
      {l.needs_refrigeration && <Tag tone="cold">Keep cold</Tag>}
      {l.allergens && <Tag tone="warn">Contains {l.allergens}</Tag>}
      {l.packaging && <Tag tone="plain">{l.packaging}</Tag>}
      {l.ingredients && <p className="mt-1 w-full text-xs text-olive/70"><span className="font-semibold">Ingredients:</span> {l.ingredients}</p>}
    </div>
  );
}