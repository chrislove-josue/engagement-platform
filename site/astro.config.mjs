// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = (env.PUBLIC_SITE_URL || 'https://engagement-platform.web.app').replace(/\/$/, '');

  return {
    site: siteUrl,
    trailingSlash: 'never',
    compressHTML: true,
    prefetch: true,
    integrations: [sitemap()],
    vite: {
      plugins: [tailwindcss()],
    },
  };
});
