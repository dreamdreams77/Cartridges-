/**
 * Real-touch regression tests for the mobile controls.
 *
 * Fingers are injected with Chrome DevTools Input.dispatchTouchEvent, so the page receives genuine
 * touch and pointer events, several at once. This is an EMULATED touchscreen in desktop Chromium.
 * It is not a physical Android device, and a pass here does not replace trying the game on a phone.
 *
 *   npm run build && node tools/scripts/touch-tests.mjs            # all scenarios, 3 viewports
 *   node tools/scripts/touch-tests.mjs --shots                      # also write docs/img/mobile-*.png
 *
 * Exits non-zero if any check fails.
 */
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lab, PHONES } from '../lab.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const WANT_SHOTS = process.argv.includes('--shots');
const ACTIONS = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'attack', 'dodge', 'guard', 'special', 'chip', 'prev', 'next', 'menu'];

const VIEWPORTS = [
  { name: 'pixel7-portrait', w: PHONES.pixel7.w, h: PHONES.pixel7.h, dpr: 2 },
  { name: 'pixel7-landscape', w: PHONES.pixel7.h, h: PHONES.pixel7.w, dpr: 2 },
  { name: 'iphone-se-landscape', w: PHONES['iphone-se'].h, h: PHONES['iphone-se'].w, dpr: 2 },
];

const only = process.argv.find((a) => a.startsWith('--vp='))?.slice(5);
const log = [];
let pass = 0;
let fail = 0;
const check = (vp, name, ok, detail = '') => {
  ok ? pass++ : fail++;
  const line = `${ok ? 'PASS' : 'FAIL'}  [${vp}] ${name}${detail && !ok ? `  -> ${detail}` : ''}`;
  log.push(line);
  console.log(line);
};

