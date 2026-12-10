import { getSiteConfig, type SiteConfig } from '@/lib/site-config';
import { FARM_TIME_ZONE } from '@/lib/hours';

/**
 * Free shipping on the lavender shop for a run of days, driven by
 * `lavenderFreeShipping` in config/site-config.json. Cider is not part of it:
 * cider checks out through VinoShipper, which sets its own shipping.
 *
 * The same check decides what the pages say and what checkout charges.
 */

export const LAVENDER_SHIPPING_CENTS = 1995; // flat rate when no promotion is running

type FreeShipping = NonNullable<SiteConfig['lavenderFreeShipping']>;

/** YYYY-MM-DD on the farm's clock; compares correctly as a string. */
function pacificDay(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE }).format(at);
}

export function getFreeShipping(): FreeShipping | null {
  return getSiteConfig().lavenderFreeShipping ?? null;
}

/** True from the first day through the end of the last day, Pacific time. */
export function isFreeShippingActive(at: Date = new Date()): boolean {
  const promo = getFreeShipping();
  if (!promo) return false;
  const day = pacificDay(at);
  return day >= promo.from && day <= promo.through;
}

/** What shipping a lavender order costs at this moment. */
export function lavenderShippingCents(at: Date = new Date()): number {
  return isFreeShippingActive(at) ? 0 : LAVENDER_SHIPPING_CENTS;
}

/** "January 15" */
export function freeShippingEnds(promo: FreeShipping, short = false): string {
  return new Date(`${promo.through}T12:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: short ? 'short' : 'long',
    day: 'numeric',
  });
}
