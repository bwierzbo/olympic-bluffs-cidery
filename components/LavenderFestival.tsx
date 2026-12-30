import Link from 'next/link';
import PhotoHero from '@/components/site/PhotoHero';
import NewsletterForm from '@/components/site/NewsletterForm';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';
import { FARM_TIME_ZONE } from '@/lib/hours';
import festivalData from '@/data/festival.json';

interface Highlight {
  title: string;
  text: string;
}

const { valley, lookBack } = festivalData;
const farm = festivalData.farm as { dates: string | null; hours: string | null; highlights: Highlight[] };

const FAQS = [
  { question: 'Does it cost anything to enter the farm?', answer: 'The farm is free to enter.' },
  { question: 'Is there parking?', answer: 'Yes. We park cars in one of our grassy fields, close to everything.' },
  {
    question: 'Are dogs allowed?',
    answer: 'Leashed dogs are welcome on the farm. Please clean up after them and give other guests some space.',
  },
  { question: 'Where is the farm?', answer: '1025 Finn Hall Road, Port Angeles, off Old Olympic Highway.' },
];

/** Google Calendar wants an exclusive end date for all-day events. */
function googleCalendarUrl(): string {
  const end = new Date(`${valley.end}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  const compact = (iso: string) => iso.replace(/-/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Sequim Lavender Festival',
    dates: `${compact(valley.start)}/${compact(end.toISOString().slice(0, 10))}`,
    location: `${valley.place}, WA`,
    details: 'https://www.olympicbluffs.com/events/lavender-festival',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function Highlights({ items }: { items: Highlight[] }) {
  return (
    <ul className="mt-8 grid gap-8 border-t border-line pt-8 md:grid-cols-3">
      {items.map((item) => (
        <li key={item.title}>
          <h3 className="font-serif text-xl leading-tight">{item.title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** The annual festival page. Everything that changes each year is in data/festival.json. */
export default function LavenderFestival() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE }).format(new Date());
  const over = today > valley.end;

  return (
    <>
      <PhotoHero
        size="tall"
        image="/images/farm/lavender-banner.jpg"
        alt="Rows of lavender on the farm with the Olympic Mountains behind"
        kicker="Lavender Festival"
        title={over ? 'Thank you for a wonderful festival' : valley.dates}
        text={
          over
            ? 'The next dates will be here as soon as they are set.'
            : 'The biggest lavender weekend of the year, in Sequim and out here on the bluffs.'
        }
      />

      {!over && (
        <Section>
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <Eyebrow>In Sequim</Eyebrow>
              <SectionTitle size="sm">The {valley.edition} Sequim Lavender Festival</SectionTitle>
              <p className="mt-4 max-w-[56ch] leading-relaxed text-ink-2">
                The street fair, music and workshops are at the park in Sequim, put on by the Sequim Lavender Growers
                Association. We are one of its member farms.
              </p>
              <dl className="mt-6 border-t border-line text-[15px]">
                {[
                  ['When', valley.dates],
                  ['Hours', valley.hours],
                  ['Where', valley.place],
                ].map(([term, value]) => (
                  <div key={term} className="flex gap-6 border-b border-line py-2.5">
                    <dt className="w-16 shrink-0 text-ink-2">{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={googleCalendarUrl()} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Add to Google Calendar
                </a>
                <a href={valley.calendarFile} className="btn btn-secondary">
                  Apple or Outlook
                </a>
              </div>
              <a
                href={valley.url}
                target="_blank"
                rel="noopener"
                className="mt-5 inline-block font-semibold underline underline-offset-4"
              >
                More at lavenderfestival.com
              </a>
            </div>

            <div>
              <Eyebrow>On our farm</Eyebrow>
              <SectionTitle size="sm">Festival weekend at Olympic Bluffs</SectionTitle>
              {farm.dates ? (
                <p className="mt-4 max-w-[56ch] font-serif text-xl leading-relaxed">
                  {farm.dates}
                  {farm.hours ? ` · ${farm.hours}` : ''}
                </p>
              ) : (
                <p className="mt-4 max-w-[56ch] leading-relaxed text-ink-2">
                  Our own schedule for the weekend isn&rsquo;t set yet. Leave your email below and we&rsquo;ll send it
                  when it is.
                </p>
              )}
              <p className="mt-4 max-w-[56ch] leading-relaxed text-ink-2">
                We&rsquo;re a short drive west of the park, on the bluffs in Port Angeles, with 3,800 lavender plants, the
                boutique and the cidery in one place.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/lavender/bloom" className="btn btn-secondary">
                  When the lavender blooms
                </Link>
                <Link href="/stay" className="btn btn-secondary">
                  Stay on the farm
                </Link>
              </div>
            </div>
          </div>
          {farm.highlights.length > 0 && <Highlights items={farm.highlights} />}
        </Section>
      )}

      <Section tone="dark" tight>
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-[clamp(24px,3vw,32px)] leading-[1.1]">Get the festival schedule by email</h2>
            <p className="mt-2 max-w-[48ch] leading-relaxed text-white/80">
              You&rsquo;ll join our farm newsletter, a few notes a year. Unsubscribe any time.
            </p>
          </div>
          <div className="max-w-md">
            <NewsletterForm source="festival" />
          </div>
        </div>
      </Section>

      <Section tone="lavender">
        <Eyebrow className="text-lav">Last time</Eyebrow>
        <SectionTitle size="sm">What {lookBack.year} looked like on the farm</SectionTitle>
        <Highlights items={lookBack.items} />
      </Section>

      <Section>
        <Eyebrow>Good to know</Eyebrow>
        <dl className="mt-4 grid gap-x-12 border-t border-line md:grid-cols-2">
          {FAQS.map((faq) => (
            <div key={faq.question} className="border-b border-line py-5">
              <dt className="font-serif text-[19px] leading-snug">{faq.question}</dt>
              <dd className="mt-1.5 leading-relaxed text-ink-2">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
