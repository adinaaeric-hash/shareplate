// Small line icons (24x24, drawn with the current text colour).
const P = (d) => <path d={d} />;
const ICONS = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></>,
  clipboard: <><rect x="8" y="2" width="8" height="4" rx="1" />{P('M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2')}{P('M9 12h6M9 16h6')}</>,
  box: <>{P('M21 8l-9-5-9 5 9 5 9-5z')}{P('M3 8v8l9 5 9-5V8M12 13v8')}</>,
  users: <>{P('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2')}<circle cx="9" cy="7" r="4" />{P('M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8')}</>,
  clock: <><circle cx="12" cy="12" r="9" />{P('M12 7v5l3 2')}</>,
  bell: <>{P('M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9')}{P('M13.7 21a2 2 0 0 1-3.4 0')}</>,
  user: <>{P('M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2')}<circle cx="12" cy="7" r="4" /></>,
  logout: <>{P('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4')}{P('M16 17l5-5-5-5M21 12H9')}</>,
  truck: <>{P('M1 3h15v13H1zM16 8h4l3 3v5h-7z')}<circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></>,
  leaf: <>{P('M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z')}{P('M2 21c0-3 1.9-5.4 5.2-6.5C10 13.7 12 12 13 10')}</>,
  heart: P('M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z'),
  store: <>{P('M3 9l1-5h16l1 5')}{P('M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0')}{P('M5 12v8h14v-8M10 20v-5h4v5')}</>,
  shield: <>{P('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z')}{P('M9 12l2 2 4-4')}</>,
  chart: <>{P('M3 3v18h18')}{P('M7 16v-5M12 16V7M17 16v-8')}</>,
  plus: P('M12 5v14M5 12h14'),
  camera: <>{P('M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z')}<circle cx="12" cy="13" r="4" /></>,
  check: P('M20 6L9 17l-5-5'),
  pin: <>{P('M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z')}<circle cx="12" cy="10" r="3" /></>,
  phone: P('M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'),
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" />{P('M22 7l-10 6L2 7')}</>,
  globe: <><circle cx="12" cy="12" r="10" />{P('M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20')}</>,
  menu: P('M3 6h18M3 12h18M3 18h18'),
  x: P('M18 6L6 18M6 6l12 12'),
  flag: P('M4 22V4M4 4h13l-2 4 2 4H4'),
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" />{P('M16 2v4M8 2v4M3 10h18')}</>,
  arrow: P('M5 12h14M13 6l6 6-6 6'),
  edit: P('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'),
  utensils: <>{P('M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2M6 2v20')}{P('M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7')}</>,
  activity: P('M22 12h-4l-3 9L9 3l-3 9H2'),
  list: P('M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'),
  eye: <>{P('M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z')}<circle cx="12" cy="12" r="3" /></>,
  eyeOff: <>{P('M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.1-5.9M9.9 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a18.6 18.6 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20')}</>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" />{P('M8 11V7a4 4 0 0 1 8 0v4')}</>,
  search: <><circle cx="11" cy="11" r="7" />{P('M21 21l-4.3-4.3')}</>,
};

export default function Icon({ name, className = 'h-5 w-5', strokeWidth = 1.8 }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round"
         strokeLinejoin="round" className={className} aria-hidden="true">
      {ICONS[name] || ICONS.box}
    </svg>
  );
}
