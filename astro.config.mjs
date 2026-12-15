// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // Static HTML output, which is what Cloudflare Pages serves.
  // Set this to your real URL once you have one (used for canonical links).
  // site: 'https://example.com',
  // Later, to add a React island (e.g. the retro player), run:
  //   npx astro add react
  // That installs @astrojs/react and adds `integrations: [react()]` here.
  output: 'static',

  integrations: [react()]
});