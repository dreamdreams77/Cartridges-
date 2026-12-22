/**
 * Touch lab: serve the production build and drive it with real multi-finger touch events
 * (Chrome DevTools Input.dispatchTouchEvent, which the browser turns into genuine touch and
 * pointer events). This is an emulated touchscreen. It is NOT a physical device.
 *
 *   npm run build && node tools/scripts/touch-audit.mjs
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.map': 'application/json' };

/** Phone sizes in CSS pixels (width x height in portrait). */
export const PHONES = {
  'pixel7': { w: 412, h: 915, dpr: 2.625 },
  'galaxy-s8': { w: 360, h: 740, dpr: 4 },
  'iphone14': { w: 390, h: 844, dpr: 3 },
  'iphone-se': { w: 375, h: 667, dpr: 2 },
};

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

/** `touch: false` gives an ordinary desktop browser instead, for comparing the two. */
export async function lab({ width, height, dpr = 2, dist = 'dist', touch = true, outDir = join(root, 'shots') } = {}) {
  await mkdir(outDir, { recursive: true });
  const base = join(root, dist);
  const server = createServer((req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
    if (p.endsWith('/')) p += 'index.html';
    const file = join(base, p);
    if (!file.startsWith(base) || !existsSync(file)) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, ...(touch ? { hasTouch: true, isMobile: true, userAgent: UA } : {}) });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console.error: ${m.text()}`);
  });
  const cdp = await ctx.newCDPSession(page);
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.__game), null, { timeout: 8000 });
  await page.waitForTimeout(300);

  // ---- fingers ----
  const active = new Map();
  const pt = (id, p) => ({ id, x: p.x, y: p.y, radiusX: 8, radiusY: 8, force: 1 });
  const send = (type, only) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: only ? only.map(([id, p]) => pt(id, p)) : [...active].map(([id, p]) => pt(id, p)) });
  const fingers = {
    async down(id, x, y) {
      active.set(id, { x, y });
      await send('touchStart');
    },
    async move(id, x, y) {
      active.set(id, { x, y });
      await send('touchMove');
    },
    async up(id) {
      // For touchEnd, Chromium takes the list of points that are being released.
      const p = active.get(id);
      if (!p) return;
      await send('touchEnd', [[id, p]]);
      active.delete(id);
    },
    /** The system takes the touch away (palm rejection, a gesture, a notification shade). */
    async cancel() {
      active.clear();
      await send('touchCancel');
    },
    async tap(id, x, y, ms = 60) {
      await fingers.down(id, x, y);
      await page.waitForTimeout(ms);
      await fingers.up(id);
    },
    async drag(id, from, to, steps = 8, ms = 16) {
      await fingers.down(id, from.x, from.y);
      for (let i = 1; i <= steps; i++) {
        await fingers.move(id, from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
        await page.waitForTimeout(ms);
      }
    },
    get count() {
      return active.size;
    },
  };

  const api = {
    page,
    cdp,
    fingers,
    problems,
    url,
    wait: (ms) => page.waitForTimeout(ms),
    shot: (name) => page.screenshot({ path: join(outDir, `${name}.png`) }),
    /** Start a new game and get to where the player can move. */
    async newGame(opts = {}) {
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__game));
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        window.__game.input.press('confirm');
        setTimeout(() => window.__game.input.release('confirm'), 60);
      });
      await page.waitForTimeout(1800);
      if (opts.map)
        await page.evaluate(({ map, spawn, at, morrow }) => {
          const w = window.__game.scenes.top.world;
          if (morrow) w.unlockHero('morrow');
          w.load(map, spawn);
          if (at) {
            w.player.x = at[0];
            w.player.y = at[1];
            w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
          }
          w.banner = 0;
          w.toasts.length = 0;
        }, opts);
      await page.waitForTimeout(300);
    },
    /** Read the game's own view of the world and input. */
    state: () =>
      page.evaluate(() => {
        const g = window.__game;
        const top = g.scenes.top;
        const w = top.world ?? g.scenes.find?.(top.constructor)?.world;
        const r = g.screen.canvas.getBoundingClientRect();
        return {
          canvas: { x: r.x, y: r.y, w: r.width, h: r.height },
          world: w ? { map: w.mapDef.id, x: w.player.x, y: w.player.y, facing: w.player.facing, mode: w.state, fight: w.combat.fight.state, hp: w.party.hp(), dialogue: w.dialogue ? w.dialogue.def.id : null } : null,
          touchVisible: g.touch.visible,
        };
      }),
    rects: () =>
      page.evaluate(() => {
        const out = {};
        for (const b of document.querySelectorAll('.tc-btn')) {
          const r = b.getBoundingClientRect();
          const cs = getComputedStyle(b);
          out[b.title] = { x: r.x, y: r.y, w: r.width, h: r.height, shown: cs.display !== 'none' };
        }
        return out;
      }),
    async close() {
      await browser.close();
      server.close();
    },
  };
  return api;
}
