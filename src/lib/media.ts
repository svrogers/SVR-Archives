/**
 * Builds the public URL for a file stored in the R2 bucket.
 * Entries only store filenames; the bucket address comes from PUBLIC_MEDIA_BASE_URL.
 */
const rawBase: string | undefined = import.meta.env.PUBLIC_MEDIA_BASE_URL;

if (!rawBase) {
  const message =
    'PUBLIC_MEDIA_BASE_URL is not set. Copy .env.example to .env (local) or add it in Cloudflare Pages settings (deploys).';
  // Fail the production build so a deploy never ships broken media links.
  if (import.meta.env.PROD) throw new Error(message);
  console.warn(`[media] ${message}`);
}

const base = (rawBase ?? '').replace(/\/+$/, '');

export function mediaUrl(filename: string): string {
  // Encode each path segment so spaces and other characters in filenames work.
  const path = filename.split('/').map(encodeURIComponent).join('/');
  return `${base}/${path}`;
}
