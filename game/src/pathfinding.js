// Movement ranges (Dijkstra over terrain costs), shortest paths, line of sight and
// attack-range sets. The blue tiles a player sees are exactly the tiles this file returns.
import { tileAt, tileChar } from './terrain.js';
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const DIRS = [[1,0],[-1,0],[0,1],[0,-1]];

export function reachableTiles(state, unit) {
  const budget = Math.max(1, unit.move + (unit.status.slow ? -2 : 0) + (unit.status.haste ? 2 : 0));
  const occupied = new Set(state.units.filter(u => u.hp > 0 && u !== unit).map(u => key(u.x, u.y)));
  const best = new Map([[key(unit.x, unit.y), { x:unit.x, y:unit.y, cost:0, from:null }]]);
  const queue = [{ x:unit.x, y:unit.y, cost:0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx, y = cur.y + dy, t = tileAt(state.map, x, y);
      if (!t || !t.pass || occupied.has(key(x, y))) continue;
      // Enemy zone of control: entering a tile beside a foe costs +1.
      const zoc = state.units.some(u => u.hp > 0 && u.side !== unit.side && dist(u, {x, y}) === 1) ? 1 : 0;
      const cost = cur.cost + t.cost + zoc;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) { best.set(key(x, y), { x, y, cost, from:key(cur.x, cur.y) }); queue.push({ x, y, cost }); }
    }
  }
  return best;
}
export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k && reach.has(k)) { const n = reach.get(k); path.unshift({ x:n.x, y:n.y }); k = n.from; }
  return path;
}
export function lineOfSight(map, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === b.x && y === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (!tileAt(map, x, y).sight) return false;
  }
  return true;
}
export function attackTiles(state, unit, from = unit) {
  const hill = tileChar(state.map, from.x, from.y) === 'H' ? 1 : 0;
  const tiles = [];
  for (let y = 0; y < state.map.length; y++) for (let x = 0; x < state.map[0].length; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.rng[0] && d <= unit.rng[1] + hill && lineOfSight(state.map, from, {x, y})) tiles.push({ x, y });
  }
  return tiles;
}
export function canAttack(state, unit, target, from = unit) {
  const hill = tileChar(state.map, from.x, from.y) === 'H' ? 1 : 0;
  const d = dist(from, target);
  return d >= unit.rng[0] && d <= unit.rng[1] + hill && lineOfSight(state.map, from, target);
}
