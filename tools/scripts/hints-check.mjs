/**
 * Do the first-play hints and button wording match what the player is holding?
 *
 * Plays the production build three ways: an emulated touchscreen at phone sizes, a keyboard, and a
 * made-up gamepad. It records what the game really draws each frame, so it checks the words and the
 * panel on screen, and measures the panel against the real on-screen buttons. No physical device.
 *
 *   npm run build && node tools/scripts/hints-check.mjs [--shots]
 */
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lab, PHONES } from '../lab.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const SHOTS = process.argv.includes('--shots');
const P = PHONES;
const RUNS = [
  { name: 'pixel7-portrait', device: 'touch', w: P.pixel7.w, h: P.pixel7.h },
  { name: 'pixel7-landscape', device: 'touch', w: P.pixel7.h, h: P.pixel7.w },
  { name: 'iphone-se-landscape', device: 'touch', w: P['iphone-se'].h, h: P['iphone-se'].w },
  { name: 'galaxy-s8-landscape', device: 'touch', w: P['galaxy-s8'].h, h: P['galaxy-s8'].w },
  { name: 'small-landscape', device: 'touch', w: 569, h: 320 },
  { name: 'joystick-landscape', device: 'touch', stick: true, w: P.pixel7.h, h: P.pixel7.w },
  { name: 'keyboard', device: 'keys', w: 1280, h: 720 },
  { name: 'gamepad', device: 'pad', w: 1280, h: 720 },
];
const WORDS = {
  touch: { walk: 'Drag anywhere to walk', look: 'Tap something to take a look', fight: 'Tap a creature or press A to strike', manual: 'Drag to walk.', join: 'Press < or >', chip: 'Press C:', end: 'Tap to go back', menu: 'Tap a row' },
  stick: { walk: 'Drag on the left side to walk', look: 'Walk up to something and press A', fight: 'A to strike' },
  keys: { walk: 'Arrow keys or WASD to walk', look: 'Walk up to something and press Z', fight: 'J to strike', manual: 'Walk with the arrow keys', join: 'Press Q or R', chip: 'Press E:', end: 'Press Z to go back', menu: 'Z change' },
  pad: { walk: 'Left stick to walk', look: 'Walk up to something and press A', fight: 'A to strike', manual: 'Walk with the left stick.', join: 'Press LB or RB', chip: 'Press Y:', end: 'Press A to go back', menu: 'A change' },
};

let pass = 0;
let fail = 0;