async function suite(vp) {
  const L = await lab({ width: vp.w, height: vp.h, dpr: vp.dpr });
  const { fingers: F, page } = L;
  const portrait = vp.h > vp.w;
  const T = (name, ok, detail) => check(vp.name, name, ok, detail);
  const shot = async (name) => {
    if (!WANT_SHOTS) return;
    await page.screenshot({ path: join(root, 'docs', 'img', `mobile-${vp.name}-${name}.png`) });
  };

  const S = () =>
    page.evaluate((A) => {
      const g = window.__game;
      const t = g.scenes.top;
      const i = g.input;
      const w = t.world;
      const kind = 'hit' in t ? 'menu' : w?.mapDef ? 'world' : 'items' in t ? 'title' : 'other';
      return {
        kind,
        x: w?.player.x ?? 0,
        y: w?.player.y ?? 0,
        facing: w?.player.facing,
        mode: w?.state,
        fight: w?.combat.fight.state,
        dialogue: w?.dialogue ? w.dialogue.def.id : null,
        stick: { x: +i.stick.x.toFixed(2), y: +i.stick.y.toFixed(2) },
        held: A.filter((_, k) => (i.held & (1 << k)) !== 0),
        enemies: (w?.combat.enemies ?? []).filter((e) => !e.dead).map((e) => ({ id: e.id, hp: e.hp, x: e.x, y: e.y })),
        layout: document.querySelector('.tc')?.dataset.layout,
        steer: g.settings.touchSteer,
        assist: g.settings.aimAssist,
        map: w?.mapDef.id,
      };
    }, ACTIONS);
  const rects = () => L.rects();
  const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  /** Client coordinates of a world point. */
  const client = (wx, wy) =>
    page.evaluate(
      ([x, y]) => {
        const g = window.__game;
        const w = g.scenes.top.world;
        const r = g.screen.canvas.getBoundingClientRect();
        return { x: r.left + ((x - w.camera.x) / 320) * r.width, y: r.top + ((y - w.camera.y) / 180) * r.height };
      },
      [wx, wy],
    );
  /** Client coordinates of a game-pixel point on the 320x180 picture. */
  const gameXY = (gx, gy) =>
    page.evaluate(
      ([x, y]) => {
        const r = window.__game.screen.canvas.getBoundingClientRect();
        return { x: r.left + (x / 320) * r.width, y: r.top + (y / 180) * r.height };
      },
      [gx, gy],
    );
  const setup = (fn, arg) => page.evaluate(fn, arg);
  /** A safe spot to steer from: bottom-left area, clear of every button. */
  const home = { x: Math.round(vp.w * 0.2), y: Math.round(vp.h * (portrait ? 0.78 : 0.7)) };

  // Combat does nothing in "safe" rooms, so the fight tests run in the forest with the creatures cleared
  // and the hero standing somewhere open (checked by walking the map, not guessed).
  const openSpot = () =>
    page.evaluate(() => {
      const w = window.__game.scenes.top.world;
      w.combat.god = true;
      w.combat.enemies.length = 0;
      const far = (x, y) =>
        w.npcs.every((n) => Math.hypot(n.x - x, n.y - y) > 60) &&
        w.interactRects().every((r) => Math.hypot(r.rect.x + r.rect.w / 2 - x, r.rect.y + r.rect.h / 2 - y) > 48);
      for (const [rx, ry] of [[50, 30], [36, 20], [24, 12]])
        for (let y = 100; y < 290; y += 6)
          for (let x = 30; x < 370; x += 6) {
            let ok = far(x, y);
            for (let dx = -rx; ok && dx <= rx; dx += 6) for (let dy = -ry; ok && dy <= ry; dy += 6) if (!w.walkableAt(x + dx, y + dy)) ok = false;
            if (ok) {
              w.player.x = x;
              w.player.y = y;
              w.player.facing = 'up';
              w.camera.snap(x, y - 8, w.tiles.pxW, w.tiles.pxH);
              return [x, y];
            }
          }
      return null;
    });

  // ============================================================ layout
  await L.newGame({ map: 'forest_edge', spawn: 'from_town', morrow: true });
  T('found an open patch of forest to test in', (await openSpot()) !== null);
  await L.wait(200);
  {
    const R = await rects();
    const shown = Object.entries(R).filter(([, r]) => r.shown);
    const names = shown.map(([n]) => n).sort().join(',');
    T('full layout shows all eight buttons', shown.length === 8, names);
    T('every button is on screen', shown.every(([, r]) => r.x >= 0 && r.y >= 0 && r.x + r.w <= vp.w + 0.5 && r.y + r.h <= vp.h + 0.5));
    T('every button is at least 44 CSS px', shown.every(([, r]) => r.w >= 43.5 && r.h >= 43.5), shown.filter(([, r]) => r.w < 43.5 || r.h < 43.5).map(([n]) => n).join());
    let overlap = '';
    for (let a = 0; a < shown.length; a++)
      for (let b = a + 1; b < shown.length; b++) {
        const p = shown[a][1];
        const q = shown[b][1];
        if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) overlap += `${shown[a][0]}/${shown[b][0]} `;
      }
    T('no two buttons overlap', overlap === '', overlap);
    await shot('layout');
  }

  // ============================================================ drag steering
  {
    const a = await S();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await L.wait(350);
    const b = await S();
    T('dragging anywhere steers (no fixed stick needed)', b.x > a.x + 8 && b.stick.x > 0.3, `dx=${(b.x - a.x).toFixed(1)} stick=${b.stick.x}`);
    await shot('steering');
    await F.up(1);
    await L.wait(120);
    const c = await S();
    await L.wait(150);
    const d = await S();
    T('lifting the finger stops the hero', c.stick.x === 0 && Math.abs(d.x - c.x) < 0.5, `stick=${c.stick.x} drift=${(d.x - c.x).toFixed(2)}`);
  }
  {
    // Start in the upper part of the screen and on the right edge: still steers.
    const start = { x: Math.round(vp.w * 0.7), y: Math.round(vp.h * 0.3) };
    await F.drag(1, start, { x: start.x, y: start.y + 50 }, 6, 16);
    await L.wait(100);
    const s = await S();
    T('steering works from the right side of the screen too', s.stick.y > 0.3, `stick=${s.stick.y}`);
    // Reverse direction without lifting: the anchor drifts, so a short drag back turns around.
    await F.drag(1, { x: start.x, y: start.y + 50 }, { x: start.x, y: start.y - 30 }, 8, 16);
    await L.wait(60);
    const r = await S();
    T('reversing direction needs only a short drag back', r.stick.y < -0.3, `stick=${r.stick.y}`);
    await F.up(1);
  }

  // ============================================================ simultaneous inputs
  {
    const R = await rects();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await F.down(2, mid(R.Action).x, mid(R.Action).y);
    await L.wait(60);
    const s = await S();
    T('move and attack at the same time', s.stick.x > 0.3 && (s.fight === 'attack' || s.held.includes('attack')), JSON.stringify({ stick: s.stick, fight: s.fight, held: s.held }));
    await F.up(2);
    await F.up(1);
    await L.wait(300);
    const e = await S();
    T('everything is released after lifting both fingers', e.held.length === 0 && e.stick.x === 0, JSON.stringify(e.held));
  }
  {
    const R = await rects();
    const a = await S();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await F.down(2, mid(R.Dodge).x, mid(R.Dodge).y);
    let dodged = false;
    let maxX = a.x;
    for (let i = 0; i < 10; i++) {
      const s = await S();
      if (s.fight === 'dodge') dodged = true;
      maxX = Math.max(maxX, s.x);
      await L.wait(15);
    }
    await F.up(2);
    const s = await S();
    T('dodge while steering: the roll happens', dodged);
    T('dodge while steering: it goes the way the finger points', maxX > a.x + 10 && s.stick.x > 0.3, `dx=${(maxX - a.x).toFixed(1)} stick=${s.stick.x}`);
    await F.up(1);
    await L.wait(250);
  }
  {
    const R = await rects();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await L.wait(60);
    await F.down(2, mid(R.Guard).x, mid(R.Guard).y);
    await L.wait(120);
    const g1 = await S();
    await L.wait(200);
    const g2 = await S();
    T('guard while steering: the guard goes up', g1.fight === 'guard', g1.fight);
    T('guard while steering: the hero holds still behind it', Math.abs(g2.x - g1.x) < 1.5, `moved ${(g2.x - g1.x).toFixed(1)}`);
    T('guard while steering: the stick stays held', g2.stick.x > 0.3);
    await F.up(2);
    await L.wait(200);
    const g3 = await S();
    await L.wait(200);
    const g4 = await S();
    T('releasing guard lets the hero walk on', g3.fight !== 'guard' && g4.x > g3.x + 3, `fight=${g3.fight} dx=${(g4.x - g3.x).toFixed(1)}`);
    await F.up(1);
    await L.wait(200);
  }

  // ============================================================ cancel / lift / lose the page
  {
    const R = await rects();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await F.down(2, mid(R.Guard).x, mid(R.Guard).y);
    await F.cancel();
    await L.wait(80);
    const s = await S();
    T('pointercancel releases the stick and every button', s.stick.x === 0 && s.held.length === 0, JSON.stringify({ stick: s.stick, held: s.held }));
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    const t = await S();
    T('a fresh drag works after a cancel', t.stick.x > 0.3);
    await F.up(1);
  }
  {
    const R = await rects();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await F.down(2, mid(R.Guard).x, mid(R.Guard).y);
    await F.up(1);
    await L.wait(60);
    const s = await S();
    T('lifting the steering finger keeps the other finger holding guard', s.stick.x === 0 && s.held.includes('guard'), JSON.stringify({ stick: s.stick, held: s.held }));
    await F.up(2);
    await L.wait(60);
    const e = await S();
    T('then lifting guard releases it', !e.held.includes('guard'));
  }
  {
    const R = await rects();
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    await F.down(2, mid(R.Guard).x, mid(R.Guard).y);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await L.wait(60);
    const s = await S();
    T('losing the page (hidden tab, app switch) releases everything', s.stick.x === 0 && s.held.length === 0, JSON.stringify({ stick: s.stick, held: s.held }));
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await F.cancel();
  }
  {
    await page.evaluate(() => {
      window.__ctx = 0;
      window.addEventListener('contextmenu', (e) => {
        window.__ctx += e.defaultPrevented ? 0 : 1;
      });
    });
    const a = await S();
    await F.down(1, home.x, home.y);
    await L.wait(800);
    await F.up(1);
    await L.wait(100);
    const b = await S();
    const unprevented = await page.evaluate(() => window.__ctx);
    T('a long press does not walk or tap', Math.abs(b.x - a.x) < 0.5 && Math.abs(b.y - a.y) < 0.5 && b.held.length === 0);
    T('a long press never leaves a context menu unprevented', unprevented === 0, String(unprevented));
  }
  {
    // A second finger that drags while the first one steers must not take over or double the stick.
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16);
    const a = await S();
    await F.drag(2, { x: home.x + 150, y: home.y - 80 }, { x: home.x + 150, y: home.y + 40 }, 6, 16);
    const b = await S();
    T('a second dragging finger does not hijack steering', b.stick.x === a.stick.x && b.stick.y === a.stick.y, `${JSON.stringify(a.stick)} -> ${JSON.stringify(b.stick)}`);
    await F.up(2);
    await F.up(1);
    await L.wait(100);
  }

  // ============================================================ dialogue, NPCs, menus
  await L.newGame({ map: 'forest_edge', spawn: 'from_town' });
  await setup(() => {
    const w = window.__game.scenes.top.world;
    w.combat.enemies.length = 0; // a calm forest for the talking tests
    w.combat.god = true;
  });
  await L.wait(200);
  const talk = async (label, viaButton) => {
    const npc = await page.evaluate(() => {
      const w = window.__game.scenes.top.world;
      const n = w.npcs.find((x) => x.id === 'wren');
      return { x: n.x, y: n.y };
    });
    const p = await client(npc.x, npc.y - 11);
    if (viaButton) return;
    await F.tap(1, p.x, p.y, 50);
    let opened = false;
    for (let i = 0; i < 60 && !opened; i++) {
      await L.wait(60);
      opened = (await S()).mode === 'dialogue';
    }
    T(`${label}: tapping a person walks over and starts talking`, opened);
    return opened;
  };
  if (await talk('NPC')) {
    const open = await S();
    const R = await rects();
    T('during a conversation no on-screen buttons are shown', Object.values(R).every((r) => !r.shown), JSON.stringify(Object.entries(R).filter(([, r]) => r.shown).map(([n]) => n)));
    T('during a conversation the layout is "talk"', open.layout === 'talk', open.layout);
    await shot('dialogue');
    let closed = false;
    let everFought = false;
    for (let i = 0; i < 40 && !closed; i++) {
      await F.tap(1, vp.w * 0.5, vp.h * 0.55, 40);
      await L.wait(260);
      const s = await S();
      if (s.fight !== 'free') everFought = true;
      closed = s.mode === 'play';
    }
    T('tapping anywhere advances and ends the conversation', closed);
    T('tapping through dialogue never swings a weapon', !everFought);
    const after = await S();
    T('after the conversation the full layout returns', after.layout === 'full', after.layout);
    // control returns: a drag walks the hero again
    const a = await S();
    await F.drag(1, home, { x: home.x - 55, y: home.y }, 6, 16);
    await L.wait(250);
    const b = await S();
    T('after the conversation steering works again', b.x < a.x - 3, `dx=${(b.x - a.x).toFixed(1)}`);
    await F.up(1);
    await L.wait(100);
  }

  // ground tap
  {
    await setup(() => {
      const w = window.__game.scenes.top.world;
      w.player.x = 192;
      w.player.y = 280;
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    });
    await L.wait(200);
    const target = { x: 200, y: 236 };
    const p = await client(target.x, target.y);
    await F.tap(1, p.x, p.y, 40);
    await L.wait(1500);
    const s = await S();
    T('tapping open ground walks there and stops', Math.hypot(s.x - target.x, s.y - target.y) < 6 && s.stick.x === 0 && s.stick.y === 0, `at ${s.x.toFixed(1)},${s.y.toFixed(1)} want ${target.x},${target.y}`);
  }

  // front doors
  {
    await L.newGame({ map: 'continue_town', spawn: 'arrival' });
    await setup(() => {
      const w = window.__game.scenes.top.world;
      w.npcs.length = 0;
      w.player.x = 150;
      w.player.y = 288;
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    });
    await L.wait(200);
    const mapIs = async (id) => {
      for (let i = 0; i < 60; i++) {
        const w = await page.evaluate(() => ({ map: window.__game.scenes.top.world.mapDef.id, state: window.__game.scenes.top.world.state }));
        if (w.map === id && w.state === 'play') return true;
        await L.wait(60);
      }
      return false;
    };
    const door = await client(88, 246);
    await F.tap(1, door.x, door.y, 40);
    T('tapping the first house walks to the door and goes in', await mapIs('mabels_house'));
    await L.wait(150);
    await shot('house');
    const mat = await client(160, 152);
    await F.tap(1, mat.x, mat.y, 40);
    T('tapping the doormat goes back out', await mapIs('continue_town'));

    // The Guild Hall, start to finish, with nothing but taps
    const w$ = (fn) => page.evaluate(`(${fn})(window.__game.scenes.top.world)`);
    const readOn = async () => {
      for (let i = 0; i < 60; i++) {
        const st = await w$((w) => w.state);
        if (st === 'play') {
          await L.wait(120);
          if ((await w$((w) => w.state)) === 'play') return;
        } else if (st === 'dialogue') await F.tap(1, vp.w / 2, vp.h / 2, 30);
        await L.wait(60);
      }
    };
    const tapFor = async (x, y, id) => {
      const p = await client(x, y);
      await F.tap(1, p.x, p.y, 40);
      for (let i = 0; i < 50; i++) {
        if ((await w$((w) => w.dialogue?.def.id ?? '')) === id) return true;
        await L.wait(60);
      }
      return false;
    };
    await setup(() => {
      const w = window.__game.scenes.top.world;
      for (const f of ['dead.stag', 'met_pip', 'met_mabel', 'met_tobias', 'met_wren', 'heard.mabel.stag']) w.flags.add(f);
      w.load('continue_town', 'from_guild');
      w.npcs.length = 0;
      w.player.y = 150;
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
    });
    await L.wait(200);
    T('tapping the green door in town knocks on it', await tapFor(376, 86, 'town_guild_restored'));
    await readOn();
    T('and it opens into the Guild Hall', await mapIs('guild_hall'));
    await shot('hall-dark');
    const before = await page.evaluate(() => window.__game.audio.wanted.id);
    T('tapping the switch reads it', await tapFor(188, 36, 'hall_light'));
    await readOn();
    const lit = await w$((w) => ({ lit: w.flags.has('hall.lit'), people: w.npcs.length }));
    const music = await page.evaluate(() => window.__game.audio.wanted.id);
    T('the lights come on, everyone is there, and the carol starts', lit.lit && lit.people === 4 && music === 'carol' && before !== 'carol', JSON.stringify({ ...lit, before, music }));
    await L.wait(200);
    await shot('hall-lit');
    const seen = () => w$((w) => JSON.stringify({ at: [Math.round(w.player.x), Math.round(w.player.y)], state: w.state, says: w.dialogue?.def.id, target: w.currentTarget()?.id }));
    const was = await seen();
    T('tapping the present opens it', await tapFor(134, 61, 'hall_present'), `${was} then ${await seen()}`);
    await readOn();
    T('the present is yours, and there is a seventh chair', await w$((w) => w.party.count('cool_cat_charm') === 1 && w.flags.has('hall.gift')));
    T('tapping the gold chair reads the name on it', await tapFor(123, 100, 'hall_table_seven'));
    await readOn();
  }

  // ============================================================ combat
  await L.newGame({ map: 'forest_edge', spawn: 'from_town', morrow: true });
  const place = (arg) =>
    page.evaluate((a) => {
      const w = window.__game.scenes.top.world;
      w.combat.god = true;
      w.combat.enemies.length = 0;
      w.player.x = a.hero[0];
      w.player.y = a.hero[1];
      w.player.facing = a.facing ?? 'up';
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
      for (const [dx, dy] of a.enemies) w.combat.spawnEnemy('mossling', a.hero[0] + dx, a.hero[1] + dy);
    }, arg);
  const SPOT = (await openSpot()) ?? [243, 228];
  const canSpawn = await page.evaluate(() => typeof window.__game.scenes.top.world.combat.spawnEnemy === 'function');
  if (!canSpawn) T('test hook: combat.spawnEnemy exists', false);
  else {
    // tap an enemy that is some distance away
    await place({ hero: SPOT, enemies: [[40, -30]] });
    await page.evaluate(() => {
      for (const e of window.__game.scenes.top.world.combat.enemies) e.def = { ...e.def, update() {} }; // hold still for the test
    });
    await L.wait(200);
    const e0 = (await S()).enemies[0];
    const p = await client(e0.x, e0.y - 5);
    await F.tap(1, p.x, p.y, 40);
    let hit = false;
    for (let i = 0; i < 50 && !hit; i++) {
      await L.wait(60);
      const s = await S();
      hit = s.enemies.length === 0 || (s.enemies[0] && s.enemies[0].hp < e0.hp);
    }
    T('tapping an enemy walks into range and attacks it', hit);
    await shot('combat');
    await L.wait(300);

    // aim assist: neutral stick, enemy to the right, hero facing up
    await place({ hero: SPOT, enemies: [[22, 0]], facing: 'up' });
    await page.evaluate(() => {
      for (const e of window.__game.scenes.top.world.combat.enemies) e.def = { ...e.def, update() {} };
    });
    await L.wait(150);
    let R = await rects();
    await F.tap(1, mid(R.Action).x, mid(R.Action).y, 50);
    await L.wait(60);
    const a1 = await S();
    T('aim assist: with a neutral stick, A turns the swing toward the enemy', a1.facing === 'right' && a1.fight === 'attack', JSON.stringify({ facing: a1.facing, fight: a1.fight }));
    await L.wait(400);

    // aim assist off: the old behaviour
    await page.evaluate(() => {
      window.__game.settings.aimAssist = false;
      window.__game.applySettings();
    });
    await place({ hero: SPOT, enemies: [[22, 0]], facing: 'up' });
    await page.evaluate(() => {
      for (const e of window.__game.scenes.top.world.combat.enemies) e.def = { ...e.def, update() {} };
    });
    await L.wait(150);
    R = await rects();
    await F.tap(1, mid(R.Action).x, mid(R.Action).y, 50);
    await L.wait(60);
    const a2 = await S();
    T('aim assist off: A swings the way you face, exactly as before', a2.facing === 'up' && a2.fight === 'attack' && a2.mode === 'play', JSON.stringify({ facing: a2.facing, fight: a2.fight, mode: a2.mode }));
    await page.evaluate(() => {
      window.__game.settings.aimAssist = true;
      window.__game.applySettings();
    });
    await L.wait(400);

    // keyboard never gets assist, even after touch was used
    await place({ hero: SPOT, enemies: [[22, 0]], facing: 'up' });
    await page.evaluate(() => {
      for (const e of window.__game.scenes.top.world.combat.enemies) e.def = { ...e.def, update() {} };
    });
    R = await rects();
    await F.tap(1, mid(R.Chip).x, mid(R.Chip).y, 40); // touch was used (a button with nothing to do, not a tap on the world)...
    await page.keyboard.down('KeyJ'); // ...then the keyboard
    await L.wait(60);
    const k = await S();
    await page.keyboard.up('KeyJ');
    T('keyboard attack is untouched by aim assist', k.facing === 'up' && k.fight === 'attack', JSON.stringify({ facing: k.facing, fight: k.fight }));
    await L.wait(400);

    // A next to a person with an enemy close: it fights, it does not chat
    await page.evaluate(() => {
      const w = window.__game.scenes.top.world;
      const n = w.npcs.find((x) => x.id === 'wren');
      w.combat.enemies.length = 0;
      w.player.x = n.x;
      w.player.y = n.y + 16;
      w.player.facing = 'up';
      w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
      w.combat.spawnEnemy('mossling', n.x + 22, n.y + 16);
      for (const e of w.combat.enemies) e.def = { ...e.def, update() {} };
    });
    await L.wait(150);
    R = await rects();
    const pre = await page.evaluate(() => {
      const g = window.__game;
      const w = g.scenes.top.world;
      return { assist: g.input.assist, using: g.device === 'touch', setting: g.settings.aimAssist, hostile: w.hostileWithin(72), enemies: w.combat.enemies.length, mode: w.state, target: w.currentTarget() };
    });
    await F.tap(1, mid(R.Action).x, mid(R.Action).y, 50);
    await L.wait(150);
    const c = await S();
    T('A beside a person with an enemy close fights instead of talking', c.mode === 'play' && c.fight !== 'free', JSON.stringify({ mode: c.mode, fight: c.fight, pre }));
    await L.wait(500);

    // second finger taps an enemy while the first steers
    await place({ hero: SPOT, enemies: [[18, 0]] });
    await page.evaluate(() => {
      for (const e of window.__game.scenes.top.world.combat.enemies) e.def = { ...e.def, update() {} };
    });
    await L.wait(150);
    await F.drag(1, home, { x: home.x + 55, y: home.y }, 6, 16); // steering toward the enemy keeps it in reach
    const e1 = (await S()).enemies[0];
    const ep = await client(e1.x, e1.y - 5);
    const before = await S();
    await F.tap(2, ep.x, ep.y, 40);
    let swung = false;
    for (let i = 0; i < 10 && !swung; i++) {
      await L.wait(30);
      swung = (await S()).fight === 'attack';
    }
    const after = await S();
    T('a second finger can tap an enemy to attack while the first keeps steering', swung && after.stick.x > 0.3, JSON.stringify({ swung, stick: after.stick }));
    void before;
    await F.up(1);
    await L.wait(300);
  }

  // ============================================================ pause menu
  await L.newGame({ map: 'developers_room', spawn: 'arrival', morrow: true });
  {
    const R = await rects();
    const a = await S();
    await F.tap(1, mid(R.Menu).x, mid(R.Menu).y, 50);
    await L.wait(250);
    let s = await S();
    T('the = button opens the pause menu', s.kind === 'menu', s.kind);
    const R2 = await rects();
    const visible = Object.entries(R2).filter(([, r]) => r.shown).map(([n]) => n);
    T('menu layout hides the fight buttons', visible.join() === 'Menu', visible.join());
    await shot('menu');

    // tabs
    const tabs = await page.evaluate(() => window.__game.scenes.top.hit.tabs);
    const quests = tabs.find((t) => t.i === 2);
    const qp = await gameXY(quests.x + quests.w / 2, 16);
    await F.tap(1, qp.x, qp.y, 50);
    await L.wait(120);
    const tab = await page.evaluate(() => window.__game.scenes.top.tab);
    T('tapping a tab opens it', tab === 2, `tab=${tab}`);
    const opts = tabs.find((t) => t.i === 3);
    const op = await gameXY(opts.x + opts.w / 2, 16);
    await F.tap(1, op.x, op.y, 50);
    await L.wait(120);

    // rows: first tap selects, second changes
    const rows = await page.evaluate(() => window.__game.scenes.top.hit.rows);
    const music0 = await page.evaluate(() => window.__game.settings.music);
    // the first tap on a row that is not selected only selects it
    const row1 = await gameXY(240, rows[1].y + 4);
    await F.tap(1, row1.x, row1.y, 50);
    await L.wait(120);
    const m1 = await page.evaluate(() => ({ cursor: window.__game.scenes.top.cursor, music: window.__game.settings.music, sfx: window.__game.settings.sfx }));
    T('first tap on a row selects it without changing it', m1.cursor === 1 && m1.music === music0, JSON.stringify(m1));
    // tapping the selected row changes it: the right side goes forward, the left third backward
    const sfx0 = m1.sfx;
    await F.tap(1, row1.x, row1.y, 50);
    await L.wait(100);
    const sfxUp = await page.evaluate(() => window.__game.settings.sfx);
    const leftOfRow = await gameXY(40, rows[1].y + 4);
    await F.tap(1, leftOfRow.x, leftOfRow.y, 50);
    await L.wait(100);
    const sfxDown = await page.evaluate(() => window.__game.settings.sfx);
    T('tapping the selected row changes it: right half forward, left third back', sfxUp !== sfx0 && sfxDown === sfx0, `${sfx0} -> ${sfxUp} -> ${sfxDown}`);
    // a toggle row: select, then tap again, and the list must not jump under the finger
    const calmI = 4;
    const calmRow = rows.find((r) => r.i === calmI);
    const cp = await gameXY(200, calmRow.y + 4);
    await F.tap(1, cp.x, cp.y, 50);
    await L.wait(100);
    const rowsAfter = await page.evaluate(() => window.__game.scenes.top.hit.rows.map((r) => r.i));
    T('selecting a row does not scroll the list away from the finger', rowsAfter[0] === rows[0].i, `first row ${rows[0].i} -> ${rowsAfter[0]}`);
    const calm0 = await page.evaluate(() => window.__game.settings.calm);
    await F.tap(1, cp.x, cp.y, 50);
    await L.wait(100);
    const calm1 = await page.evaluate(() => window.__game.settings.calm);
    T('tapping the selected toggle changes it', calm1 === !calm0, `${calm0} -> ${calm1}`);
    await page.evaluate(() => {
      window.__game.settings.calm = false;
    });
    // dragging up in a menu scrolls down the list
    const cur0 = await page.evaluate(() => window.__game.scenes.top.cursor);
    const sc = await gameXY(200, 120);
    await F.drag(1, sc, { x: sc.x, y: sc.y - 90 }, 9, 16);
    await F.up(1);
    await L.wait(100);
    const cur1 = await page.evaluate(() => window.__game.scenes.top.cursor);
    T('dragging up in a menu moves down the list', cur1 >= cur0 + 2, `${cur0} -> ${cur1}`);

    // the new touch options exist and work
    const labels = await page.evaluate(() => window.__game.scenes.top.rows(window.__game).map((r) => r.label));
    T('Options lists Touch steering and Aim assist', labels.includes('Touch steering') && labels.includes('Aim assist'), labels.join('|'));
    const si = labels.indexOf('Touch steering');
    const sr = (await page.evaluate(() => window.__game.scenes.top.hit.rows)).find((r) => r.i === si);
    if (sr) {
      const sp = await gameXY(200, sr.y + 4);
      await F.tap(1, sp.x, sp.y, 50);
      await L.wait(80);
      await F.tap(1, sp.x, sp.y, 50);
      await L.wait(80);
      const steer = (await S()).steer;
      T('tapping Touch steering twice switches to the joystick', steer === 'stick', steer);
      await F.tap(1, sp.x, sp.y, 50);
      await L.wait(80);
      const back = (await S()).steer;
      T('and tapping again switches back to drag', back === 'drag', back);
    } else T('Touch steering row is on screen', false);

    s = await S();
    T('menu taps never moved the hero or started a fight', Math.abs(s.x - a.x) < 0.5 && Math.abs(s.y - a.y) < 0.5 && s.fight === 'free', JSON.stringify({ dx: s.x - a.x, fight: s.fight }));

    // tap outside the panel to close
    const out = await gameXY(5, 90);
    await F.tap(1, out.x, out.y, 50);
    await L.wait(200);
    s = await S();
    T('tapping outside the panel closes the menu', s.kind === 'world', s.kind);
    T('closing the menu brings the full layout back', s.layout === 'full', s.layout);
    // and the = button closes it too
    const R3 = await rects();
    await F.tap(1, mid(R3.Menu).x, mid(R3.Menu).y, 50);
    await L.wait(200);
    await F.tap(1, mid(R3.Menu).x, mid(R3.Menu).y, 50);
    await L.wait(200);
    s = await S();
    T('the = button opens and closes the menu', s.kind === 'world', s.kind);
  }

  // ============================================================ joystick (optional alternative)
  {
    await page.evaluate(() => {
      window.__game.settings.touchSteer = 'stick';
      window.__game.applySettings();
    });
    await L.wait(150);
    const zoneShown = await page.evaluate(() => !document.querySelector('.tc-zone').hidden);
    T('joystick mode shows the fixed steering zone', zoneShown);
    const a = await S();
    await F.drag(1, { x: Math.round(vp.w * 0.15), y: Math.round(vp.h * 0.72) }, { x: Math.round(vp.w * 0.15) + 50, y: Math.round(vp.h * 0.72) }, 6, 16);
    await L.wait(250);
    const b = await S();
    T('joystick mode: the left zone still steers', b.x > a.x + 5 && b.stick.x > 0.3, `dx=${(b.x - a.x).toFixed(1)}`);
    await F.up(1);
    await L.wait(100);
    const c = await S();
    await F.drag(1, { x: Math.round(vp.w * 0.7), y: Math.round(vp.h * 0.25) }, { x: Math.round(vp.w * 0.7) + 50, y: Math.round(vp.h * 0.25) }, 6, 16);
    await L.wait(200);
    const d = await S();
    T('joystick mode: dragging elsewhere does not steer', Math.abs(d.x - c.x) < 0.5 && d.stick.x === 0, `dx=${(d.x - c.x).toFixed(1)} stick=${d.stick.x}`);
    await F.up(1);
    await page.evaluate(() => {
      window.__game.settings.touchSteer = 'drag';
      window.__game.applySettings();
    });
    await L.wait(100);
  }

  // ============================================================ keyboard still works
  {
    const a = await S();
    await page.keyboard.down('ArrowRight');
    await L.wait(300);
    await page.keyboard.up('ArrowRight');
    const b = await S();
    T('keyboard steering still works', b.x > a.x + 5, `dx=${(b.x - a.x).toFixed(1)}`);
    const assist = await page.evaluate(() => window.__game.device === 'touch');
    T('using the keyboard switches touch-only aids off', assist === false, String(assist));
  }

  // ============================================================ title screen
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await L.wait(800);
  {
    let s = await S();
    T('the title screen is showing', s.kind === 'title', s.kind);
    const empty = await gameXY(30, 30);
    await F.tap(1, empty.x, empty.y, 50);
    await L.wait(200);
    s = await S();
    T('tapping empty space on the title does nothing', s.kind === 'title');
    await shot('title');
    const item = await gameXY(160, 122);
    await F.tap(1, item.x, item.y, 50);
    await L.wait(1600);
    s = await S();
    T('tapping NEW GAME starts the game', s.kind === 'world', s.kind);
  }

  T('no console errors or page errors', L.problems.length === 0, L.problems.join(' | '));
  await L.close();
}

const t0 = Date.now();
for (const vp of VIEWPORTS.filter((v) => !only || v.name.includes(only))) {
  console.log(`\n== ${vp.name} ${vp.w}x${vp.h} ==`);
  try {
    await suite(vp);
  } catch (e) {
    fail++;
    const line = `FAIL  [${vp.name}] suite crashed: ${e.message}`;
    log.push(line);
    console.log(line);
  }
}
const summary = `\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(0)}s)\nEmulated touchscreen in desktop Chromium. No physical Android device was used.`;
console.log(summary);
await writeFile(join(root, 'shots', 'touch-test-report.txt'), `${log.join('\n')}\n${summary}\n`).catch(() => {});
process.exit(fail ? 1 : 0);
