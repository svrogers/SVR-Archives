/**
 * Snippets: the short clips of each song that the site plays.
 * Full songs stay on your machine; only snippets go in the public R2 bucket.
 *
 * Used by both the site (content.config.ts, the entry page) and the upload
 * script (scripts/snippets.ts), so they always agree. Keep this file free of
 * Astro or browser imports.
 */

/** Bucket folder that holds every snippet. */
export const SNIPPET_FOLDER = 'snippets';

/**
 * Where an audio entry's snippet lives in the bucket.
 * "yday morning.wav" -> "snippets/yday morning.mp3"
 */
export function snippetKey(media: string): string {
  const withoutExtension = media.replace(/\.[^./]+$/, '');
  return `${SNIPPET_FOLDER}/${withoutExtension}.mp3`;
}

/**
 * Reads a time from frontmatter as seconds.
 * Accepts a number of seconds (80, 80.5) or a clock time ("1:20", "1:20.5",
 * "0:01:20"). Returns null if the value isn't a time.
 */
export function parseTime(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;

  const text = value.trim();
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);

  const match = text.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!match) return null;
  const [, hours = '0', minutes, seconds] = match;
  if (Number(seconds) >= 60 || (match[1] !== undefined && Number(minutes) >= 60)) return null;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

/** 80.5 -> "1:20.5", for messages. */
export function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round((totalSeconds - minutes * 60) * 100) / 100;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}
