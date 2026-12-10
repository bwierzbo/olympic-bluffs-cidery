'use client';

import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { freeShippingEnds, getFreeShipping, isFreeShippingActive, LAVENDER_SHIPPING_CENTS } from '@/lib/promo';

/**
 * Everything the lavender free-shipping promotion shows: the bar above the
 * header, the band on the home page and the lavender shop, and the small
 * notes on cards, the cart and checkout. All of it reads lib/promo.ts and
 * checks the date in the browser, so it ends on its own the day after the
 * last day even on pages rendered earlier.
 */

const noSubscribe = () => () => {};
const BAR_HEIGHT = '36px';

/** The running promotion, or null. */
export function useFreeShipping() {
  const active = useSyncExternalStore(noSubscribe, isFreeShippingActive, isFreeShippingActive);
  const promo = getFreeShipping();
  return active && promo ? promo : null;
}

const FLAT_RATE = `$${(LAVENDER_SHIPPING_CENTS / 100).toFixed(2)}`;

/** Thin bar above the header, on every public page. */
export function PromoBar() {
  const promo = useFreeShipping();
  const pathname = usePathname();
  const shown = Boolean(promo) && !pathname.startsWith('/admin');

  // The header is fixed, so the page has to know how much taller it got.
  useEffect(() => {
    document.documentElement.style.setProperty('--promo-h', shown ? BAR_HEIGHT : '0px');
  }, [shown]);

  if (!promo || !shown) return null;
  return (
    <Link
      href="/lavender"
      className="group flex h-9 items-center justify-center gap-2 bg-lavender-800 px-4 text-[12.5px] text-cream"
    >
      <Parcel className="h-[15px] w-[15px] flex-shrink-0 opacity-90" />
      <span className="truncate">
        <b className="font-semibold">Lavender ships free</b>
        <span className="opacity-90">
          <span className="hidden sm:inline"> on every lavender shop order</span> through {freeShippingEnds(promo, true)}
        </span>
      </span>
      <span className="hidden underline underline-offset-4 opacity-90 group-hover:opacity-100 sm:inline">Shop lavender</span>
      <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}

/**
 * The promotion's main band: a dark lavender strip with a postage stamp.
 * `compact` is the home page version; the full one opens the lavender shop.
 */
export function FreeShippingBanner({ compact = false, cta = true }: { compact?: boolean; cta?: boolean }) {
  const promo = useFreeShipping();
  if (!promo) return null;
  const ends = freeShippingEnds(promo);

  return (
    <section className="relative overflow-hidden bg-lavender-800 text-cream" aria-label="Free shipping on lavender orders">
      {/* Cancellation lines, the wavy bars a post office prints across a stamp */}
      <svg
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[62%] opacity-[0.13] md:block"
        viewBox="0 0 600 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {[40, 70, 100, 130, 160].map((y) => (
          <path
            key={y}
            d={`M0 ${y} C 50 ${y - 16}, 100 ${y + 16}, 150 ${y} S 250 ${y - 16}, 300 ${y} S 400 ${y + 16}, 450 ${y} S 550 ${y - 16}, 600 ${y}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
        ))}
      </svg>

      <div
        className={`container-x relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between ${
          compact ? 'py-9 sm:py-10' : 'py-12 sm:py-16'
        }`}
      >
        <div className="max-w-[40rem]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lavender-200">
            Now through {ends}
          </p>
          <h2
            className={`mt-2 font-serif leading-[1.02] ${
              compact ? 'text-[clamp(30px,4vw,44px)]' : 'text-[clamp(38px,6vw,68px)]'
            }`}
          >
            Lavender ships <em className="font-light italic text-lavender-200">free</em>
          </h2>
          <p className={`mt-4 max-w-[52ch] leading-relaxed text-cream/85 ${compact ? 'text-[15px]' : 'text-[16px]'}`}>
            Every order from the lavender shop, any size, anywhere in the US. No code and no minimum: the {FLAT_RATE}{' '}
            flat rate comes off at checkout.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            {cta && (
              <Link href={compact ? '/lavender' : '#shop'} className="btn bg-cream text-lavender-900 hover:bg-white">
                Shop lavender
              </Link>
            )}
            <p className="text-xs text-cream/65">
              Lavender shop only. Cider ships separately through VinoShipper.
            </p>
          </div>
        </div>

        <Stamp ends={freeShippingEnds(promo, true)} className={compact ? 'w-[150px] sm:w-[168px]' : 'w-[168px] sm:w-[210px]'} />
      </div>
    </section>
  );
}

/** Small "Ships free" tag for a product photo. */
export function ShipsFreeTag({ className = '' }: { className?: string }) {
  const promo = useFreeShipping();
  if (!promo) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 bg-lavender-800 px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-cream ${className}`}
    >
      <Parcel className="h-3 w-3" />
      Ships free
    </span>
  );
}

/** One-line note for the cart, product page, checkout and confirmation. */
export function FreeShippingNote({ className = '' }: { className?: string }) {
  const promo = useFreeShipping();
  if (!promo) return null;
  return (
    <p role="status" className={`flex items-start gap-2.5 border-l-2 border-lav bg-lav-2 px-4 py-3 text-sm text-ink ${className}`}>
      <Parcel className="mt-0.5 h-4 w-4 flex-shrink-0 text-lav" />
      <span>
        <b className="font-semibold">Shipping is free through {freeShippingEnds(promo)}.</b> Lavender orders, anywhere in
        the US.
      </span>
    </p>
  );
}

/** "$19.95" struck through, then "Free". Falls back to the plain price. */
export function ShippingPrice({ className = '' }: { className?: string }) {
  const promo = useFreeShipping();
  if (!promo) return <span className={className}>{FLAT_RATE}</span>;
  return (
    <span className={className}>
      <s className="mr-1.5 font-normal text-ink-3">{FLAT_RATE}</s>
      <span className="text-lav">Free</span>
    </span>
  );
}

function Parcel({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2 5 8 2l6 3v6l-6 3-6-3V5Z" />
      <path d="M2 5l6 3 6-3M8 8v6M5 3.5l6 3" />
    </svg>
  );
}

/** A perforated stamp with a lavender sprig, and a postmark over its corner. */
function Stamp({ ends, className = '' }: { ends: string; className?: string }) {
  // Buds up the stem, alternating sides, smaller toward the tip.
  const buds = Array.from({ length: 9 }, (_, i) => {
    const y = 96 - i * 8.5;
    const side = i % 2 === 0 ? -1 : 1;
    const size = 6.2 - i * 0.38;
    return { y, x: 70 + side * (6.5 - i * 0.35), size, rotate: side * 28 };
  });

  return (
    <div className={`relative mb-4 ml-[4.5rem] flex-shrink-0 self-start md:mb-0 md:mr-6 md:self-center ${className}`} aria-hidden="true">
      <svg viewBox="0 0 140 172" className="block w-full -rotate-[5deg] drop-shadow-[0_10px_18px_rgba(0,0,0,0.28)]">
        {/* Paper, with the perforations bitten out of the edge */}
        <rect x="4" y="4" width="132" height="164" fill="#f7eedc" />
        <rect
          x="4"
          y="4"
          width="132"
          height="164"
          fill="none"
          stroke="#534a64"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray="0 10.57"
        />
        <rect x="15" y="15" width="110" height="142" fill="none" stroke="#7a6d93" strokeWidth="1" />

        {/* Sprig */}
        <path d="M70 128 C 69 110, 71 70, 70 22" fill="none" stroke="#5e6b5a" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M70 118 C 62 112, 58 104, 57 96" fill="none" stroke="#5e6b5a" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M70 112 C 78 106, 82 99, 83 92" fill="none" stroke="#5e6b5a" strokeWidth="1.3" strokeLinecap="round" />
        {buds.map((b) => (
          <ellipse
            key={b.y}
            cx={b.x}
            cy={b.y}
            rx={b.size * 0.62}
            ry={b.size}
            fill="#7f739a"
            transform={`rotate(${b.rotate} ${b.x} ${b.y})`}
          />
        ))}
        <ellipse cx="70" cy="21" rx="2.4" ry="4.2" fill="#7f739a" />

        <text x="70" y="143" textAnchor="middle" fontSize="10.5" fontWeight="700" letterSpacing="2.1" fill="#443d52" fontFamily="var(--font-figtree), Arial, sans-serif">
          FREE SHIPPING
        </text>
        <text x="24" y="32" fontSize="15" fill="#443d52" fontFamily="var(--font-newsreader), Georgia, serif" fontStyle="italic">
          $0
        </text>
      </svg>

      {/* Postmark */}
      <svg viewBox="0 0 100 100" className="absolute -bottom-[9%] -left-[43%] w-[56%] rotate-[-14deg] text-cream">
        <circle cx="50" cy="50" r="46" fill="#534a64" fillOpacity="0.55" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="50" cy="50" r="31" fill="none" stroke="currentColor" strokeWidth="1" />
        <defs>
          <path id="postmark-arc" d="M50 50 m-38.5 0 a38.5 38.5 0 1 1 77 0 a38.5 38.5 0 1 1 -77 0" />
        </defs>
        <text fontSize="8.2" fontWeight="700" letterSpacing="1.9" fill="currentColor" fontFamily="var(--font-figtree), Arial, sans-serif">
          <textPath href="#postmark-arc" startOffset="2%">
            OLYMPIC BLUFFS · PORT ANGELES WA ·
          </textPath>
        </text>
        <text x="50" y="46" textAnchor="middle" fontSize="8" letterSpacing="1.6" fill="currentColor" fontFamily="var(--font-figtree), Arial, sans-serif">
          THROUGH
        </text>
        <text x="50" y="61" textAnchor="middle" fontSize="15" fill="currentColor" fontFamily="var(--font-newsreader), Georgia, serif">
          {ends}
        </text>
      </svg>
    </div>
  );
}
