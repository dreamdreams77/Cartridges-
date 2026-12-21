import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

function countLines(dir: string): { files: number; lines: number } {
  let files = 0;
  let lines = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      const r = countLines(p);
      files += r.files;
      lines += r.lines;
    } else if (name.endsWith('.ts')) {
      files++;
      lines += readFileSync(p, 'utf8').split('\n').length - 1;
    }
  }
  return { files, lines };
}

/** Facts about this build, shown in the Developer's Room. Never fails the build if git is missing. */
function buildInfo() {
  let commit = 'dev';
  try {
    commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev';
  } catch {
    // Not a git checkout (a downloaded zip, for instance).
  }
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string; dependencies?: Record<string, string> };
  const src = countLines('src');
  const tests = countLines('tests');
  return {
    version: pkg.version,
    commit,
    date: new Date().toISOString().slice(0, 10),
    sourceFiles: src.files,
    sourceLines: src.lines,
    testLines: tests.lines,
    runtimeDependencies: Object.keys(pkg.dependencies ?? {}).length,
  };
}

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
  define: { __BUILD__: JSON.stringify(buildInfo()) },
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
