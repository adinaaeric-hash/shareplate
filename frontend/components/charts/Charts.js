'use client';

// Dependency-free SVG charts. Series colours come from a palette checked for colour-blind
// separation; every chart also has a legend, a hover tooltip and a hidden data table for screen readers.
import { useEffect, useId, useState } from 'react';

export const SERIES = ['#BC491D', '#9D81A9', '#55592A', '#E2A53F', '#D0604A'];
const INK = '#3A3619';
const GRID = 'rgba(58,54,25,0.12)';

// becomes true just after the first paint, so CSS transitions can run from 0 to the real value
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return ready;
}

export function compact(n) {
  if (n >= 1000000) return `${+(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(n);
}

// A "nice" top for the y axis, so ticks read 0, 25, 50, 75, 100 instead of 0, 23, 46...
function niceScale(max, steps = 4) {
  if (!max || max <= 0) return { top: steps, ticks: Array.from({ length: steps + 1 }, (_, i) => i) };
  const raw = max / steps;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * base).find((s) => s * steps >= max) || 10 * base;
  return { top: step * steps, ticks: Array.from({ length: steps + 1 }, (_, i) => i * step) };
}

export function Legend({ items }) {
  if (items.length < 2) return null;
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-olive/80">
      {items.map((item, i) => (
        <li key={item.name} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />{item.name}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ caption, labels, series }) {
  return (
    <div className="sr-only"><table>
      <caption>{caption}</caption>
      <thead><tr><th>Month</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
      <tbody>{labels.map((l, i) => <tr key={l}><td>{l}</td>{series.map((s) => <td key={s.name}>{s.values[i]}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

function Tooltip({ leftPct, title, rows, unit }) {
  const flip = leftPct > 62;
  return (
    <div className="pointer-events-none absolute top-2 z-10 min-w-[8rem] rounded-lg border border-olive/15 bg-paper px-3 py-2 text-xs shadow-soft"
         style={{ left: `${leftPct}%`, transform: flip ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}>
      <p className="mb-1 font-semibold text-olive">{title}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center justify-between gap-3 text-olive/80">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: r.color }} />{r.name}</span>
          <span className="font-semibold text-olive">{r.value}{unit ? ` ${unit}` : ''}</span>
        </p>
      ))}
    </div>
  );
}

const W = 640;
const H = 260;
const M = { l: 44, r: 18, t: 14, b: 30 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;

function Frame({ ticks, top, labels, xAt }) {
  const y = (v) => M.t + PH - (v / top) * PH;
  return (
    <g fontSize="12" fill={INK} fillOpacity="0.7">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
          <text x={M.l - 8} y={y(t) + 4} textAnchor="end">{compact(t)}</text>
        </g>
      ))}
      {labels.map((l, i) => <text key={l + i} x={xAt(i)} y={H - 8} textAnchor="middle">{l}</text>)}
    </g>
  );
}

// ---------- line / area chart ----------
export function AreaChart({ labels, series, unit = '', caption = 'Chart data' }) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const { top, ticks } = niceScale(max);
  const n = labels.length;
  const xAt = (i) => (n === 1 ? M.l + PW / 2 : M.l + (i * PW) / (n - 1));
  const y = (v) => M.t + PH - (v / top) * PH;
  const empty = max === 0;

  function onMove(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((x - M.l) / PW) * (n - 1)))));
  }

  return (
    <div className="space-y-2">
      <Legend items={series} />
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={caption}>
          <defs>
            {series.map((s, i) => (
              <linearGradient key={s.name} id={`${gid}-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SERIES[i % SERIES.length]} stopOpacity="0.28" />
                <stop offset="100%" stopColor={SERIES[i % SERIES.length]} stopOpacity="0.02" />
              </linearGradient>
            ))}
          </defs>
          <Frame ticks={ticks} top={top} labels={labels} xAt={xAt} />
          {series.map((s, i) => {
            const pts = s.values.map((v, j) => [xAt(j), y(v)]);
            const line = pts.map(([px, py], j) => `${j ? 'L' : 'M'}${px},${py}`).join(' ');
            const area = `${line} L${pts[pts.length - 1][0]},${M.t + PH} L${pts[0][0]},${M.t + PH} Z`;
            const color = SERIES[i % SERIES.length];
            return (
              <g key={s.name}>
                {i === 0 && <path d={area} fill={`url(#${gid}-${i})`} className="anim-fade-in" style={{ '--d': '500ms' }} />}
                <path d={line} pathLength="1" className="draw-line" style={{ '--d': `${i * 250}ms` }} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {pts.map(([px, py], j) => <circle key={j} cx={px} cy={py} r={hover === j ? 6 : 4} fill={color} stroke="#FAEEE4" strokeWidth="2" className="pop-dot" style={{ '--d': `${500 + j * 110}ms` }} />)}
              </g>
            );
          })}
          {hover !== null && <line x1={xAt(hover)} x2={xAt(hover)} y1={M.t} y2={M.t + PH} stroke={INK} strokeOpacity="0.35" strokeDasharray="3 3" />}
          {empty && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="14" fill={INK} fillOpacity="0.55">No data for these months yet</text>}
          <rect x={M.l} y={M.t} width={PW} height={PH} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)}
                onTouchStart={(e) => onMove(e.touches[0] ? { currentTarget: e.currentTarget, clientX: e.touches[0].clientX } : e)} />
        </svg>
        {hover !== null && (
          <Tooltip leftPct={(xAt(hover) / W) * 100} title={labels[hover]} unit={unit}
                   rows={series.map((s, i) => ({ name: s.name, value: s.values[hover], color: SERIES[i % SERIES.length] }))} />
        )}
      </div>
      <DataTable caption={caption} labels={labels} series={series} />
    </div>
  );
}

