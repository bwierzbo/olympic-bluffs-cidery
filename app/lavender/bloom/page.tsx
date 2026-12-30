import type { Metadata } from 'next';
import Link from 'next/link';
import PhotoHero from '@/components/site/PhotoHero';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';
import { getBloomStages, getFarmNote } from '@/lib/farm-season';
import { formatSeasonDate, getHoursConfig, getWeekSummary } from '@/lib/hours';
import festival from '@/data/festival.json';

// The current stage and note follow the calendar.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'When the lavender blooms · Olympic Bluffs',
  description:
    'When to see lavender in bloom at Olympic Bluffs near Port Angeles and Sequim, Washington: first color in mid-June, peak in mid-July, harvest in August.',
};

export default function BloomPage() {
  const stages = getBloomStages();
  const note = getFarmNote();
  const hours = getHoursConfig();
  const opens = formatSeasonDate(hours.seasonStart);
  const closes = formatSeasonDate(hours.seasonEnd);

  return (
    <>
      <PhotoHero
        size="tall"
        image="/images/farm/lavender-banner.jpg"
        alt="Lavender in bloom in front of the cidery building"
        kicker="Bloom guide"
        title="When the lavender blooms"
        text="Mid-June through August, with the most color usually in mid-July."
        ctas={[
          { label: 'Hours and directions', href: '/visit' },
          { label: 'Shop lavender', href: '/lavender', variant: 'ghost' },
        ]}
      />

      <Section>
        {note && (
          <div className="mb-12 border-l-2 border-lav pl-5">
            <Eyebrow className="text-lav">On the farm now{note.posted ? ` · ${note.posted}` : ''}</Eyebrow>
            <p className="mt-1 font-serif text-2xl leading-snug">{note.title}</p>
            <p className="mt-1.5 max-w-[60ch] leading-relaxed text-ink-2">{note.text}</p>
          </div>
        )}

        <Eyebrow>Week by week</Eyebrow>
        <SectionTitle className="max-w-[22ch]">What you&rsquo;ll see, and when to come</SectionTitle>
        <ol className="mt-8 border-t border-line">
          {stages.map((stage) => (
            <li
              key={stage.name}
              className="grid gap-x-8 gap-y-2 border-b border-line py-6 md:grid-cols-[220px_minmax(0,1fr)_minmax(0,280px)]"
            >
              <div>
                <p className="text-[14px] tabular-nums text-ink-2">{stage.dates}</p>
                {stage.current && <span className="chip mt-2 border-lav text-lav">Usually now</span>}
              </div>
              <div>
                <h3 className="font-serif text-2xl leading-tight">{stage.name}</h3>
                <p className="mt-1.5 max-w-[52ch] leading-relaxed text-ink-2">{stage.see}</p>
              </div>
              <p className="text-[14.5px] leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">Good for:</span> {stage.goodFor}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-5 max-w-[68ch] text-[13.5px] leading-relaxed text-ink-2">
          These are typical dates for lavender around Sequim, from the{' '}
          <a
            href="https://lavenderfestival.com/bloom-season"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-4"
          >
            Sequim Lavender Growers Association
          </a>
          . Every summer runs a little early or late, so call before a long drive.
        </p>
      </Section>

      <Section tone="alt">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <h2 className="font-serif text-2xl">Come see it</h2>
            <p className="mt-2 leading-relaxed text-ink-2">
              The farm is free to enter. We&rsquo;re open {getWeekSummary()}
              {opens && closes ? `, from ${opens} to ${closes}` : ''}.
            </p>
            <Link href="/visit" className="mt-3 inline-block font-semibold underline underline-offset-4">
              Plan your visit
            </Link>
          </div>
          <div>
            <h2 className="font-serif text-2xl">Festival time</h2>
            <p className="mt-2 leading-relaxed text-ink-2">
              The Sequim Lavender Festival is {festival.valley.dates}. It is the busiest lavender weekend of the year.
            </p>
            <Link
              href="/events/lavender-festival"
              className="mt-3 inline-block font-semibold underline underline-offset-4"
            >
              Festival details
            </Link>
          </div>
          <div>
            <h2 className="font-serif text-2xl">Stay on the farm</h2>
            <p className="mt-2 leading-relaxed text-ink-2">
              Salt &amp; Cedar Bed and Breakfast is right here on the farm. July is the time to book early.
            </p>
            <Link href="/stay" className="mt-3 inline-block font-semibold underline underline-offset-4">
              See the B&amp;B
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
