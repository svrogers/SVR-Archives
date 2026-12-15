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

const extensionOf = (file: string) => file.split('.').pop()?.toLowerCase() ?? '';

const entries = defineCollection({
  // Every .md file in src/content/entries becomes an entry.
  // The filename (without .md) is the URL slug: night-bus.md -> /journal/night-bus
  loader: glob({ pattern: '**/*.md', base: './src/content/entries' }),
  schema: z
    .object({
      title: z.string().min(1),
      // The date you choose. It is used for sorting, not the file's creation date.
      date: z.coerce.date(),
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