async function run(r) {
  const out = [];
  const T = (name, ok, detail = '') => {
    ok ? pass++ : fail++;
    out.push(`${ok ? 'PASS' : 'FAIL'}  [${r.name}] ${name}${!ok && detail ? `  -> ${detail}` : ''}`);
  };
  const L = await lab({ width: r.w, height: r.h, dpr: 2, touch: r.device === 'touch' });
  const { page, fingers: F } = L;
  const words = { ...WORDS[r.device], ...(r.stick ? WORDS.stick : {}) };
  const shot = (name) => SHOTS && page.screenshot({ path: join(root, 'shots', `hints-${r.name}-${name}.png`) });

  await page.addInitScript(() => {
    window.__pad = null;
    navigator.getGamepads = () => (window.__pad ? [window.__pad] : []);
  });
  await L.newGame();
  if (r.stick) await page.evaluate(() => { window.__game.settings.touchSteer = 'stick'; window.__game.applySettings(); });

  /** One pad reading, held for a moment. */
  const pad = async (buttons, axes = [0, 0], ms = 80) => {
    await page.evaluate(([b, a]) => (window.__pad = { buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: b.includes(i), value: b.includes(i) ? 1 : 0 })), axes: a }), [buttons, axes]);
    await L.wait(ms);
    await page.evaluate(() => (window.__pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0] }));
    await L.wait(60);
  };
  // Tell the game which device this is, the way a player would: by using it. (Touch is known from the screen.)
  if (r.device === 'keys') await page.keyboard.press('KeyX');
  if (r.device === 'pad') await pad([1]);

  // Record every string and panel as it is drawn.
  await page.evaluate(() => {
    const g = window.__game;
    const scenes = g.scenes;
    let cur = { texts: [], panels: [] };
    window.__drawn = cur;
    const render = scenes.render.bind(scenes);
    scenes.render = (gfx) => {
      cur = { texts: [], panels: [] };
      render(gfx);
      window.__drawn = cur;
    };
    const text = g.gfx.text.bind(g.gfx);
    g.gfx.text = (s, x, y, ...rest) => (cur.texts.push({ s, x, y }), text(s, x, y, ...rest));
    const panel = g.gfx.panel.bind(g.gfx);
    g.gfx.panel = (x, y, w, h, ...rest) => (cur.panels.push({ x, y, w, h, border: rest[1] }), panel(x, y, w, h, ...rest));
  });
  const drawn = () =>
    page.evaluate(() => {
      const d = window.__drawn;
      const rows = new Map();
      for (const t of d.texts) rows.set(t.y, (rows.get(t.y) ?? '') + t.s);
      return { all: [...rows.values()].join(' | '), hint: window.__game.scenes.top.hints?.current ?? null, panels: d.panels };
    });
  const waitHint = (id) => page.waitForFunction((id) => (window.__game.scenes.top.hints?.current ?? null) === id, id, { timeout: 6000 }).then(() => L.wait(250).then(() => true), () => false);

  /** The hint panel in CSS pixels must not touch any visible button or the joystick. */
  const clear = async (name) => {
    const o = await page.evaluate(() => {
      const g = window.__game;
      const c = g.screen.canvas.getBoundingClientRect();
      const k = c.width / 320;
      const p = window.__drawn.panels.filter((q) => q.border === '#8a78a8').pop();
      if (!p) return { missing: true, hits: [] };
      const box = { l: c.left + p.x * k, t: c.top + p.y * k, r: c.left + (p.x + p.w) * k, b: c.top + (p.y + p.h) * k };
      const hits = [];
      for (const e of document.querySelectorAll('.tc-btn, .tc-stick')) {
        const q = e.getBoundingClientRect();
        if (q.width === 0 || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') continue;
        if (q.left < box.r && q.right > box.l && q.top < box.b && q.bottom > box.t) hits.push(e.textContent || e.className);
      }
      const hud = window.__drawn.panels.filter((q) => q !== p && q.border !== '#8a78a8' && q.x < p.x + p.w && p.x < q.x + q.w && q.y < p.y + p.h && p.y < q.y + q.h).length;
      return { hits, hud, box: p };
    });
    T(`${name}: the hint covers no button`, !o.missing && o.hits.length === 0, JSON.stringify(o));
    T(`${name}: the hint covers no other panel`, o.hud === 0, JSON.stringify(o));
  };

  // ------------------------------------------------------------ the opening room
  T('the walk hint appears', await waitHint('walk'));
  let d = await drawn();
  T(`it says "${words.walk}"`, d.all.includes(words.walk), d.all);
  await clear('walk');
  await shot('1-walk');

  const from = await L.state();
  const home = { x: Math.round(r.w * 0.2), y: Math.round(r.h * (r.h > r.w ? 0.78 : 0.7)) };
  if (r.device === 'touch') {
    await F.drag(1, home, { x: home.x + 40, y: home.y - 5 }, 6, 16);
    await L.wait(500);
    await F.up(1);
  } else if (r.device === 'keys') {
    await page.keyboard.down('ArrowRight');
    await L.wait(500);
    await page.keyboard.up('ArrowRight');
  } else await pad([], [1, 0], 500);
  const to = await L.state();
  T('doing what it says moves the hero', to.world.x > from.world.x + 15, `${from.world.x} -> ${to.world.x}`);
  T('then the look hint appears', await waitHint('look'));
  d = await drawn();
  T(`it says "${words.look}"`, d.all.includes(words.look), d.all);
  await clear('look');
  await shot('2-look');

  // Take a look at the console: by tapping it, or by standing at it and pressing the button.
  const gameXY = (gx, gy) => page.evaluate(([x, y]) => { const c = window.__game.screen.canvas.getBoundingClientRect(); return { x: c.left + (x / 320) * c.width, y: c.top + (y / 180) * c.height }; }, [gx, gy]);
  const confirm = async () => {
    if (r.device === 'touch') {
      const p = await gameXY(160, 150);
      await F.tap(3, p.x, p.y, 50);
    } else if (r.device === 'keys') await page.keyboard.press('KeyZ', { delay: 50 });
    else await pad([0], [0, 0], 50);
    await L.wait(120);
  };
  if (r.device === 'touch' && !r.stick) {
    const p = await page.evaluate(() => { const w = window.__game.scenes.top.world; return { x: 160 - w.camera.x, y: 80 - w.camera.y }; }).then((q) => gameXY(q.x, q.y));
    await F.tap(2, p.x, p.y, 60);
    await page.waitForFunction(() => window.__game.scenes.top.world.state === 'dialogue', null, { timeout: 6000 }).catch(() => {});
  } else {
    await page.evaluate(() => { const p = window.__game.scenes.top.world.player; p.x = 160; p.y = 98; p.facing = 'up'; });
    await L.wait(100);
    if (r.stick) { const a = (await L.rects()).Action; const c = a && { x: a.x + a.w / 2, y: a.y + a.h / 2 }; if (c) await F.tap(2, c.x, c.y, 60); await L.wait(100); }
    else await confirm();
  }
  T('doing what it says opens the console', (await L.state()).world?.dialogue === 'office_console', JSON.stringify((await L.state()).world));
  T('and the hint goes away', (await drawn()).hint === null);
  for (let i = 0; i < 12 && (await L.state()).world?.map !== 'continue_town'; i++) await confirm();
  await page.waitForFunction(() => window.__game.scenes.top.world.mapDef.id === 'continue_town' && window.__game.scenes.top.world.state === 'play', null, { timeout: 5000 }).catch(() => {});
  await L.wait(1500);
  T('no hint in the town', (await drawn()).hint === null && (await L.state()).world.map === 'continue_town');

  // ------------------------------------------------------------ the first creature
  const near = await page.evaluate(() => {
    const w = window.__game.scenes.top.world;
    w.load('forest_edge', 'from_town');
    w.combat.god = true;
    w.banner = 0;
    w.toasts.length = 0;
    const e = w.combat.enemies.find((q) => !q.dead && !q.hidden);
    if (!e) return null;
    for (const [dx, dy] of [[-46, 0], [46, 0], [0, 40], [0, -40], [-30, 30], [30, 30]])
      if (w.walkableAt(e.x + dx, e.y + dy)) {
        w.player.x = e.x + dx;
        w.player.y = e.y + dy;
        w.camera.snap(w.player.x, w.player.y - 8, w.tiles.pxW, w.tiles.pxH);
        break;
      }
    return e.def.name;
  });
  T('the fight hint appears near a creature', near !== null && (await waitHint('fight')), String(near));
  d = await drawn();
  T(`it says "${words.fight}"`, d.all.includes(words.fight), d.all);
  await clear('fight');
  await page.evaluate(() => (window.__game.scenes.top.hints.high = true));
  await shot('3-fight');
  // The same hint in its other position, which it takes when the hero stands low on the screen.
  const other = await page.evaluate(async () => {
    const h = window.__game.scenes.top.hints;
    Object.defineProperty(h, 'atTop', { value: true, configurable: true });
    await new Promise((ok) => setTimeout(ok, 120));
    return true;
  });
  if (other) await clear('fight, at the top');
  await page.evaluate(() => { delete window.__game.scenes.top.hints.atTop; });

  // Strike the way the hint says until something is hit.
  for (let i = 0; i < 40 && (await drawn()).hint === 'fight'; i++) {
    const e = await page.evaluate(() => {
      const w = window.__game.scenes.top.world;
      const q = w.combat.enemies.filter((z) => !z.dead && !z.hidden).sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y))[0];
      if (!q) return null;
      return { x: q.x - w.camera.x, y: q.y - 8 - w.camera.y, dx: q.x - w.player.x, dy: q.y - w.player.y };
    });
    if (!e) break;
    if (r.device === 'touch' && !r.stick) {
      const p = await gameXY(e.x, e.y);
      await F.tap(2, p.x, p.y, 50);
      await L.wait(350);
    } else {
      // Walking there is not what is being tested: stand next to it, facing it.
      await page.evaluate(() => {
        const w = window.__game.scenes.top.world;
        const q = w.combat.enemies.filter((z) => !z.dead && !z.hidden).sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y))[0];
        w.player.x = q.x - 14; w.player.y = q.y; w.player.facing = 'right';
      });
      if (r.device === 'keys') await page.keyboard.press('KeyJ', { delay: 40 });
      else if (r.device === 'pad') await pad([0], [0, 0], 40);
      else { const a = (await L.rects()).Action; await F.tap(2, a.x + a.w / 2, a.y + a.h / 2, 40); }
      await L.wait(260);
    }
  }
  T('landing a hit puts the hint away', (await drawn()).hint === null);

  // ------------------------------------------------------------ wording elsewhere
  if (!r.stick) {
    const read = async (id, line = 0) => {
      await page.evaluate(([id, line]) => {
        const w = window.__game.scenes.top.world;
        w.combat.enemies.length = 0;
        w.startDialogue(id, null);
        const q = w.dialogue;
        q.lineIndex = line;
        q.shown = q.line.text.length;
      }, [id, line]);
      await L.wait(120);
      const all = (await drawn()).all;
      await page.evaluate(() => { const w = window.__game.scenes.top.world; w.dialogue = null; w.state = 'play'; });
      return all;
    };
    const manual = await read('manual_1', 1);
    T(`the manual says "${words.manual}"`, manual.includes(words.manual), manual);
    const joins = await read('morrow_first', 6);
    T(`Morrow joining says "${words.join}"`, joins.includes(words.join), joins);
    await page.evaluate(() => { const w = window.__game.scenes.top.world; w.startDialogue('manual_1', null); w.dialogue.lineIndex = 1; w.dialogue.shown = 999; });
    await L.wait(120);
    await shot('4-manual');
    await page.evaluate(() => { const w = window.__game.scenes.top.world; w.dialogue = null; w.state = 'play'; w.unlockHero('morrow'); w.party.give?.('overclock', 1); w.party.inventory.overclock = 1; w.party.equipChip('overclock', 'combat'); });
    await L.wait(200);
    await shot('5-hud');
    await page.evaluate(() => window.__game.input.pulse('menu'));
    await L.wait(300);
    const footer = (await drawn()).all;
    T(`the menu says "${words.menu}"`, footer.includes(words.menu), footer);
    await page.evaluate(() => { const m = window.__game.scenes.top; m.tab = 1; m.cursor = 1; });
    await L.wait(150);
    const chip = (await drawn()).all;
    T(`the chip says "${words.chip}"`, chip.includes(words.chip), chip);
    await shot('6-menu');
    await page.evaluate(() => window.__game.input.pulse('menu'));
    await L.wait(250);
    await page.evaluate(() => { window.__game.scenes.top.world.events.emit('event', { id: 'show_credits' }); const e = window.__game.scenes.top; e.phase = 'thanks'; e.cardT = 0; });
    await L.wait(1200);
    const end = (await drawn()).all;
    T(`the ending says "${words.end}"`, end.includes(words.end), end);
    await shot('7-ending');
    await confirm();
    T('and doing that leaves it', await page.evaluate(() => Boolean(window.__game.scenes.top.world)));
  }
  T('no page or console errors', L.problems.length === 0, L.problems.join('; '));
  await L.close();
  console.log(out.join('\n'));
}

