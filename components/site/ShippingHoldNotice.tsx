'use client';

import { useSyncExternalStore } from 'react';
import { getSiteConfig, type SiteConfig } from '@/lib/site-config';
import { FARM_TIME_ZONE } from '@/lib/hours';

/**
 * "Orders placed Dec 1–7 ship on Dec 8" notice, driven by `shippingHold` in
 * config/site-config.json. It checks the date in the browser (Pacific time)
 * so statically rendered pages still turn it on and off on the right days.
 */

type ShippingHold = NonNullable<SiteConfig['shippingHold']>;

function todayPacific(): string {
  // en-CA formats as YYYY-MM-DD, which compares correctly as a string.
  return new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE }).format(new Date());
}

const noSubscribe = () => () => {};

function fmt(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
}

export function shippingHoldMessage(hold: ShippingHold): string {
  const from = fmt(hold.orderedFrom, { month: 'long', day: 'numeric' });
  const sameMonth = hold.orderedFrom.slice(0, 7) === hold.orderedThrough.slice(0, 7);
  const through = fmt(hold.orderedThrough, sameMonth ? { day: 'numeric' } : { month: 'long', day: 'numeric' });
  const ships = fmt(hold.shipsOn, { weekday: 'long', month: 'long', day: 'numeric' });
  return `Cider and lavender orders placed ${from}–${through} will ship on ${ships}.`;
}

export default function ShippingHoldNotice({ className = '' }: { className?: string }) {
  const hold = getSiteConfig().shippingHold;
  // Server render (and hydration) says false; the browser then checks today.
  const active = useSyncExternalStore(
    noSubscribe,
    () => !!hold && todayPacific() >= hold.orderedFrom && todayPacific() <= hold.orderedThrough,
    () => false,
  );

  if (!hold || !active) return null;

  return (
    <p role="status" className={`border-l-2 border-lav bg-paper px-4 py-3 text-sm text-ink ${className}`}>
      {shippingHoldMessage(hold)}
    </p>
  );
}
