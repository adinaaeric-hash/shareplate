import Link from 'next/link';
import Icon from '@/components/Icons';
import Photo from '@/components/Photo';
import { photoKeyForCategory } from '@/lib/images';
import { hoursLeft } from '@/lib/api';
import { Spark } from '@/components/charts/Charts';
import CountUp from '@/components/CountUp';

const TONES = { pink: 'bg-coral/25', peach: 'bg-peach/45', lavender: 'bg-lavender/60', sage: 'bg-moss/20', sand: 'bg-olive/10' };

export function Panel({ title, icon, action, children, className = '' }) {
  return (
    <section className={`card anim-fade-up flex min-w-0 flex-col ${className}`}>
      <div className="mb-5 flex min-h-[2rem] items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
          {icon && <Icon name={icon} className="h-5 w-5 text-terracotta" />}{title}
        </h2>
        {action}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

export function ViewAll({ href, label = 'View all' }) {
  return <Link href={href} className="flex items-center gap-1 text-sm font-semibold text-terracotta hover:underline">{label}<Icon name="arrow" className="h-4 w-4" /></Link>;
}

// One headline number with an icon, optionally a tiny trend line
export function StatTile({ icon, value, label, tone = 'peach', spark }) {
  return (
    <div className={`lift anim-fade-up flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-soft sm:p-5 ${TONES[tone]}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper/60 text-terracotta"><Icon name={icon} className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="truncate font-display text-3xl font-black leading-none"><CountUp value={value} /></p>
        <p className="mt-2 text-xs font-semibold leading-snug text-olive/70 sm:text-sm">{label}</p>
        {spark && spark.some((v) => v > 0) && <div className="mt-2"><Spark values={spark} /></div>}
      </div>
    </div>
  );
}

export function QuickLink({ href, icon, label }) {
  return (
    <Link href={href} className="lift flex items-center gap-3 rounded-xl bg-paper/70 px-4 py-3 text-sm font-semibold shadow-soft hover:bg-paper hover:text-terracotta">
      <Icon name={icon} className="h-5 w-5 text-terracotta" />{label}
    </Link>
  );
}

export function Banner({ children }) {
  return (
    <div className="anim-fade-up flex items-center gap-3 rounded-2xl bg-lavender/60 p-5">
      <Icon name="leaf" className="float h-8 w-8 shrink-0 text-moss" />
      <p className="font-display text-lg font-bold italic">{children}</p>
    </div>
  );
}

export function timeAgo(iso) {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 31 ? `${days}d ago` : new Date(iso).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
}

export function expiresIn(iso) {
  const h = hoursLeft(iso);
  if (h <= 0) return 'Expired';
  return h < 1 ? `${Math.round(h * 60)} min left` : h < 48 ? `${Math.round(h)}h left` : `${Math.round(h / 24)}d left`;
}

// A food row with a real photo, used for recent donations / listings
export function FoodRow({ category, title, subtitle, right, badge, image }) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      <Photo src={image || undefined} name={photoKeyForCategory(category)} alt={category} className="h-14 w-14 shrink-0 rounded-xl" width={160} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{title}</p>
        <p className="truncate text-sm text-olive/70">{subtitle}</p>
      </div>
      <div className="max-w-[45%] shrink-0 text-right sm:max-w-none">
        {right && <p className="text-xs text-olive/60">{right}</p>}
        {badge}
      </div>
    </li>
  );
}

export function Pill({ children, tone = 'sage' }) {
  const t = { sage: 'bg-moss/15 text-moss', amber: 'bg-mustard/30 text-olive', plum: 'bg-plum/20 text-plum' }[tone];
  return <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
}

export function Empty({ children }) {
  return <p className="rounded-xl bg-paper/50 p-4 text-sm text-olive/60">{children}</p>;
}
