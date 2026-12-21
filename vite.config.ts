import { defineConfig } from 'vitest/config';

/** Lists every built file so the service worker can cache the whole game on first visit. */
function precacheManifest() {
  return {
    name: 'cz-precache',
    generateBundle(_opts: unknown, bundle: Record<string, { fileName: string }>) {
      const files = Object.values(bundle)
        .map((f) => f.fileName)
        .filter((n) => !n.endsWith('.map'))
        .map((n) => `./${n}`);
      files.push('./icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png');
      (this as unknown as { emitFile(f: object): void }).emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(files) });
    },
  };
}

// Relative base so the build works from any folder, a USB stick or GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [precacheManifest()],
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
