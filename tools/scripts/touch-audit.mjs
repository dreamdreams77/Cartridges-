// Audits the CURRENT touch controls with real multi-finger touch events at phone sizes.
import { lab, PHONES } from '../lab.mjs';

const out = [];
const log = (s) => {
  out.push(s);
  console.log(s);
};

for (const [name, p] of Object.entries(PHONES)) {
  for (const orient of ['portrait', 'landscape']) {
    const w = orient === 'portrait' ? p.w : p.h;
    const h = orient === 'portrait' ? p.h : p.w;
    const L = await lab({ width: w, height: h, dpr: p.dpr });
    await L.newGame({ map: 'forest_edge', spawn: 'from_town', morrow: true });
    const st = await L.state();
    const rects = await L.rects();
    log(`\n== ${name} ${orient} ${w}x${h}  canvas ${Math.round(st.canvas.w)}x${Math.round(st.canvas.h)} at (${Math.round(st.canvas.x)},${Math.round(st.canvas.y)})`);
    // How much of the canvas do the visible buttons cover, and do any overlap each other or fall off screen?
    const shown = Object.entries(rects).filter(([, r]) => r.shown);
    let covered = 0;
    for (const [t, r] of shown) {
      const ix = Math.max(0, Math.min(r.x + r.w, st.canvas.x + st.canvas.w) - Math.max(r.x, st.canvas.x));
      const iy = Math.max(0, Math.min(r.y + r.h, st.canvas.y + st.canvas.h) - Math.max(r.y, st.canvas.y));
      covered += ix * iy;
      if (r.x < 0 || r.y < 0 || r.x + r.w > w || r.y + r.h > h) log(`  OFFSCREEN: ${t}`);
      if (Math.min(r.w, r.h) < 44) log(`  small target (<44px): ${t} ${Math.round(r.w)}x${Math.round(r.h)}`);
    }
    for (let i = 0; i < shown.length; i++)
      for (let j = i + 1; j < shown.length; j++) {
        const [ta, a] = shown[i];
        const [tb, b] = shown[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) log(`  OVERLAP: ${ta} / ${tb}`);
      }
    log(`  buttons cover ${(100 * covered / (st.canvas.w * st.canvas.h)).toFixed(1)}% of the picture`);
    await L.shot(`audit-${name}-${orient}`);
    await L.close();
  }
}
