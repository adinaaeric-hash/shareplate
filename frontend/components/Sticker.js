// Round "made by hand" style badge: a scalloped disc with the words running once round the inside edge and a smile in the middle.
const POINTS = Array.from({ length: 48 }, (_, n) => {
  const a = (n / 48) * Math.PI * 2;
  const r = n % 2 === 0 ? 99 : 92;
  return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const RADIUS = 68;

export default function Sticker({ text = 'SHARED WITH LOVE · NO FOOD WASTED · ', className = '', fill = '#E2A53F', ink = '#3A3619' }) {
  const id = `ring-${text.length}-${fill.replace('#', '')}`;
  return (
    <div className={className} aria-hidden="true">
      <div className="relative h-full w-full">
        <svg viewBox="0 0 200 200" className="spin-slow h-full w-full">
          <defs><path id={id} d={`M100,100 m-${RADIUS},0 a${RADIUS},${RADIUS} 0 1,1 ${RADIUS * 2},0 a${RADIUS},${RADIUS} 0 1,1 -${RADIUS * 2},0`} /></defs>
          <polygon points={POINTS} fill={fill} />
          <text fontSize="13.5" fontWeight="800" fill={ink} fontFamily="DM Sans, sans-serif">
            <textPath href={`#${id}`} textLength={(2 * Math.PI * RADIUS - 6).toFixed(0)} lengthAdjust="spacing">{text}</textPath>
          </text>
        </svg>
        <svg viewBox="0 0 40 40" className="absolute inset-0 m-auto h-[30%] w-[30%]" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round">
          <circle cx="20" cy="20" r="14" /><path d="M13 23c2 4 12 4 14 0" /><circle cx="15" cy="16" r="1" fill={ink} /><circle cx="25" cy="16" r="1" fill={ink} />
        </svg>
      </div>
    </div>
  );
}
