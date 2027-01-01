import {offlineBuild} from './src/lib/offline.mjs';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  integrations:[{name:'observatory-offline',hooks:{'astro:build:done':offlineBuild}}],
  site: 'https://2427272221.github.io',
  base: '/observatory',
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 1000 } },
});
