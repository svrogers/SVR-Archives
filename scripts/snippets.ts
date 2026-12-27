/// <reference types="node" />
/**
 * Cuts a snippet of each audio entry's song and uploads it to the R2 bucket.
 *
 *   npm run snippets              check, cut and upload what changed
 *   npm run snippets -- --dry-run check and cut, but upload nothing
 *   npm run snippets -- --force   upload every snippet, even unchanged ones
 *
 * Only songs that have an entry are touched. For each audio entry it:
 *   1. finds the song (the entry's `media`) in SONGS_DIR,
 *   2. checks `snippet.start` and `snippet.length` against the song's length,
 *   3. cuts the snippet to .snippets/ with ffmpeg (MP3, short fades),
 *   4. uploads it to snippets/<song name>.mp3 in the bucket, unless the copy
 *      there was made from the same song with the same settings.
 * If any entry has a problem, it lists them all and uploads nothing.
 *
 * Needs ffmpeg and ffprobe on PATH, and these in .env (see .env.example):
 *   SONGS_DIR, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
 */
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { parse as parseYaml } from 'yaml';
import { formatTime, parseTime, snippetKey } from '../src/lib/snippet.ts';

const run = promisify(execFile);

const ENTRIES_DIR = 'src/content/entries';
const OUT_DIR = '.snippets';

/** Encoding settings. Changing any of these re-uploads every snippet. */
const ENCODE = { bitrate: '128k', fadeIn: 0.5, fadeOut: 1.5 };

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const force = args.has('--force');

interface Job {
  entryFile: string;
  title: string;
  songPath: string;
  start: number;
  length: number;
  key: string;
  outPath: string;
}

// ---------- read and check every audio entry ----------

async function findEntryFiles(dir: string): Promise<string[]> {
  const names = await readdir(dir, { recursive: true });
  return names.filter((name) => name.endsWith('.md')).map((name) => path.join(dir, name));
}

function readFrontmatter(text: string): Record<string, unknown> {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const data = parseYaml(match[1]);
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

async function songDuration(file: string): Promise<number> {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'csv=p=0',
    file,
  ]);
  const seconds = Number(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`ffprobe couldn't read the length of ${file}`);
  return seconds;
}

async function planJobs(songsDir: string): Promise<{ jobs: Job[]; problems: string[] }> {
  const jobs: Job[] = [];
  const problems: string[] = [];

  for (const entryFile of await findEntryFiles(ENTRIES_DIR)) {
    const name = path.relative(ENTRIES_DIR, entryFile);
    const problem = (message: string) => problems.push(`${name}: ${message}`);

    let data: Record<string, unknown>;
    try {
      data = readFrontmatter(await readFile(entryFile, 'utf8'));
    } catch (error) {
      problem(`couldn't read the frontmatter (${(error as Error).message})`);
      continue;
    }
    if (data.type !== 'audio') continue;

    const media = typeof data.media === 'string' ? data.media.trim() : '';
    if (!media) {
      problem('no `media` (the song\'s filename in your songs folder).');
      continue;
    }

    const songPath = path.join(songsDir, media);
    if (!existsSync(songPath)) {
      problem(`song "${media}" isn't in ${songsDir}.`);
      continue;
    }

    const snippet = data.snippet as { start?: unknown; length?: unknown } | undefined;
    if (!snippet || typeof snippet !== 'object') {
      problem('no `snippet`. Add, for example:\n    snippet:\n      start: 1:20\n      length: 30');
      continue;
    }

    const start = parseTime(snippet.start);
    const length = parseTime(snippet.length);
    if (start === null) problem(`snippet.start "${snippet.start}" isn't a time. Use seconds (80) or m:ss (1:20).`);
    if (length === null) problem(`snippet.length "${snippet.length}" isn't a time. Use seconds (30) or m:ss (0:30).`);
    if (start === null || length === null) continue;

    if (start < 0) problem(`snippet.start is ${start}; it can't be less than 0.`);
    if (length <= 0) problem(`snippet.length is ${length}; it must be more than 0.`);
    if (start < 0 || length <= 0) continue;

    let duration: number;
    try {
      duration = await songDuration(songPath);
    } catch (error) {
      problem((error as Error).message);
      continue;
    }

    if (start >= duration) {
      problem(`snippet.start (${formatTime(start)}) is at or past the end of the song (${formatTime(duration)}).`);
      continue;
    }
    if (start + length > duration) {
      problem(
        `the snippet runs past the end of the song: ${formatTime(start)} + ${length}s ends at ` +
          `${formatTime(start + length)}, but the song is ${formatTime(duration)}. ` +
          `The longest snippet from that start is ${Math.floor((duration - start) * 100) / 100}s.`,
      );
      continue;
    }

    const key = snippetKey(media);
    jobs.push({
      entryFile: name,
      title: typeof data.title === 'string' ? data.title : name,
      songPath,
      start,
      length,
      key,
      outPath: path.join(OUT_DIR, key),
    });
  }

  return { jobs, problems };
}

