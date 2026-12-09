// All artwork is drawn as inline SVG in the SharePlate colour palette, so the site needs no image files.
// To use real photos later, drop them in /public/images and replace these components with <img> tags.

export const C = {
  cream: '#F6E8DB', terracotta: '#BC491D', tile: '#D0604A', olive: '#3A3619', moss: '#55592A',
  lavender: '#CDBDD3', lavDark: '#9D81A9', lavDeep: '#9D81A9', plum: '#9D81A9', mustard: '#E2A53F',
  coral: '#D0604A', peach: '#E4A183', crust: '#E2A53F', crustDark: '#D0604A', crumb: '#F6E8DB',
  kraft: '#E4A183', kraftLight: '#E4A183', kraftDark: '#E2A53F', leaf: '#55592A', apple: '#BC491D',
};

export function Wave({ color = C.plum, className = '' }) {
  return (
    <svg viewBox="0 0 120 12" className={className} aria-hidden="true" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round">
      <path d="M3 6 C 13 0, 20 12, 30 6 S 47 0, 57 6 S 74 12, 84 6 S 101 0, 111 6" />
    </svg>
  );
}

/* ---------- the big hero picture: a box of donated food on a lavender stand ---------- */
export function HeroIllustration({ className = '' }) {
  return (
    <svg viewBox="0 0 640 600" className={className} role="img" aria-label="A box of fresh donated food on a stand">
      {/* stand */}
      <ellipse cx="320" cy="548" rx="150" ry="26" fill={C.lavDeep} />
      <rect x="240" y="452" width="160" height="94" rx="38" fill={C.lavender} />
      <ellipse cx="320" cy="452" rx="80" ry="16" fill={C.lavDark} />
      <path d="M90 398 A230 60 0 0 0 550 398 L550 428 A230 60 0 0 1 90 428 Z" fill={C.lavDeep} />
      <ellipse cx="320" cy="398" rx="230" ry="60" fill={C.lavender} />
      <ellipse cx="320" cy="398" rx="186" ry="44" fill={C.lavDark} />

      {/* food box */}
      <path d="M205 238 L252 192 L468 192 L420 238 Z" fill={C.kraftLight} />
      <path d="M420 238 L468 192 L468 352 L420 398 Z" fill={C.kraftDark} />
      <rect x="205" y="238" width="215" height="160" rx="10" fill={C.kraft} />
      <rect x="205" y="238" width="215" height="22" rx="10" fill={C.kraftDark} opacity=".35" />
      <circle cx="312" cy="318" r="36" fill={C.terracotta} />
      <path d="M312 342 s-22-13-22-28 a11 11 0 0 1 22-3 a11 11 0 0 1 22 3 c0 15-22 28-22 28z" fill={C.cream} />
      <text x="312" y="378" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontWeight="800" fontSize="15" letterSpacing="2" fill={C.olive}>SHARE PLATE</text>

      {/* bread peeking out of the box */}
      <ellipse cx="300" cy="196" rx="72" ry="30" fill={C.crust} transform="rotate(-6 300 196)" />
      <g stroke={C.crumb} strokeWidth="5" strokeLinecap="round" fill="none" transform="rotate(-6 300 196)">
        <path d="M262 190 q10-12 20 0" /><path d="M292 186 q10-12 20 0" /><path d="M322 190 q10-12 20 0" />
      </g>
      <ellipse cx="392" cy="176" rx="58" ry="26" fill={C.crustDark} transform="rotate(14 392 176)" />
      <g stroke={C.crumb} strokeWidth="5" strokeLinecap="round" fill="none" transform="rotate(14 392 176)">
        <path d="M362 172 q9-11 18 0" /><path d="M390 170 q9-11 18 0" />
      </g>
      {/* apple */}
      <circle cx="238" cy="190" r="27" fill={C.apple} />
      <path d="M238 165 q2-14 14-17 q-1 12-14 17z" fill={C.leaf} />
      <circle cx="229" cy="182" r="6" fill="#FAEEE4" opacity=".35" />
      {/* carrot */}
      <path d="M452 204 l44-26 q8-4 10 4 q2 8-6 12 l-44 22z" fill="#E2A53F" />
      <path d="M498 176 l14-12 M500 180 l18-4 M496 172 l6-16" stroke={C.leaf} strokeWidth="5" strokeLinecap="round" />

      {/* steam, sparkles and hearts */}
      <g stroke="#FAEEE4" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M280 140 q-12-18 0-34 q12-16 0-32" /><path d="M326 132 q-12-18 0-34 q12-16 0-32" /><path d="M372 138 q-12-18 0-34 q12-16 0-32" />
      </g>
      <g fill={C.cream} opacity=".9">
        <circle cx="130" cy="330" r="9" /><circle cx="158" cy="352" r="5" /><circle cx="520" cy="300" r="8" /><circle cx="548" cy="330" r="5" />
      </g>
      <path d="M150 250 s-14-9-14-19 a7 7 0 0 1 14-2 a7 7 0 0 1 14 2 c0 10-14 19-14 19z" fill={C.cream} opacity=".9" />
      <path d="M520 220 s-12-8-12-16 a6 6 0 0 1 12-2 a6 6 0 0 1 12 2 c0 8-12 16-12 16z" fill={C.cream} opacity=".9" />
    </svg>
  );
}