/** The "turn your phone sideways" message, on phones held upright and then turned. */
async function turn({ name, w, h, compact }) {
  const out = [];
  const T = (what, ok, detail = '') => {
    ok ? pass++ : fail++;
    out.push(`${ok ? 'PASS' : 'FAIL'}  [turn ${name}] ${what}${!ok && detail ? `  -> ${detail}` : ''}`);
  };
  const L = await lab({ width: w, height: h, dpr: 2 });
  const { page, fingers: F } = L;
  const look = () =>
    page.evaluate(() => {
      const el = document.querySelector('.turn');
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const c = window.__game.screen.canvas.getBoundingClientRect();
      const hits = [...document.querySelectorAll('.tc-btn')].filter((b) => {
        const q = b.getBoundingClientRect();
        return q.width > 0 && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
      });
      return { shown: cs.display !== 'none', opacity: Number(cs.opacity), icon: getComputedStyle(el.querySelector('.turn-icon')).display !== 'none', x: r.left, y: r.top, r: r.right, b: r.bottom, picture: c.top, hits: hits.map((b) => b.textContent) };
    });
  const clear = (o) => o.shown && o.x >= 0 && o.y >= 0 && o.r <= w && o.b <= o.picture && o.hits.length === 0;
  await L.wait(1000);
  let o = await look();
  T('shows on the title screen, clear of the picture and the buttons', clear(o) && o.opacity === 1, JSON.stringify(o));
  T(compact ? 'leaves out the little phone to fit' : 'has the little phone', o.icon === !compact);
  if (SHOTS) await page.screenshot({ path: join(root, 'shots', `turn-${name}-title.png`) });
  await L.newGame({ map: 'forest_edge', spawn: 'from_town', morrow: true });
  await L.wait(700);
  o = await look();
  T('clear of all eight buttons while playing', clear(o), JSON.stringify(o));
  if (SHOTS) await page.screenshot({ path: join(root, 'shots', `turn-${name}-play.png`) });
  // A finger that starts on the words steers, as it does anywhere else.
  const from = (await L.state()).world;
  const mid = { x: w / 2, y: (o.y + o.b) / 2 };
  await F.drag(1, mid, { x: mid.x + 45, y: mid.y }, 6, 16);
  await L.wait(350);
  await F.up(1);
  const to = (await L.state()).world;
  T('never catches a finger', to.x > from.x + 5, `${from.x} -> ${to.x}`);
  await page.setViewportSize({ width: h, height: w });
  await L.wait(400);
  T('goes away when the phone is turned', !(await look()).shown);
  await page.setViewportSize({ width: w, height: h });
  await L.wait(1100);
  o = await look();
  T('comes back when it is turned back', clear(o) && o.opacity === 1, JSON.stringify(o));
  await page.evaluate(() => document.getAnimations().forEach((a) => (a.currentTime = 31000)));
  await L.wait(100);
  T('bows out after half a minute', (await look()).opacity === 0);
  T('no page or console errors', L.problems.length === 0, L.problems.join('; '));
  await L.close();
  console.log(out.join('\n'));
}
const TURNS = [
  { name: 'pixel7', w: P.pixel7.w, h: P.pixel7.h },
  { name: 'iphone14-safari', w: 390, h: 664 },
  { name: 'iphone-se-safari', w: 375, h: 553, compact: true },
  { name: 'small', w: 320, h: 569, compact: true },
];

// Four at a time: every setup has its own browser and server, so they cannot affect each other.
const queue = [...RUNS.map((r) => () => run(r)), ...TURNS.map((r) => () => turn(r))];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await job();
}));
console.log(`\n${pass} passed, ${fail} failed. Emulated devices in Chromium, not physical ones.`);
process.exit(fail ? 1 : 0);
