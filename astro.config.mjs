// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';

export default defineConfig({
  site: 'https://ruthebeat.vercel.app',
  trailingSlash: 'always',
  integrations: [preact()],
  vite: { plugins: [tailwindcss()] },
});
