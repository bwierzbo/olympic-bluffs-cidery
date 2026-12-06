import { Cider } from '@/lib/ciders';
import CiderCard from './CiderCard';
import { Eyebrow, SectionTitle } from './Section';
import { ShipStateCiderTitle, ShipStateEmpty, ShipStateItem } from './ShipState';

/**
 * The single-bottle grid. Receives the list from the server page (VinoShipper
 * feed via lib/ciders.ts). Packs are shown separately above it. Inside a
 * ShipStateProvider, cards excluded for the chosen ship-to state are hidden.
 */
export default function CiderList({ ciders, buyable = true }: { ciders: Cider[]; buyable?: boolean }) {
  return (
    <div>
      <div className="mb-8">
        <Eyebrow>The ciders</Eyebrow>
        <SectionTitle className="max-w-[22ch]">
          <ShipStateCiderTitle exclusions={ciders.map((c) => c.notAvailableIn)} />
        </SectionTitle>
      </div>

      {ciders.length === 0 ? (
        <p className="text-ink-2">Nothing on the shelf right now.</p>
      ) : (
        <>
          <ShipStateEmpty exclusions={ciders.map((c) => c.notAvailableIn)}>
            <p className="text-ink-2">None of these ciders can ship to that state. They are all sold at the farm tasting room.</p>
          </ShipStateEmpty>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ciders.map((cider, i) => (
              <ShipStateItem key={cider.slug} notAvailableIn={cider.notAvailableIn}>
                <CiderCard cider={cider} priority={i < 3} buyable={buyable} />
              </ShipStateItem>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
