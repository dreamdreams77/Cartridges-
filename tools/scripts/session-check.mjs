/**
 * What happens around the playing, in a real browser: sound after a tap, the ending's music, a tab in
 * the background, closing the page without warning, a release going out, and no connection.
 *
 *   npm run test:session
 *
 * This is Chromium with an emulated touchscreen. It is NOT a physical phone, and not Safari.
 */
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const dist = join(resolve(fileURLToPath(new URL('../..', import.meta.url))), process.env.DIST ?? 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

let passed = 0;
const failures = [];
const check = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++;
  else failures.push(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `  (got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)})`}`);
};

/** A web server whose folder and health can change under the browser, like a site being updated. */
async function serve(dir) {
  const site = { dir, broken: () => false };
  const server = createServer((req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (p.endsWith('/')) p += 'index.html';
    const file = join(site.dir, p);
    if (!existsSync(file) || site.broken(p)) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=0' }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  site.url = `http://127.0.0.1:${server.address().port}/`;
  site.close = () => server.close();
  return site;
}

/** The same build again as if it were a later release: another script name, another fingerprint. */
function nextRelease() {
  const dir = mkdtempSync(join(tmpdir(), 'cz-next-'));
  cpSync(dist, dir, { recursive: true });
  const js = readdirSync(join(dir, 'assets')).find((n) => n.endsWith('.js'));
  const newer = 'index-NEXT.js';
  renameSync(join(dir, 'assets', js), join(dir, 'assets', newer));
  for (const f of ['index.html', 'sw.js']) writeFileSync(join(dir, f), readFileSync(join(dir, f), 'utf8').replaceAll(js, newer).replace(/"version":"\w+"/, '"version":"next"'));
  return { dir, old: js, newer };
}

// Autoplay rules are off by default in automated Chromium, which would hide exactly what we are looking for.
const browser = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] });
const site = await serve(dist);
const errors = [];
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const started = (page) => page.waitForFunction(() => Boolean(window.__game), null, { timeout: 8000 });

async function open(options = {}, init) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', ...options });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(site.url);
  return page;
}

async function openWorld(options) {
  const page = await open(options);
  await started(page);
  await page.evaluate(() => window.__game.input.pulse('confirm'));
  await page.waitForFunction(() => window.__game.scenes.top.world, null, { timeout: 5000 });
  return page;
}