/* ---------- round "stamp" badge with text running around the edge ---------- */
export function RoundBadge({ id, text, bg = C.mustard, ink = C.olive, size = 150, className = '', children }) {
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} className={className} role="img" aria-label={text}>
      <defs><path id={id} d="M80,80 m-56,0 a56,56 0 1,1 112,0 a56,56 0 1,1 -112,0" /></defs>
      <circle cx="80" cy="80" r="76" fill={bg} />
      <text fontSize="11.5" fontWeight="700" letterSpacing="3.2" fill={ink} fontFamily="DM Sans, sans-serif">
        <textPath href={`#${id}`} startOffset="0">{text}</textPath>
      </text>
      <g transform="translate(80 80)">{children}</g>
    </svg>
  );
}

export function HandsHeart({ color = C.plum }) {
  return (
    <g transform="translate(-22 -22) scale(1.8)" fill={color}>
      <path d="M12 21s-7.5-4.8-7.5-10.5A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7.5 2.5C19.5 16.2 12 21 12 21z" />
    </g>
  );
}

export function Smiley({ color = C.olive }) {
  return (
    <g fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round">
      <circle r="26" /><path d="M-10 -6v4M10 -6v4" /><path d="M-13 8q13 14 26 0" />
    </g>
  );
}

/* ---------- small outline icons for the feature strip ---------- */
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
export const Icons = {
  match: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></svg>),
  clock: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>),
  shield: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5L16 9.5" /></svg>),
  box: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><path d="M3 8l9-5 9 5v8l-9 5-9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>),
  heart: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /></svg>),
  pin: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></svg>),
  arrow: (p) => (<svg viewBox="0 0 24 24" {...stroke} {...p}><path d="M4 12h16M14 6l6 6-6 6" /></svg>),
  plus: (p) => (<svg viewBox="0 0 24 24" {...stroke} strokeWidth="2.2" {...p}><path d="M12 5v14M5 12h14" /></svg>),
};

/* ---------- pictures for the three role cards (200 x 200) ---------- */
export function DonorArt({ className = '' }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="Stacked trays of baked goods">
      <ellipse cx="100" cy="176" rx="78" ry="10" fill="#3A3619" opacity=".12" />
      <rect x="36" y="124" width="128" height="44" rx="6" fill="#55592A" />
      <rect x="36" y="124" width="128" height="12" rx="6" fill="#9D81A9" />
      <rect x="40" y="78" width="120" height="44" rx="6" fill="#E4A183" />
      <rect x="40" y="78" width="120" height="12" rx="6" fill="#E4A183" />
      <rect x="44" y="34" width="112" height="42" rx="6" fill="#E4A183" />
      <rect x="44" y="34" width="112" height="12" rx="6" fill="#F6E8DB" />
      <path d="M100 66 s-13-8-13-17 a6 6 0 0 1 13-2 a6 6 0 0 1 13 2 c0 9-13 17-13 17z" fill={C.terracotta} />
      <g fill="#FAEEE4" opacity=".55"><circle cx="64" cy="26" r="6" /><circle cx="82" cy="18" r="4" /><circle cx="138" cy="24" r="5" /></g>
      <g stroke="#3A3619" strokeWidth="2.4" strokeLinecap="round" opacity=".35"><path d="M56 150h20M52 100h20M126 148h22M126 98h22" /></g>
    </svg>
  );
}

export function NgoArt({ className = '' }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="A warm bowl of food with a heart">
      <ellipse cx="100" cy="178" rx="70" ry="9" fill="#3A3619" opacity=".12" />
      <path d="M28 104 h144 a72 72 0 0 1 -144 0z" fill={C.terracotta} />
      <path d="M28 104 h144 v10 h-144z" fill="#BC491D" />
      <path d="M40 104 q10-34 36-30 q10-22 36-14 q20-14 38 8 q22 4 24 36z" fill={C.crumb} />
      <g fill={C.leaf}><circle cx="70" cy="86" r="7" /><circle cx="96" cy="74" r="6" /><circle cx="124" cy="84" r="7" /><circle cx="108" cy="96" r="5" /></g>
      <g fill={C.coral}><circle cx="84" cy="96" r="5" /><circle cx="136" cy="98" r="5" /></g>
      <path d="M100 52 s-14-9-14-19 a7 7 0 0 1 14-2 a7 7 0 0 1 14 2 c0 10-14 19-14 19z" fill={C.plum} />
      <g stroke="#FAEEE4" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M58 60 q-8-10 0-20" /><path d="M146 58 q-8-10 0-20" /></g>
    </svg>
  );
}

