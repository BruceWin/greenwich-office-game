import { defineConfig } from 'vite';
import { powerApps } from '@microsoft/power-apps-vite/plugin';

export default defineConfig({
  publicDir: 'generated/public',
  base: './',
  plugins: [powerApps()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // The Power Apps host forbids fetch, including the preload polyfill.
    modulePreload: false,
  },
});
