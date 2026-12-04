'use client';

import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { ShipState } from '@/lib/ciders';

/**
 * Ship-to state filter for the cider page. The states and each cider's
 * exclusions come from VinoShipper's feed (lib/ciders.ts); nothing here is a
 * hand-kept list.
 *
 * Filtered cards are hidden, not unmounted: VinoShipper's injector has
 * already turned their placeholders into Add to Cart controls, and a
 * remounted placeholder would come back empty.
 */

const STORAGE_KEY = 'ob-ship-state';

interface ShipStateValue {
  states: ShipState[];
  /** Selected state code, or '' for all states */
  selected: string;
  setSelected: (abbr: string) => void;
}

const Ctx = createContext<ShipStateValue>({ states: [], selected: '', setSelected: () => {} });

// The choice lives in localStorage so it survives visits. A same-tab event
// tells subscribers when it changes; `storage` covers other tabs.
const CHANGE_EVENT = 'ob-ship-state-change';

function readSaved(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return ''; // storage unavailable (private mode): all states
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function save(abbr: string) {
  try {
    if (abbr) window.localStorage.setItem(STORAGE_KEY, abbr);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function ShipStateProvider({ states, children }: { states: ShipState[]; children: ReactNode }) {
  // Server render and hydration show all states; the saved choice applies after.
  const selected = useSyncExternalStore(subscribe, readSaved, () => '');
  return <Ctx.Provider value={{ states, selected, setSelected: save }}>{children}</Ctx.Provider>;
}

/** True when the state is one we ship to. A state we do not serve filters nothing out. */
function useActiveState(): { selected: string; name: string; served: boolean } {
  const { states, selected } = useContext(Ctx);
  const match = states.find((st) => st.abbr === selected);
  return { selected, name: match?.name ?? selected, served: Boolean(match) };
}

function isHidden(selected: string, served: boolean, notAvailableIn: string[]): boolean {
  return served && notAvailableIn.includes(selected);
}

/** The dropdown plus a one-line answer for the chosen state. */
export function ShipStateSelect({ exclusions }: { exclusions: string[][] }) {
  const { states, selected, setSelected } = useContext(Ctx);
  const { name, served } = useActiveState();
  const total = exclusions.length;
  const available = exclusions.filter((ex) => !isHidden(selected, served, ex)).length;

  let message: string;
  if (!selected) {
    message = `We ship cider to ${states.length} states. Pick yours to see what can ship there.`;
  } else if (!served) {
    message = `We can't ship cider to ${name} yet. Every cider is sold at the farm tasting room.`;
  } else if (available === total) {
    message = `Everything here ships to ${name}.`;
  } else if (available === 0) {
    message = `None of the current ciders can ship to ${name}. They are all sold at the farm tasting room.`;
  } else {
    message = `${available} of ${total} ciders and packs ship to ${name}; the rest are hidden.`;
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      <label className="flex items-center gap-3 text-sm font-semibold text-ink">
        Shipping to
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="min-h-[44px] border border-line bg-paper px-3 py-2 text-sm font-normal text-ink"
        >
          <option value="">All states</option>
          {states.map((st) => (
            <option key={st.abbr} value={st.abbr}>
              {st.name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-[13.5px] text-ink-2" aria-live="polite">
        {message}
      </p>
    </div>
  );
}

/** Wraps one card; hidden when the chosen state is excluded for it. */
export function ShipStateItem({ notAvailableIn, children }: { notAvailableIn: string[]; children: ReactNode }) {
  const { selected, served } = useActiveState();
  return (
    // A class, not the hidden attribute: Tailwind's `grid` would override it.
    <div className={isHidden(selected, served, notAvailableIn) ? 'hidden' : 'grid'}>
      {children}
    </div>
  );
}

/** The cider list heading, counting only the ciders still shown. */
export function ShipStateCiderTitle({ exclusions }: { exclusions: string[][] }) {
  const { selected, served } = useActiveState();
  const n = exclusions.filter((ex) => !isHidden(selected, served, ex)).length;
  return <>{n > 0 ? `${n} ciders from one orchard` : 'The ciders'}</>;
}

/** Shown in place of a grid whose items are all hidden for the chosen state. */
export function ShipStateEmpty({ exclusions, children }: { exclusions: string[][]; children: ReactNode }) {
  const { selected, served } = useActiveState();
  if (exclusions.length === 0) return null;
  const allHidden = exclusions.every((ex) => isHidden(selected, served, ex));
  return allHidden ? <>{children}</> : null;
}
