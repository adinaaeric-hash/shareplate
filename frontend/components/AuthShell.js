import Link from 'next/link';
import Logo from '@/components/Logo';
import Photo from '@/components/Photo';

// Two-column layout for the login and register pages: a real photo on one side, the form on the other.
export default function AuthShell({ children, photo = 'sharing' }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[5fr_6fr]">
      <aside className="relative hidden overflow-hidden bg-cocoa md:block">
        <Photo name={photo} alt="People sharing a meal" className="anim-zoom-slow absolute inset-0 h-full w-full" width={1200} />
        <div className="absolute inset-0 bg-gradient-to-t from-cocoa/90 via-cocoa/40 to-cocoa/55" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Link href="/"><Logo light /></Link>
          <div className="text-cream">
            <h2 className="anim-fade-up font-display text-4xl font-extrabold leading-tight text-cream">
              Share what is left.<br />Feed who is waiting.
            </h2>
            <p className="mt-3 max-w-sm text-sm text-cream/90">
              SharePlate connects restaurants and bakeries with verified NGOs, so good food reaches people instead of the bin.
            </p>
          </div>
        </div>
      </aside>
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-peach/30 p-6">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-lavender/60" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-mustard/30" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-24 right-10 h-6 w-6 rounded-full bg-plum" />
        <div className="anim-fade-up relative w-full max-w-lg">
          <div className="mb-6 text-center md:hidden"><Link href="/"><Logo /></Link></div>
          {children}
        </div>
      </main>
    </div>
  );
}
