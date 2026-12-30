import seasonData from '@/data/farm-season.json';
import { FARM_TIME_ZONE } from '@/lib/hours';

/** Bloom stages and the "On the farm now" note, from data/farm-season.json. */

export interface BloomStage {
  /** Month-day, "06-15" */
  from: string;
  to: string;
  name: string;
  see: string;
  goodFor: string;
}

export interface FarmNote {
  title: string;
  text: string;
  /** "June 20", only on a note the owners posted themselves */
  posted?: string;
}

interface SeasonData {
  ownNote: { date: string; title: string; text: string } | null;
  notes: Array<{ from: string; to: string; title: string; text: string }>;
  bloomStages: BloomStage[];
}

const data = seasonData as unknown as SeasonData;
const OWN_NOTE_DAYS = 21;

/** YYYY-MM-DD on the farm's clock. */
function farmDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FARM_TIME_ZONE }).format(now);
}

function monthDay(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export function getFarmNote(now: Date = new Date()): FarmNote | null {
  const today = farmDay(now);
  const own = data.ownNote;
  if (own) {
    const age = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${own.date}T00:00:00Z`)) / 86_400_000;
    if (age >= 0 && age <= OWN_NOTE_DAYS) return { title: own.title, text: own.text, posted: monthDay(own.date) };
  }
  const md = today.slice(5);
  const note = data.notes.find((n) => md >= n.from && md <= n.to);
  return note ? { title: note.title, text: note.text } : null;
}

export function getBloomStages(now: Date = new Date()): Array<BloomStage & { dates: string; current: boolean }> {
  const md = farmDay(now).slice(5);
  return data.bloomStages.map((s) => ({
    ...s,
    dates: `${monthDay(`2000-${s.from}`)} – ${monthDay(`2000-${s.to}`)}`,
    current: md >= s.from && md <= s.to,
  }));
}