const checks = {
  async 'sound on a touchscreen'() {
    // Nothing may be evaluated in the page before the tap: that counts as a user gesture and would unlock sound by itself.
    const page = await open(PHONE, () => {
      window.addEventListener('touchend', () => setTimeout(() => (window.__sound ??= window.__game.audio.ctx?.state ?? 'none'), 400), { once: true });
    });
    await page.waitForTimeout(1200);
    await page.touchscreen.tap(60, 60);
    await page.waitForTimeout(700);
    check('sound is on after the very first tap', await page.evaluate(() => window.__sound), 'running');
  },

  async 'a tab in the background'() {
    const page = await open();
    await started(page);
    await page.mouse.click(10, 10);
    const states = await page.evaluate(async () => {
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const show = (hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      const sound = () => window.__game.audio.ctx.state;
      await wait(400);
      const out = [sound()];
      for (const hidden of [true, false]) {
        show(hidden);
        await wait(300);
        out.push(sound());
      }
      return out;
    });
    check('the music stops while the page is hidden and comes back with it', states, ['running', 'suspended', 'running']);
  },

  async 'the ending'() {
    const page = await openWorld(PHONE);
    const r = await page.evaluate(async () => {
      const g = window.__game;
      const w = g.scenes.top.world;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const until = async (ok) => {
        for (let i = 0; i < 200 && !ok(); i++) {
          g.input.pulse('confirm');
          await wait(50);
        }
      };
      const now = () => ({ music: g.audio.wanted.id, buttons: document.querySelector('.tc').dataset.layout });
      w.load('stag_hollow', 'arrival');
      w.flags.add('stag.intro');
      w.combat.enemies.length = 0;
      await wait(100);
      w.startDialogue('stag_after', null);
      await until(() => g.scenes.size > 1);
      await wait(300);
      const ending = now();
      const top = g.scenes.top;
      top.phase = 'thanks';
      await wait(1000);
      await until(() => g.scenes.size === 1);
      await wait(200);
      return { ending, after: now(), saved: g.saves.read(0).data.world.flags.includes('chapter1.done') };
    });
    check('the ending keeps its own music and quiet buttons', r.ending, { music: 'ending', buttons: 'basic' });
    check('the forest and its buttons come back afterwards', r.after.buttons, 'full');
    check('the finished chapter is saved', r.saved, true);
  },

  async 'closing the page'() {
    const page = await openWorld();
    const slot = () => page.evaluate(() => {
      const r = window.__game.saves.read(0);
      return r.kind === 'ok' ? { map: r.data.world.map, xp: r.data.world.party.xp } : r.kind;
    });
    await page.evaluate(() => window.__game.scenes.top.world.beginTransition('forest_edge', 'from_town'));
    await page.waitForTimeout(900);
    check('arriving somewhere is saved', (await slot()).map, 'forest_edge');
    await page.evaluate(() => window.__game.scenes.top.world.party.addXp(7));
    await page.waitForTimeout(100);
    await page.reload();
    await started(page);
    check('so is everything since, when the page closes without warning', await slot(), { map: 'forest_edge', xp: 7 });
  },

  async 'the game open twice'() {
    const page = await openWorld();
    const r = await page.evaluate(async () => {
      const g = window.__game;
      const mine = g.saves.read(0).data;
      await new Promise((ok) => setTimeout(ok, 50));
      // Another tab gets further and saves; then this one is closed.
      g.saves.write(0, { ...mine, savedAt: Date.now(), playTicks: 99999 });
      g.scenes.hide();
      return g.saves.read(0).data.playTicks;
    });
    check('closing an old tab does not undo what a newer one saved', r, 99999);
  },

  async 'changing gear, then closing'() {
    const page = await openWorld();
    const r = await page.evaluate(async () => {
      const g = window.__game;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const w = g.scenes.top.world;
      w.load('continue_town', 'arrival');
      w.party.give('leafcutter');
      await wait(100);
      g.input.pulse('menu');
      await wait(100);
      g.scenes.hide(); // away to another app with the menu open, and back
      w.party.equip('rook', 'leafcutter');
      g.scenes.hide(); // and now closed
      return g.saves.read(0).data.world.party.gear.rook.weapon;
    });
    check('gear changed in the menu is kept', r, 'leafcutter');
  },

  async 'erasing the save'() {
    const page = await openWorld();
    await page.waitForTimeout(200);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await started(page);
    check('a save that was erased stays erased when the page closes', await page.evaluate(() => window.__game.saves.read(0).kind), 'empty');
  },

  async 'quitting to the title'() {
    const page = await openWorld();
    const r = await page.evaluate(async () => {
      const g = window.__game;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      g.scenes.top.world.beginTransition('continue_town', 'arrival');
      await wait(900);
      g.scenes.top.world.party.addXp(5);
      g.input.pulse('menu');
      await wait(200);
      const quit = g.scenes.top.optionRows(g).at(-1);
      quit.act(1);
      g.scenes.top.optionRows(g).at(-1).act(1);
      await wait(100);
      return { size: g.scenes.size, xp: g.saves.read(0).data.world.party.xp };
    });
    check('quitting saves first', r, { size: 1, xp: 5 });
  },

  async 'watching a replay'() {
    const page = await openWorld();
    const r = await page.evaluate(async () => {
      const g = window.__game;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      g.scenes.top.world.party.addXp(3);
      window.cz.record();
      await wait(300);
      const rec = window.cz.stop();
      window.cz.replay(rec);
      const during = g.scenes.top.ephemeral;
      for (let i = 0; i < 60 && g.replaying; i++) await wait(50);
      await wait(100);
      return { during, after: g.scenes.top.ephemeral, xp: g.scenes.top.world.party.xp };
    });
    check('a replay hands you back your own game, progress and all', r, { during: true, after: false, xp: 3 });
  },

  async 'a smooth picture'() {
    const page = await open(PHONE, () => {
      // Our own screen: 90 pictures a second, which never lines up with 60 steps a second.
      let queue = [];
      window.requestAnimationFrame = (f) => queue.push(f);
      window.__picture = (t) => {
        const now = queue;
        queue = [];
        for (const f of now) f(t);
      };
    });
    await started(page);
    const r = await page.evaluate(() => {
      const g = window.__game;
      let t = 1000;
      const picture = () => window.__picture((t += 1000 / 90));
      const canvas = g.screen.canvas;
      g.input.pulse('confirm');
      for (let i = 0; i < 400; i++) picture();
      const scene = g.scenes.top;
      const w = scene.world;
      w.load('forest_edge', 'from_town');
      w.combat.enemies.length = 0;
      for (let i = 0; i < 120; i++) picture();
      const at = [];
      g.input.press('right');
      for (let i = 0; i < 60; i++) {
        picture();
        at.push(scene.motion.at(w.player).x);
      }
      g.input.release('right');
      const moved = at.slice(11).map((x, i) => x - at[10 + i]);
      return { canvas: [canvas.width, canvas.height, getComputedStyle(canvas).imageRendering], waiting: scene.assets.todo.length, uneven: Math.max(...moved) - Math.min(...moved) > 0.02 };
    });
    check('the browser does the enlarging, with square pixels', r.canvas, [320, 180, 'pixelated']);
    check('fight artwork is ready before the first fight', r.waiting, 0);
    check('a 90 Hz screen shows an even walk', r.uneven, false);
  },

  async 'browser shortcuts'() {
    const page = await open();
    await started(page);
    const blocked = await page.evaluate(() => {
      const keys = { 'Ctrl+R': { code: 'KeyR', ctrlKey: true }, 'Cmd+R': { code: 'KeyR', metaKey: true }, 'Ctrl+Shift+I': { code: 'KeyI', ctrlKey: true, shiftKey: true }, 'Alt+Left': { code: 'ArrowLeft', altKey: true }, 'plain R': { code: 'KeyR' } };
      return Object.entries(keys).filter(([, k]) => !window.dispatchEvent(new KeyboardEvent('keydown', { ...k, cancelable: true }))).map(([n]) => n);
    });
    check('only the game\'s own keys are taken', blocked, ['plain R']);
  },

  async 'a new release, then no connection'() {
    const next = nextRelease();
    const home = await serve(dist);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const visit = async (waitForUpdate = true) => {
      await page.goto('about:blank').catch(() => {});
      await page.goto(home.url).catch(() => {});
      if (!(await started(page).then(() => true, () => false))) return 'blank page';
      if (waitForUpdate) {
        await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.ready;
          await reg.update().catch(() => {});
          for (let i = 0; i < 60 && (reg.installing || reg.waiting || !navigator.serviceWorker.controller); i++) await new Promise((ok) => setTimeout(ok, 50));
        });
      }
      return page.evaluate(() => [...document.scripts].map((s) => s.src.split('/').pop()).join());
    };
    const caches = () => page.evaluate(() => window.caches.keys());
    try {
      check('the first visit works', await visit(), next.old);
      home.dir = next.dir;
      // Halfway through going out: the new page is up, one of its files is not.
      home.broken = (p) => p.endsWith(next.newer);
      check('a half-finished release does not replace a working game', [await visit(), await visit()], [next.old, next.old]);
      home.broken = () => false;
      check('the visit when the release is out still plays', await visit(), next.old);
      await ctx.setOffline(true);
      check('with no connection straight after, the new release plays', await visit(false), next.newer);
      await ctx.setOffline(false);
      check('and only that release is kept', await caches(), ['cartridge-zero-next']);
    } finally {
      home.close();
      rmSync(next.dir, { recursive: true, force: true });
    }
  },
};

const only = process.argv[2];
await Promise.all(
  Object.entries(checks)
    .filter(([name]) => !only || name.includes(only))
    .map(([name, run]) => run().catch((e) => check(name, `script error: ${e.message.split('\n')[0]}`, 'no error'))),
);
check('no page errors', errors, []);
await browser.close();
site.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