// ---------- grouped bar chart ----------
export function BarChart({ labels, series, unit = '', caption = 'Chart data' }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const { top, ticks } = niceScale(max);
  const n = labels.length;
  const slot = PW / n;
  const barW = Math.min(26, (slot * 0.7) / series.length - 2);
  const xAt = (i) => M.l + slot * i + slot / 2;
  const y = (v) => M.t + PH - (v / top) * PH;
  const groupW = series.length * (barW + 2) - 2;

  return (
    <div className="space-y-2">
      <Legend items={series} />
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={caption}>
          <Frame ticks={ticks} top={top} labels={labels} xAt={xAt} />
          {labels.map((l, i) => (
            <g key={l + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={M.l + slot * i} y={M.t} width={slot} height={PH} fill={hover === i ? 'rgba(58,59,30,0.05)' : 'transparent'} />
              {series.map((s, k) => {
                const h = Math.max(0, PH - (y(s.values[i]) - M.t));
                const bx = xAt(i) - groupW / 2 + k * (barW + 2);
                return h > 0 && (
                  // rounded top, square bottom so the bar sits on the baseline
                  <path key={s.name} fill={SERIES[k % SERIES.length]} className="grow-bar" style={{ '--d': `${i * 70 + k * 40}ms` }}
                        d={`M${bx},${M.t + PH} V${y(s.values[i]) + Math.min(4, h)} q0,-4 4,-4 h${barW - 8} q4,0 4,4 V${M.t + PH} Z`} />
                );
              })}
            </g>
          ))}
          {max === 0 && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="14" fill={INK} fillOpacity="0.55">No data for these months yet</text>}
        </svg>
        {hover !== null && (
          <Tooltip leftPct={(xAt(hover) / W) * 100} title={labels[hover]} unit={unit}
                   rows={series.map((s, i) => ({ name: s.name, value: s.values[hover], color: SERIES[i % SERIES.length] }))} />
        )}
      </div>
      <DataTable caption={caption} labels={labels} series={series} />
    </div>
  );
}

// ---------- donut ----------
export function Donut({ data, centerLabel = 'Total', unit = '' }) {
  const [active, setActive] = useState(null);
  const ready = useReady();
  const rows = data.filter((d) => d.value > 0);
  const total = rows.reduce((sum, d) => sum + d.value, 0);
  let offset = 0;
  const shown = active !== null ? rows[active] : null;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label={`${centerLabel}: ${total}`}>
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke={GRID} strokeWidth="5" />
          {rows.map((d, i) => {
            const len = (d.value / total) * 100;
            const dash = Math.max(len - (rows.length > 1 ? 1.2 : 0), 0.1);   // small gap between slices
            const el = (
              <circle key={d.label} cx="21" cy="21" r="15.9155" fill="none" stroke={SERIES[i % SERIES.length]}
                      strokeWidth={active === i ? 6 : 5} strokeDashoffset={-offset}
                      style={{ strokeDasharray: ready ? `${dash} ${100 - dash}` : '0 100', transition: `stroke-dasharray 0.9s ease ${i * 120}ms, stroke-width 0.2s` }}
                      onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-black leading-none">{shown ? shown.value : total}</span>
          <span className="mt-1 max-w-[5.5rem] truncate text-[10px] font-semibold uppercase tracking-wider text-olive/60">{shown ? shown.label : centerLabel}</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {rows.length === 0 && <li className="text-olive/60">Nothing to show yet.</li>}
        {rows.map((d, i) => (
          <li key={d.label} className={`flex items-center justify-between gap-3 ${active === i ? 'font-semibold' : ''}`}
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />{d.label}</span>
            <span className="shrink-0 whitespace-nowrap text-olive/80">{d.value}{unit} <span className="text-olive/50">({Math.round((d.value / total) * 100)}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- progress ring (a single percentage) ----------
export function Ring({ value, label, color = SERIES[2], size = 'h-28 w-28', display }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const ready = useReady();
  return (
    <div className={`relative ${size} shrink-0`}>
      <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label={`${label}: ${value == null ? 'no data yet' : `${pct}%`}`}>
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke={GRID} strokeWidth="4" />
        {pct > 0 && <circle cx="21" cy="21" r="15.9155" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" style={{ strokeDasharray: ready ? `${pct} ${100 - pct}` : '0 100', transition: 'stroke-dasharray 1s ease' }} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-xl font-black leading-none">{display ?? (value == null ? '-' : `${pct}%`)}</span>
        <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-olive/60">{label}</span>
      </div>
    </div>
  );
}

// ---------- ranked horizontal bars ----------
export function HBars({ rows, unit = '', empty = 'Nothing to rank yet.' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const ready = useReady();
  if (rows.length === 0) return <p className="text-sm text-olive/60">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
            <span className="truncate font-medium">{r.label}</span>
            <span className="shrink-0 text-olive/70">{r.value}{unit}</span>
          </div>
          <div className="h-2 rounded-full bg-olive/10">
            <div className="h-2 rounded-full" style={{ width: ready ? `${(r.value / max) * 100}%` : '0%', background: SERIES[i === 0 ? 0 : 1], transition: `width 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) ${i * 90}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------- tiny trend line for stat tiles ----------
export function Spark({ values, color = SERIES[0] }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" className="block h-7 w-full max-w-[6rem]" aria-hidden="true" preserveAspectRatio="none">
      <path d={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
