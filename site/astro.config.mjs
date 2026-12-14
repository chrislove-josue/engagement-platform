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
  },
});
