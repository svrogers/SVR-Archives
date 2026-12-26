import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'ogg', 'oga', 'wav', 'flac'];
const VIDEO_EXTENSIONS = ['mp4', 'm4v', 'webm', 'mov'];

/**
 * A filename (or path) inside the R2 bucket, e.g. "summer-demo.mp3".
 * Full URLs are rejected so the bucket address lives in one place:
 * the PUBLIC_MEDIA_BASE_URL environment variable.
 */
const bucketFile = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !value.includes('://') && !value.startsWith('/'), {
    message: 'Use just the filename in the R2 bucket (e.g. "summer-demo.mp3"), not a URL or a path starting with "/".',
  });

/**
 * An entry date written in UK order: day/month/year, e.g. "17/01/2020".
 * "-" or "." also work as separators, and the day and month may be one digit.
 * An ISO date (2020-01-17) is still accepted. Either way the result is
 * midnight UTC on that day.
 */
const ukDate = z.union([z.date(), z.string()]).transform((value, ctx) => {
  if (value instanceof Date) return value;

  const match = value.trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (match) {
    const [, day, month, year] = match.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    // Reject impossible dates such as 31/02/2020, which Date would roll over.
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      return date;
    }
  }

  ctx.addIssue({
    code: 'custom',
    message: `"${value}" isn't a valid date. Use day/month/year, e.g. 17/01/2020.`,
  });
  return z.NEVER;
});

const extensionOf =(file: string) => file.split('.').pop()?.toLowerCase() ?? '';

const entries = defineCollection({
  // Every .md file in src/content/entries becomes an entry.
  // The filename (without .md) is the URL slug: night-bus.md -> /music/night-bus
  loader: glob({ pattern: '**/*.md', base: './src/content/entries' }),
  schema: z
    .object({
      title: z.string().min(1),
      // The date you choose, as DD/MM/YYYY. It is used for sorting, not the file's creation date.
      date: ukDate,
      type: z.enum(['audio', 'video']),
      media: bucketFile,
      cover: bucketFile.optional(),
      tags: z.array(z.string().trim().min(1)).default([]),
      description: z.string().max(280).optional(),
    })
    .superRefine((entry, ctx) => {
      const ext = extensionOf(entry.media);
      const allowed = entry.type === 'audio' ? AUDIO_EXTENSIONS : VIDEO_EXTENSIONS;
      if (!allowed.includes(ext)) {
        ctx.addIssue({
          code: 'custom',
          path: ['media'],
          message: `"${entry.media}" doesn't look like ${entry.type === 'audio' ? 'an audio' : 'a video'} file. Expected one of: ${allowed.join(', ')}.`,
        });
      }
    }),
});

export const collections = { entries };
