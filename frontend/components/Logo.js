import { C } from '@/components/Illustrations';

// Stacked wordmark for the landing page, compact one-line version for the app.
export default function Logo({ stacked = false, light = false, small = false }) {
  const ink = light ? 'text-cream' : 'text-olive';
  if (stacked) {
    return (
      <div className="text-center leading-none">
        <div className={`relative inline-block font-display font-black uppercase leading-[0.86] tracking-tight ${small ? 'text-3xl sm:text-4xl' : 'text-[2.6rem] sm:text-5xl'} ${ink}`}>
          Share<br />Plate
          <span className="absolute -right-3 top-1 h-3 w-3 rounded-full" style={{ background: C.plum }} />
        </div>
        <div className={`${small ? 'mt-1.5' : 'mt-2'} flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.3em] ${ink}`}>
          <span className="h-px w-4 bg-current" /> Smart food allocation <span className="h-px w-4 bg-current" />
        </div>
      </div>
    );
  }
  return (
    <span className={`relative inline-block font-display text-2xl font-black tracking-tight ${ink}`}>
      SharePlate
      <span className="absolute -right-2 top-0.5 h-2 w-2 rounded-full" style={{ background: C.plum }} />
    </span>
  );
}