export function TrustArt({ className = '' }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="A verified crate of food">
      <ellipse cx="100" cy="178" rx="72" ry="9" fill="#3A3619" opacity=".12" />
      <path d="M34 82 L70 56 H168 L132 82z" fill={C.kraftLight} />
      <path d="M132 82 L168 56 V140 L132 168z" fill={C.kraftDark} />
      <rect x="34" y="82" width="98" height="86" rx="8" fill={C.kraft} />
      <rect x="34" y="82" width="98" height="14" rx="8" fill={C.kraftDark} opacity=".35" />
      <circle cx="83" cy="126" r="30" fill={C.plum} />
      <path d="M68 126 l11 11 l21-24" fill="none" stroke="#FAEEE4" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="#FAEEE4" opacity=".6"><circle cx="40" cy="44" r="7" /><circle cx="162" cy="36" r="5" /><circle cx="150" cy="22" r="3" /></g>
    </svg>
  );
}

/* ---------- middle picture of the "how it works" banner (400 x 330) ---------- */
export function TrayScene({ className = '' }) {
  return (
    <svg viewBox="0 0 400 330" className={className} role="img" aria-label="Meals ready for pickup">
      {/* green glass vase with a plant */}
      <rect x="91" y="138" width="26" height="48" rx="7" fill="#55592A" opacity=".92" />
      <ellipse cx="104" cy="222" rx="48" ry="44" fill="#55592A" opacity=".92" />
      <ellipse cx="88" cy="214" rx="9" ry="22" fill="#FAEEE4" opacity=".18" />
      <path d="M104 140 Q 100 96 120 58" stroke="#55592A" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M118 62 q30-16 48 4 q-26 20-48-4z" fill="#55592A" />
      <path d="M108 108 q-30-6-42 14 q26 16 42-14z" fill="#55592A" />
      <path d="M112 86 q26-4 38 14 q-24 12-38-14z" fill="#55592A" />
      {/* amber glass */}
      <path d="M236 120 h58 l-6 90 q-1 12-12 12 h-22 q-11 0-12-12z" fill="#E2A53F" opacity=".75" />
      <path d="M241 140 h48" stroke="#FAEEE4" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
      {/* tray with meal boxes */}
      <path d="M66 258 q0-28 70-28 h132 q70 0 70 28 q0 36-70 36 h-132 q-70 0-70-36z" fill={C.mustard} />
      <ellipse cx="200" cy="254" rx="118" ry="16" fill="#E2A53F" opacity=".5" />
      <rect x="110" y="196" width="68" height="54" rx="9" fill={C.terracotta} />
      <rect x="104" y="188" width="80" height="16" rx="7" fill="#BC491D" />
      <rect x="196" y="204" width="68" height="48" rx="9" fill={C.lavender} />
      <rect x="190" y="196" width="80" height="16" rx="7" fill={C.lavDeep} />
      <path d="M144 226 s-9-6-9-12 a5 5 0 0 1 9-1 a5 5 0 0 1 9 1 c0 6-9 12-9 12z" fill={C.cream} />
      <path d="M230 232 l8 8 l14-16" stroke="#FAEEE4" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* bread with bubbles */}
      <ellipse cx="316" cy="236" rx="38" ry="22" fill={C.crust} />
      <g stroke={C.crumb} strokeWidth="4" strokeLinecap="round" fill="none"><path d="M296 232 q8-9 16 0" /><path d="M318 230 q8-9 16 0" /></g>
      <g fill="#FAEEE4" opacity=".75"><circle cx="300" cy="206" r="9" /><circle cx="322" cy="198" r="7" /><circle cx="342" cy="210" r="6" /><circle cx="312" cy="190" r="4" /></g>
    </svg>
  );
}

/* ---------- panel artwork used on the login and register pages ---------- */
export function AuthArt({ className = '' }) {
  return (
    <svg viewBox="0 0 420 420" className={className} role="img" aria-label="A box of food ready to share">
      <ellipse cx="210" cy="372" rx="120" ry="16" fill="#3A3619" opacity=".12" />
      <path d="M110 190 L150 158 H320 L282 190z" fill={C.kraftLight} />
      <path d="M282 190 L320 158 V300 L282 334z" fill={C.kraftDark} />
      <rect x="110" y="190" width="172" height="144" rx="12" fill={C.kraft} />
      <circle cx="196" cy="262" r="32" fill={C.terracotta} />
      <path d="M196 284 s-20-12-20-26 a10 10 0 0 1 20-3 a10 10 0 0 1 20 3 c0 14-20 26-20 26z" fill={C.cream} />
      <ellipse cx="170" cy="162" rx="48" ry="22" fill={C.crust} transform="rotate(-8 170 162)" />
      <ellipse cx="248" cy="150" rx="40" ry="18" fill={C.crustDark} transform="rotate(10 248 150)" />
      <circle cx="126" cy="150" r="20" fill={C.apple} />
      <path d="M126 130 q2-12 12-14 q-1 10-12 14z" fill={C.leaf} />
      <g fill={C.cream} opacity=".9"><circle cx="70" cy="240" r="9" /><circle cx="92" cy="268" r="5" /><circle cx="352" cy="220" r="8" /><circle cx="338" cy="250" r="5" /></g>
      <path d="M340 120 s-14-9-14-19 a7 7 0 0 1 14-2 a7 7 0 0 1 14 2 c0 10-14 19-14 19z" fill={C.cream} opacity=".95" />
    </svg>
  );
}
