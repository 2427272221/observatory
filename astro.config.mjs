import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: 'https://2427272221.github.io',
  base: '/observatory',
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 1000 } },
});
