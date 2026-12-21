#!/usr/bin/env node
/**
 * Serve the production build and capture real screenshots in headless Chromium.
 *
 *   npm run build && node tools/shot.mjs [name] [--script path/to/script.mjs]
 *
 * Output goes to ./shots/ (git-ignored). Exits non-zero on any page error or
 * console error, so it doubles as a smoke test.
 *
 * Playwright is provided by the environment (it is not a project dependency).
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, resolve, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');
const outDir = join(root, 'shots');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

export const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 720, dpr: 1, touch: false },
  { name: 'phone-landscape', width: 844, height: 390, dpr: 3, touch: true },
  { name: 'phone-portrait', width: 390, height: 844, dpr: 3, touch: true },
  { name: 'tablet', width: 1024, height: 768, dpr: 2, touch: true },
];

function serve() {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let p = normalize(decodeURIComponent(url.pathname));
    if (p.endsWith('/')) p += 'index.html';
    const file = join(dist, p);
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

const args = process.argv.slice(2);
const scriptIdx = args.indexOf('--script');
const scriptPath = scriptIdx >= 0 ? args[scriptIdx + 1] : undefined;
const prefix = args.find((a, i) => !a.startsWith('--') && i !== scriptIdx + 1) ?? 'shot';
const only = process.env.VIEWPORT; // e.g. VIEWPORT=desktop

await mkdir(outDir, { recursive: true });
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html missing. Run `npm run build` first.');
  process.exit(2);
}

const server = await serve();
const port = server.address().port;
const browser = await chromium.launch();
const problems = [];
let userScript;
if (scriptPath) userScript = (await import(pathToFileURL(resolve(scriptPath)).href)).default;

try {
  for (const vp of VIEWPORTS) {
    if (only && vp.name !== only) continue;
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.dpr,
      hasTouch: vp.touch,
      isMobile: vp.touch,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(`[${vp.name}] console.error: ${m.text()}`);
      // Chromium's GPU driver notes a stall when a script reads WebGL pixels back (the CRT check does, on purpose).
      if (m.type() === 'warning' && !m.text().includes('GPU stall due to ReadPixels')) problems.push(`[${vp.name}] console.warn: ${m.text()}`);
    });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForFunction(() => Boolean(window.__game), null, { timeout: 5000 });
    await page.waitForTimeout(500);
    if (userScript) await userScript(page, vp, { shot: (n) => page.screenshot({ path: join(outDir, `${prefix}-${vp.name}-${n}.png`) }) });
    const file = join(outDir, `${prefix}-${vp.name}.png`);
    await page.screenshot({ path: file });
    // A black, flat or empty canvas means rendering silently failed. Real scenes use many colours.
    const lit = await page.evaluate(() => {
      const c = window.__game.screen.back;
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const colours = new Set();
      for (let i = 0; i < d.length; i += 4) colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      return colours.size;
    });
    if (lit < 3) problems.push(`[${vp.name}] back buffer looks flat (${lit} distinct colours)`);
    console.log(`${vp.name.padEnd(16)} ${vp.width}x${vp.height}@${vp.dpr}  colours=${lit}  -> ${file}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}

if (problems.length) {
  console.error('\nPROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('\nOK: no console errors, canvas rendering.');
