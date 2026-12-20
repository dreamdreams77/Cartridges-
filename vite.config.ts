import { defineConfig } from 'vitest/config';

// Relative base so the build works from any folder, a USB stick or GitHub Pages.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1500,
  },
  server: { host: true },
  test: {
    // The simulation must be able to run with no DOM at all.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
