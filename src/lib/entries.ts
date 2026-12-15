import { getCollection, type CollectionEntry } from 'astro:content';

export type Entry = CollectionEntry<'entries'>;

/** All entries, newest first by the date set in each entry's frontmatter. */
export async function getSortedEntries(): Promise<Entry[]> {
  const entries = await getCollection('entries');
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** Groups already-sorted entries by year, keeping their order. */
export function groupByYear(entries: Entry[]): { year: number; entries: Entry[] }[] {
  const groups: { year: number; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const year = entry.data.date.getUTCFullYear();
    const last = groups.at(-1);
    if (last && last.year === year) last.entries.push(entry);
    else groups.push({ year, entries: [entry] });
  }
  return groups;
}

// Frontmatter dates like 2019-06-14 are read as midnight UTC, so format in UTC
// to avoid showing the previous day in time zones behind UTC.
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function formatDate(date: Date): string {
  return longDate.format(date);
}

/** YYYY-MM-DD, for <time datetime="..."> */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