// ---------- cut, compare, upload ----------

/** Identifies what a snippet was made from: the song's bytes plus every setting. */
async function fingerprint(job: Job): Promise<string> {
  const hash = createHash('sha256');
  hash.update(await readFile(job.songPath));
  hash.update(JSON.stringify({ start: job.start, length: job.length, ...ENCODE }));
  return hash.digest('hex');
}

async function cut(job: Job): Promise<void> {
  await mkdir(path.dirname(job.outPath), { recursive: true });
  const fadeIn = Math.min(ENCODE.fadeIn, job.length / 4);
  const fadeOut = Math.min(ENCODE.fadeOut, job.length / 4);
  await run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', String(job.start),
    '-t', String(job.length),
    '-i', job.songPath,
    '-vn', // drop embedded cover art
    '-map_metadata', '-1', // drop tags from the full song
    '-af', `afade=t=in:d=${fadeIn},afade=t=out:st=${job.length - fadeOut}:d=${fadeOut}`,
    '-c:a', 'libmp3lame',
    '-b:a', ENCODE.bitrate,
    job.outPath,
  ]);
}

function makeClient(): { client: S3Client; bucket: string } | null {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null;
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return { client, bucket: R2_BUCKET };
}

/** The fingerprint stored with the snippet already in the bucket, or null. */
async function uploadedFingerprint(client: S3Client, bucket: string, key: string): Promise<string | null> {
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.Metadata?.['source-hash'] ?? null;
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return null;
    throw error;
  }
}

async function upload(client: S3Client, bucket: string, job: Job, hash: string): Promise<void> {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: job.key,
      Body: await readFile(job.outPath),
      ContentType: 'audio/mpeg',
      // Short cache, so a re-cut snippet shows up within the hour.
      CacheControl: 'public, max-age=3600',
      Metadata: { 'source-hash': hash },
    }),
  );
}

// ---------- main ----------

async function main(): Promise<void> {
  const songsDir = process.env.SONGS_DIR;
  if (!songsDir) throw new Error('SONGS_DIR is not set. Add it to .env (see .env.example).');
  if (!existsSync(songsDir)) throw new Error(`SONGS_DIR "${songsDir}" doesn't exist.`);

  const r2 = makeClient();
  if (!r2 && !dryRun) {
    throw new Error(
      'R2 settings are missing. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET to .env, ' +
        'or run with --dry-run to only check and cut.',
    );
  }

  console.log(`Checking audio entries against ${songsDir}...`);
  const { jobs, problems } = await planJobs(songsDir);

  if (problems.length > 0) {
    console.error(`\n${problems.length} problem(s). Nothing was cut or uploaded:\n`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exitCode = 1;
    return;
  }
  if (jobs.length === 0) {
    console.log('No audio entries found.');
    return;
  }

  const counts = { uploaded: 0, unchanged: 0, cut: 0 };
  for (const job of jobs) {
    const label = `${job.title} (${formatTime(job.start)} for ${job.length}s) -> ${job.key}`;
    const hash = await fingerprint(job);

    if (r2 && !force) {
      const existing = await uploadedFingerprint(r2.client, r2.bucket, job.key);
      if (existing === hash) {
        console.log(`  = unchanged  ${label}`);
        counts.unchanged++;
        continue;
      }
    }

    await cut(job);
    counts.cut++;

    if (dryRun || !r2) {
      console.log(`  ~ cut only   ${label}  [${job.outPath}]`);
      continue;
    }
    await upload(r2.client, r2.bucket, job, hash);
    console.log(`  ↑ uploaded   ${label}`);
    counts.uploaded++;
  }

  console.log(
    `\nDone: ${counts.uploaded} uploaded, ${counts.unchanged} unchanged, ${counts.cut} cut.` +
      (dryRun ? ' (dry run: nothing uploaded; listen to the cuts in .snippets/)' : ''),
  );
}

main().catch((error: unknown) => {
  console.error(`\n✗ ${(error as Error).message}`);
  process.exitCode = 1;
});
