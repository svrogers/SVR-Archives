# Music Journal

My online music journal and portfolio. Each entry is one song (MP3) or one short video, with notes, shown in order of a date I choose.

- **Site:** [Astro](https://astro.build), static output, plain HTML/CSS. No database.
- **Entries:** Markdown files in `src/content/entries/`.
- **Media:** stored in a public Cloudflare R2 bucket, not in this repo. Entries only reference filenames.
- **Hosting:** Cloudflare Pages, built from GitHub.

## Running it locally

You need Node.js 22.23 or newer (the `.nvmrc` file pins 24).

```sh
npm install
cp .env.example .env      # then put your bucket URL in .env
npm run dev               # http://localhost:4321
npm run check             # type-checks .astro and .ts files and validates entries
npm run build             # builds the static site into dist/
npm run preview           # serves dist/ locally
```

`.env` holds one setting:

```sh
PUBLIC_MEDIA_BASE_URL=https://pub-xxxxxxxxxxxxxxxx.r2.dev
```

The site joins each entry's filename onto this URL. If you move your media later, change this one value. Without it, `npm run dev` prints a warning and `npm run build` stops with an error, so a deploy can't go out with broken links.

## Project layout

```
src/
  content.config.ts        entry schema (frontmatter validation)
  content/entries/         one .md file per entry
  components/Player.astro  the audio/video player (reskin here)
  components/EntryList.astro
  layouts/BaseLayout.astro header, nav, footer
  lib/entries.ts           sorting, grouping by year, date formatting
  lib/media.ts             builds R2 URLs from filenames
  pages/                   /, /journal, /journal/[slug], /about, 404
  styles/global.css        all styles; theme variables at the top
```

## Adding an entry

1. **Audio:** put the full song in your songs folder (`SONGS_DIR`); you'll upload only a snippet of it in step 4. See [Snippets](#snippets). **Video:** upload the file to R2. Either way, upload an optional cover image to R2. See [Uploading media to R2](#uploading-media-to-r2).
2. Create a Markdown file in `src/content/entries/`. The filename becomes the URL: `late-night-idea.md` becomes `/journal/late-night-idea/`. Use lowercase letters, numbers and hyphens.
3. Fill in the frontmatter and write your notes below it:

```md
---
title: Late Night Idea
date: 2017-09-03
type: audio                  # audio or video
media: late-night-idea.mp3   # audio: song filename in SONGS_DIR. video: filename in R2
snippet:                     # audio only: the part the site plays
  start: 1:20                #   seconds (80) or m:ss (1:20)
  length: 30                 #   seconds
cover: late-night-idea.jpg   # optional
tags: [demo, lo-fi]          # optional
description: A one-line summary for lists and previews.   # optional, max 280 characters
---

Your journal notes go here, in normal Markdown.
```

4. Run `npm run dev` to check it, then commit and push. Cloudflare Pages rebuilds the site on every push.

Notes:

- `date` is whatever date you choose, usually when the piece was made. All lists sort by it, newest first.
- `media` and `cover` are filenames only, never full URLs. You can use folders in the bucket (`2017/late-night-idea.mp3`).
- The build checks every entry. A missing title, a full URL in `media`, or a `.mp4` file on an `audio` entry stops the build with a message that names the file and field.
- For audio entries, `cover` is shown above the player. For video entries it is the poster frame shown before playback.
- Audio uses MP3, M4A, AAC, OGG, WAV or FLAC. Video uses MP4, M4V, WebM or MOV. MP3 and H.264 MP4 play in every browser.

## Snippets

The site only ever plays a snippet of each song. Full songs stay on your machine and are never uploaded.

`npm run snippets` reads every audio entry, finds its song in `SONGS_DIR`, and checks the snippet points: the start can't be below 0, the length must be above 0, and the snippet must end before the song does. It then cuts each snippet with ffmpeg (128 kbps MP3, short fade in and out) and uploads it to `snippets/<song name>.mp3` in the bucket, which is where the entry page looks for it. Songs without an entry are ignored. If any entry has a problem, it lists them all and uploads nothing.

```sh
npm run snippets -- --dry-run   # check and cut into .snippets/ to listen to; upload nothing
npm run snippets                # upload new or changed snippets
npm run snippets -- --force     # re-upload every snippet
```

A snippet is only re-uploaded when its song file or snippet points change, so running it often is cheap.

Setup, once:

1. Install [ffmpeg](https://ffmpeg.org/download.html) (it includes ffprobe) and make sure `ffmpeg -version` works in a terminal.
2. In the Cloudflare dashboard, open **R2 → Manage API tokens** and create a token with **Object Read & Write** on this bucket only.
3. Add `SONGS_DIR` and the four `R2_` values to `.env` (see `.env.example`). They're only used by this script, never by the site or Cloudflare Pages.

## Uploading media to R2

### Create the bucket (once)

1. Sign in to the Cloudflare dashboard and open **R2 Object Storage**. You may need to enable R2 and add a payment method, even if you stay on the free tier.
2. Click **Create bucket**, name it (e.g. `music-journal-media`) and keep the default location.

### Option A: the dashboard

1. Open the bucket and click **Upload**.
2. Drag in your files. Use the exact filenames you put in the entry's `media` and `cover` fields.

### Option B: the wrangler CLI

Wrangler is Cloudflare's CLI. `npx` runs it without adding it to this project.

```sh
npx wrangler login     # once, opens a browser to authorise

npx wrangler r2 object put music-journal-media/late-night-idea.mp3 \
  --file ./late-night-idea.mp3 \
  --content-type audio/mpeg \
  --remote
```

- The path is `<bucket>/<filename>`.
- `--remote` uploads to the real bucket. Without it, wrangler writes to a local test copy.
- `--content-type` makes browsers treat the file correctly: `audio/mpeg` for MP3, `video/mp4` for MP4, `image/jpeg` for JPG, `image/png` for PNG.

To delete a file: `npx wrangler r2 object delete music-journal-media/late-night-idea.mp3 --remote`.

## Making the bucket public

The site links straight to files in the bucket, so the bucket needs a public URL. In the bucket, open **Settings**, then choose one option:

- **R2.dev subdomain** (quickest): under **Public Development URL**, click **Enable** and confirm. You get a URL like `https://pub-xxxxxxxx.r2.dev`. Cloudflare rate-limits this URL and intends it for testing, so switch to a custom domain once the site is live.
- **Custom domain** (for production): under **Custom Domains**, click **Add** and enter a subdomain such as `media.yourdomain.com`. The domain must be on your Cloudflare account. See [Adding a custom domain](#adding-a-custom-domain-later).

Set `PUBLIC_MEDIA_BASE_URL` to that URL with no trailing slash, both in `.env` and in Cloudflare Pages.

## Setting CORS on the bucket

The current player uses plain `<audio>` and `<video>` elements, which play files from another domain without any CORS setup. CORS becomes necessary when JavaScript needs to read the audio, for example a waveform or spectrum visualiser in the planned retro player (that player will also need `crossorigin="anonymous"` on the audio element). Setting it up now saves a confusing bug later.

In the bucket, go to **Settings**, then **CORS Policy**, click **Add CORS policy** (or **Edit**), and paste:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:4321",
      "https://your-project.pages.dev"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

Replace `your-project.pages.dev` with your Pages URL, and add your custom domain once you have one. Origins have no trailing slash.

## Deploying to Cloudflare Pages from GitHub

1. Push this folder to a GitHub repository:

   ```sh
   git init
   git add .
   git commit -m "Initial site"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

   `.env` is gitignored, so your local settings stay out of the repo.

2. In the Cloudflare dashboard, open **Workers & Pages**, click **Create**, choose the **Pages** tab, then **Import an existing Git repository**. Authorise GitHub and pick the repo.
3. Build settings:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Under **Environment variables**, add `PUBLIC_MEDIA_BASE_URL` with your bucket URL.
5. Click **Save and Deploy**. The site goes live at `https://<project>.pages.dev`.

After that, every push to `main` deploys automatically, and pushes to other branches get their own preview URLs.

The media URL is written into the HTML at build time. If you change `PUBLIC_MEDIA_BASE_URL` in Pages (**Settings**, then **Variables and Secrets**), redeploy for it to take effect: **Deployments**, then **Retry deployment** on the latest one.

Cloudflare reads the Node version from `.nvmrc`. If a build fails with a Node version error, add an environment variable `NODE_VERSION` set to `24`.

## Adding a custom domain later

1. **Add the domain to Cloudflare.** If you bought it elsewhere, add it under **Websites** (**Add a domain**) on the Free plan and change the nameservers at your registrar to the ones Cloudflare gives you. You can also buy one through Cloudflare Registrar at cost.
2. **Point the site at it.** In your Pages project, open **Custom domains**, click **Set up a custom domain** and enter `yourdomain.com` (and `www.yourdomain.com` if you want it). Cloudflare creates the DNS records and HTTPS certificate.
3. **Point media at it (recommended).** In the R2 bucket's **Settings**, add a custom domain such as `media.yourdomain.com`. Update `PUBLIC_MEDIA_BASE_URL` in Pages and in `.env`, then redeploy. You can then disable the r2.dev URL.
4. **Update CORS.** Add `https://yourdomain.com` (and `https://www.yourdomain.com`) to the bucket's `AllowedOrigins`.
5. **Tell Astro.** In `astro.config.mjs`, uncomment `site` and set it to `https://yourdomain.com`.

## Retheming

All colours, fonts and sizes are CSS variables at the top of `src/styles/global.css`. Change them there.

## Adding the retro React player later

`src/components/Player.astro` is the only place that renders playback, and its comment lists the steps. In short: run `npx astro add react`, create a `RetroPlayer` component that takes the same props (`type`, `src`, `title`, `poster`), and render it from `Player.astro` with `client:visible`. Pages and entries don't change.

## Costs

This setup should cost nothing at personal-site scale. Cloudflare Pages is free for static sites. R2's free tier includes 10 GB of storage each month, and R2 never charges for downloads (egress), so listeners playing your tracks cost nothing. Check Cloudflare's current pricing pages if your library grows past a few gigabytes.

.