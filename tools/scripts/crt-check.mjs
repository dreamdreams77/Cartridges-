// Checks the optional CRT filter in a real browser: it must switch on, really draw
// (scanline rows darker than the rows between), and switch off again cleanly.
export default async function (page, vp, { shot }) {
  if (vp.name !== 'desktop') return;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__game));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__game.input.press('confirm'));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__game.input.release('confirm'));
  await page.waitForTimeout(1500);
  await shot('clean');

  const on = await page.evaluate(() => {
    const g = window.__game;
    g.settings.display = 'crt';
    g.applySettings();
    return { supported: g.crt.supported, active: g.crt.active };
  });
  console.log('crt supported/active:', JSON.stringify(on));
  if (!on.supported) {
    console.log('WebGL is not available in this browser: the filter correctly reports unsupported and the game falls back to scanlines.');
    return;
  }
  await page.waitForTimeout(500);
  await shot('crt');

  // Measure with the curve off, so source rows line up with device rows.
  await page.evaluate(() => {
    window.__game.crt.params.curve = 0;
  });
  await page.waitForTimeout(200);

  // Average brightness down each pixel row of the middle of the GL canvas: scanlines make it periodic.
  const stats = await page.evaluate(() => {
    const crt = document.getElementById('crt');
    const c = document.createElement('canvas');
    c.width = crt.width;
    c.height = crt.height;
    const x = c.getContext('2d');
    x.drawImage(crt, 0, 0);
    const midX = Math.floor(c.width * 0.4);
    const w = Math.floor(c.width * 0.2);
    const d = x.getImageData(midX, 0, w, c.height).data;
    const rows = [];
    for (let y = 0; y < c.height; y++) {
      let s = 0;
      for (let i = 0; i < w; i++) {
        const k = (y * w + i) * 4;
        s += d[k] + d[k + 1] + d[k + 2];
      }
      rows.push(s / (w * 3));
    }
    const scale = c.height / 180;
    // Compare the middle of each source row to its edge.
    // Device rows of one source row: the outer two sit near the gap between scanlines, the inner two in the beam.
    let mid = 0;
    let edge = 0;
    let n = 0;
    const k = Math.round(scale);
    for (let r = 20; r < 160; r++) {
      const y0 = r * k;
      edge += (rows[y0] + rows[y0 + k - 1]) / 2;
      mid += (rows[y0 + Math.floor(k / 2) - 1] + rows[y0 + Math.floor(k / 2)]) / 2;
      n++;
    }
    return { size: [c.width, c.height], mid: mid / n, edge: edge / n };
  });
  console.log('row brightness (middle of source row vs its edge):', JSON.stringify(stats));
  if (!(stats.mid > stats.edge * 1.05)) throw new Error('CRT scanlines are not visible in the output');

  await page.evaluate(() => {
    const g = window.__game;
    g.crt.params.curve = 0.06;
    g.settings.display = 'clean';
    g.applySettings();
  });
  const off = await page.evaluate(() => ({ active: window.__game.crt.active, hidden: document.getElementById('crt').hidden }));
  console.log('after switching off:', JSON.stringify(off));
  if (off.active || !off.hidden) throw new Error('CRT did not switch off');
}
