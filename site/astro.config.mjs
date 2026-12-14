// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://engagement-platform.web.app',
  trailingSlash: 'never',
  compressHTML: true,
  prefetch: true,
  vite: {
    plugins: [tailwindcss()],
  },
});
