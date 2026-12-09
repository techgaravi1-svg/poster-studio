import { useEffect, useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';

// ==============================================================================
// "PARTNER WITH US" LANDING (/partner): why sell on DUNGEONS, the seller journey
// and seller tools. "Start Selling" opens the partner request form.
// ==============================================================================

const WHY = [
  { icon: '🔭', title: 'Opportunity', text: 'Reach 1 lakh+ shoppers across 300+ pincodes, plus access to our seasonal drops and sale events.' },
  { icon: '✨', title: 'Custom Products', text: 'Only on Dungeons: customers design their own posters, lights and decor, and your product becomes the canvas.' },
  { icon: '👆', title: 'Ease of Doing Business', text: 'Create your seller account in under 10 minutes with just 1 product and a valid GSTIN.' },
  { icon: '📈', title: 'Growth', text: 'Early sellers get featured placement on our homepage and in launch campaigns, so your products get seen from day one.' },
];

const JOURNEY = [
  { icon: '🏪', title: 'Create', text: 'Register in just 10 mins with valid GST, address & bank details' },
  { icon: '🖼️', title: 'List', text: 'List your products (min 1 no.) that you want to sell on Dungeons.' },
  { icon: '🛒', title: 'Orders', text: 'Receive orders from Dungeons customers across India.' },
  { icon: '📦', title: 'Shipment', text: 'We make delivery of your products stress free.' },
  { icon: '💸', title: 'Payment', text: 'Receive payment within 7 days of your order being delivered.' },
];

const TOOLS = [
  { icon: '🎨', title: 'Custom product builder', text: 'Let buyers personalise your products.' },
  { icon: '📊', title: 'Seller dashboard', text: 'Track orders, payouts and performance.' },
  { icon: '🚀', title: 'Promotions', text: 'Boost visibility during drops and sales.' },
];

function IconTile({ icon, size = 'md' }: { icon: string; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-16 w-16 text-[34px] md:h-[72px] md:w-[72px]' : 'h-12 w-12 text-2xl';
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-2xl bg-slate-100 ${box}`}>
      {icon}
    </span>
  );
}

function StartButton({ onStart, className = '' }: { onStart: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onStart}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 font-bold text-white transition hover:bg-slate-800 ${className}`}
    >
      Start Selling <ArrowRight size={16} />
    </button>
  );
}

export function PartnerLanding({ onStart }: { onStart: () => void }) {
  // Pin the "Sell on DUNGEONS" bar just under the site's fixed header
  const [barTop, setBarTop] = useState(64);
  useEffect(() => {
    const measure = () => {
      const h = (document.querySelector('.postgenz-header') as HTMLElement | null)?.offsetHeight;
      if (h) setBarTop(h);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  return (
    <main className="seller-scope bg-[#f8f9fa] pb-16" style={{ paddingBottom: '56px' }}>
      {/* Pinned "Sell on DUNGEONS" bar */}
      {/* fixed (not sticky): the page wrapper hides overflow, which disables sticky positioning */}
      <div className="h-[64px] md:h-[72px]" aria-hidden="true" />
      <div className="fixed left-0 right-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur" style={{ top: barTop }}>
        <div className="mx-auto flex h-[64px] max-w-4xl items-center justify-between gap-3 px-4 md:h-[72px]">
          <div className="flex flex-col leading-none">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600">Sell on</span>
            <img
              src="https://res.cloudinary.com/pyjyrmry/image/upload/f_auto,q_85,w_360/v1793349716/dungeons_store_assets/header-logo_b11022.png"
              alt="DUNGEONS"
              width="140"
              height="34"
              className="mt-1 h-7 w-auto md:h-8"
            />
          </div>
          <StartButton onStart={onStart} className="h-11 text-sm md:h-12 md:px-7 md:text-base" />
        </div>
      </div>

      <div className="mx-auto flex max-w-4xl flex-col gap-10 px-4 pt-8 md:gap-14 md:pt-12">
        {/* Why sell */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col items-center text-center">
            <img src="/assets/dungeons-splash-4k.png" alt="DUNGEONS - Within the Dungeons, Treasures Await" width="318" height="224" className="w-56 md:w-72" />
          </div>
          <div>
            <h1 className="text-3xl font-black leading-tight text-slate-900 md:text-4xl">
              Why sell <span className="text-sky-600">on Dungeons?</span>
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              Dungeons is where people come to build rooms that feel like theirs. Put your products in front of them.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {WHY.map((w) => (
              <div key={w.title} className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <div className="flex items-center gap-4">
                  <IconTile icon={w.icon} />
                  <h2 className="text-xl font-black text-slate-900">{w.title}</h2>
                </div>
                <p className="text-[15px] leading-relaxed text-slate-600">{w.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Journey */}
        <section className="flex flex-col gap-5">
          <div>
            <h2 className="text-3xl font-black leading-tight text-slate-900 md:text-4xl">
              Your Journey <span className="text-sky-600">on Dungeons</span>
            </h2>
            <p className="mt-3 text-base text-slate-600">Starting your online business with Dungeons is easy.</p>
          </div>
          <ol className="flex flex-col gap-4">
            {JOURNEY.map((j, i) => (
              <li key={j.title} className="flex items-center gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <IconTile icon={j.icon} size="lg" />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold text-slate-400">STEP {i + 1}</span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900">{j.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{j.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <a
            href="/downloads/Dungeons-Seller-Launch-Kit.pdf"
            download="Dungeons-Seller-Launch-Kit.pdf"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-bold text-white transition hover:bg-slate-800"
            style={{ color: '#ffffff', textDecoration: 'none' }}
          >
            Download Brochure <Download size={16} />
          </a>
        </section>

        {/* Tools */}
        <section className="rounded-3xl bg-slate-900 p-6 text-white md:p-8">
          <h2 className="text-2xl font-black leading-tight md:text-3xl">
            Access our tools to <span className="text-sky-400">grow faster</span> on Dungeons
          </h2>
          <ul className="mt-6 flex flex-col gap-5">
            {TOOLS.map((t) => (
              <li key={t.title} className="flex items-start gap-4">
                <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-2xl">
                  {t.icon}
                </span>
                <div>
                  <div className="text-base font-bold text-white">{t.title}</div>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-slate-300">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onStart}
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 font-bold text-slate-900 transition hover:bg-slate-100 sm:w-auto"
          >
            Start Selling <ArrowRight size={16} />
          </button>
        </section>
      </div>
    </main>
  );
}
