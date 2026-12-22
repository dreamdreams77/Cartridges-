import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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

/**
 * Writes this build's file list and a fingerprint of their contents into sw.js. The fingerprint
 * names the offline cache, so every release is downloaded and kept as one complete set.
 */
function offlineFiles() {
  return {
    name: 'cz-offline',
    writeBundle(opts: { dir?: string }, bundle: Record<string, { fileName: string }>) {
      const dir = opts.dir ?? 'dist';
      const page = readFileSync(join(dir, 'index.html'), 'utf8');
      const built = Object.values(bundle)
        .map((f) => f.fileName)
        .filter((n) => !n.endsWith('.map') && n !== 'index.html')
        .sort();
      const files = ['index.html', 'manifest.webmanifest', ...built, ...readdirSync(join(dir, 'icons')).map((n) => `icons/${n}`)];
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      const build = { version: hash.digest('hex').slice(0, 12), files: files.map((f) => `./${f}`), usedByPage: built.filter((n) => page.includes(n)) };
      const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
      const slot = /const BUILD = .*;/;
      if (!slot.test(sw)) throw new Error('sw.js has no BUILD line to fill in');
      writeFileSync(join(dir, 'sw.js'), sw.replace(slot, () => `const BUILD = ${JSON.stringify(build)};`));
    },
  };
}

// Relative base so the build works from any folder, a USB stick or GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [offlineFiles()],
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
