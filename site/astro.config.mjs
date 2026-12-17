// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const env = loadEnv(mode, process.cwd(), '');
const siteUrl = (
  process.env.PUBLIC_SITE_URL ||
  env.PUBLIC_SITE_URL ||
  'https://engagement-platform.web.app'
).replace(/\/$/, '');

export default defineConfig({
  site: siteUrl,
  trailingSlash: 'never',
  compressHTML: true,
  prefetch: true,
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Auth + Firestore sont volontairement partagés entre les pages du
      // tableau de bord : un seul chunk vendu (~590 Ko) est attendu.
      chunkSizeWarningLimit: 650,
    },
  },
});
