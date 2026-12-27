/**
 * The two sites that share this dashboard. Used for journal articles
 * (keystatic.config.ts "Show on") and for the separate newsletter lists.
 */
export const SITES = {
  'olympic-bluffs': { label: 'Olympic Bluffs', url: 'https://www.olympicbluffs.com' },
  'salt-and-cedar': { label: 'Salt & Cedar', url: 'https://www.saltandcedarbedandbreakfast.com' },
} as const;

export type SiteKey = keyof typeof SITES;

export const SITE_KEYS = Object.keys(SITES) as SiteKey[];

export function isSiteKey(value: unknown): value is SiteKey {
  return typeof value === 'string' && Object.hasOwn(SITES, value);
}
