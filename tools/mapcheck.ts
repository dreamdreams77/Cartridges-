import { Rng } from '../src/core/rng';
import { World } from '../src/world/world';
import type { Rect } from '../src/core/types';
import type { WorldContent } from '../src/world/types';

/**
 * Walks every map the way a player could and reports anything unfair: things
 * placed inside walls, and things you cannot reach. Doors are treated as open
 * so reachability is about the layout, not about progress.
 */
export function checkMaps(content: WorldContent): string[] {
  const problems: string[] = [];
  for (const [id, def] of Object.entries(content.maps)) {
    const w = new World(content, new Rng(1));
    const first = def.spawns[0];
    if (!first) {
      problems.push(`${id}: no spawns`);
      continue;
    }
    w.load(id, first.id);
    for (const d of def.doors ?? []) w.flags.add(d.openFlag);

    const STEP = 4;
    const key = (x: number, y: number): string => `${x},${y}`;
    const seen = new Set<string>();
    const start = { x: Math.round(first.x / STEP) * STEP, y: Math.round(first.y / STEP) * STEP };
    if (!w.walkableAt(start.x, start.y)) {
      problems.push(`${id}: first spawn "${first.id}" is not walkable at ${first.x},${first.y}`);
      continue;
    }
    const queue: Array<[number, number]> = [[start.x, start.y]];
    seen.add(key(start.x, start.y));
    for (let qi = 0; qi < queue.length; qi++) {
      const [x, y] = queue[qi] as [number, number];
      for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        const k = key(nx, ny);
        if (seen.has(k) || nx < 0 || ny < 0 || nx > def.w * 16 || ny > def.h * 16) continue;
        if (!w.walkableAt(nx, ny)) continue;
        seen.add(k);
        queue.push([nx, ny]);
      }
    }
    const near = (x: number, y: number, slack: number): boolean => {
      for (let dx = -slack; dx <= slack; dx += STEP) {
        for (let dy = -slack; dy <= slack; dy += STEP) {
          if (seen.has(key(Math.round((x + dx) / STEP) * STEP, Math.round((y + dy) / STEP) * STEP))) return true;
        }
      }
      return false;
    };
    const nearRect = (r: Rect, slack: number): boolean => near(r.x + r.w / 2, r.y + r.h / 2, Math.max(slack, Math.ceil(Math.max(r.w, r.h) / 2) + slack));
    const where = (x: number, y: number): string => `(${Math.round(x)},${Math.round(y)})`;

    for (const s of def.spawns) {
      if (!w.walkableAt(s.x, s.y)) problems.push(`${id}: spawn "${s.id}" ${where(s.x, s.y)} is inside something solid`);
      else if (!near(s.x, s.y, 2)) problems.push(`${id}: spawn "${s.id}" ${where(s.x, s.y)} cannot be reached from "${first.id}"`);
    }
    for (const e of def.enemies ?? []) {
      if (!w.walkableAt(e.x, e.y)) problems.push(`${id}: ${e.type} ${where(e.x, e.y)} stands inside something solid`);
      else if (!near(e.x, e.y, 2)) problems.push(`${id}: ${e.type} ${where(e.x, e.y)} is unreachable`);
    }
    for (const p of def.pickups ?? []) {
      if (!near(p.x, p.y, 6)) problems.push(`${id}: pickup "${p.id}" ${where(p.x, p.y)} is unreachable`);
    }
    for (const c of def.chests ?? []) {
      if (!near(c.x + 8, c.y + 24, 16)) problems.push(`${id}: chest "${c.id}" ${where(c.x, c.y)} cannot be opened from anywhere`);
    }
    for (const l of def.lamps ?? []) {
      if (!near(l.x + 8, l.y + 30, 12)) problems.push(`${id}: save lamp "${l.id}" ${where(l.x, l.y)} cannot be used from anywhere`);
      const sp = def.spawns.find((s) => s.id === l.spawn);
      if (!sp) problems.push(`${id}: lamp "${l.id}" wakes you at unknown spawn "${l.spawn}"`);
    }
    for (const i of def.interacts ?? []) {
      if (!nearRect(i.rect, 14)) problems.push(`${id}: interact "${i.id}" ${where(i.rect.x, i.rect.y)} cannot be reached`);
      if (i.dialogue && !content.dialogues[i.dialogue]) problems.push(`${id}: interact "${i.id}" reads missing dialogue "${i.dialogue}"`);
      if (i.goto && !content.maps[i.goto.map]?.spawns.some((s) => s.id === i.goto?.spawn)) problems.push(`${id}: interact "${i.id}" leads nowhere (${i.goto.map}, ${i.goto.spawn})`);
      for (const c of i.choices ?? []) if (!content.dialogues[c.id]) problems.push(`${id}: interact "${i.id}" has missing dialogue "${c.id}"`);
    }
    for (const x of def.exits ?? []) {
      if (!nearRect(x.rect, 6)) problems.push(`${id}: exit "${x.id}" ${where(x.rect.x, x.rect.y)} cannot be reached`);
      const target = content.maps[x.to];
      if (!target) problems.push(`${id}: exit "${x.id}" goes to unknown map "${x.to}"`);
      else if (!target.spawns.some((s) => s.id === x.spawn)) problems.push(`${id}: exit "${x.id}" arrives at unknown spawn "${x.spawn}" in ${x.to}`);
    }
    for (const t of def.triggers ?? []) {
      if (!nearRect(t.rect, 4)) problems.push(`${id}: trigger "${t.id}" cannot be reached`);
      if (!content.dialogues[t.dialogue]) problems.push(`${id}: trigger "${t.id}" plays missing dialogue "${t.dialogue}"`);
    }
    for (const n of def.npcs ?? []) {
      if (!near(n.x, n.y, 8)) problems.push(`${id}: ${n.npc} ${where(n.x, n.y)} is walled in`);
      if (!content.npcs[n.npc]) problems.push(`${id}: unknown npc "${n.npc}"`);
    }
    for (const d of def.doors ?? []) {
      for (const k of [d.closed, d.open]) if (!content.props[k]) problems.push(`${id}: door "${d.id}" uses unknown prop "${k}"`);
    }
    for (const p of def.props) {
      if (!content.props[p.prop]) problems.push(`${id}: unknown prop "${p.prop}"`);
      if (p.swap && !content.props[p.swap.prop]) problems.push(`${id}: prop "${p.prop}" swaps to unknown "${p.swap.prop}"`);
    }
  }
  // Dialogue references
  for (const d of Object.values(content.dialogues)) {
    const end = d.onEnd;
    if (end?.goto && !content.maps[end.goto.map]) problems.push(`dialogue "${d.id}" sends you to unknown map "${end.goto.map}"`);
  }
  for (const n of Object.values(content.npcs)) {
    for (const c of n.dialogues) if (!content.dialogues[c.id]) problems.push(`npc "${n.id}" says missing dialogue "${c.id}"`);
  }
  return problems;
}
