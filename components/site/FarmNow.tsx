import Link from 'next/link';
import { Eyebrow, Section } from '@/components/site/Section';
import { getFarmNote } from '@/lib/farm-season';

/** "On the farm now": a seasonal note, or one the owners posted (data/farm-season.json). */
export default function FarmNow() {
  const note = getFarmNote();
  if (!note) return null;

  return (
    <Section tone="lavender" tight>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <Eyebrow className="text-lav">On the farm now{note.posted ? ` · ${note.posted}` : ''}</Eyebrow>
          <h2 className="mt-1.5 font-serif text-[clamp(24px,3vw,32px)] leading-[1.1]">{note.title}</h2>
          <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-2">{note.text}</p>
        </div>
        <Link href="/lavender/bloom" className="btn btn-secondary">
          When the lavender blooms
        </Link>
      </div>
    </Section>
  );
}
