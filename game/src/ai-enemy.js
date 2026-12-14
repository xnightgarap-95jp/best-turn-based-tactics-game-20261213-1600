// Enemy AI. For the acting enemy it scores every reachable tile against every hero it could
// hit from there — expected damage, kill bonus, cover and hill value, objective pressure
// (shrine / gate), and a penalty for ending beside several heroes. Abilities fire when the
// score says they beat a plain attack. The AI really moves and attacks; nothing is scripted.
import { reachableTiles, canAttack, dist } from './pathfinding.js';
import { previewAttack } from './combat.js';
import { coverFor, tileChar } from './terrain.js';
import { ABILITIES } from './data-classes.js';

function tileValue(state, unit, tile) {
  let v = 0;
  const ch = tileChar(state.map, tile.x, tile.y);
  if (ch === 'F' || ch === 'G' || ch === '*') v += 6;
  if (ch === 'H') v += 8;
  if (ch === 'L') v -= 25;
  if ((state.mission.objective === 'defend' && ch === '*') ||
      (state.mission.objective === 'seize' && ch === 'G')) v += 60;
  const adjacentHeroes = state.units.filter(u => u.hp > 0 && u.side === 'player' && dist(u, tile) === 1).length;
  v -= adjacentHeroes * (unit.rng[0] >= 2 ? 9 : 3);
  return v;
}
export function planEnemyTurn(state, unit) {
  const reach = reachableTiles(state, unit);
  const heroes = state.units.filter(u => u.hp > 0 && u.side === 'player');
  const ability = ABILITIES[unit.ability];
  let best = { score:-Infinity, tile:{ x:unit.x, y:unit.y }, target:null, useAbility:false };
  for (const tile of reach.values()) {
    const ghost = { ...unit, x:tile.x, y:tile.y };
    let score = tileValue(state, unit, tile) - tile.cost * 0.4;
    let target = null, useAbility = false;
    for (const hero of heroes) {
      if (!canAttack(state, ghost, hero, ghost)) continue;
      const p = previewAttack(state, ghost, hero);
      let s = p.dmg * p.hit / 100 + (p.dmg >= hero.hp ? 40 : 0) + (hero.hp <= 8 ? 10 : 0);
      if (hero.cls === 'cleric' || hero.cls === 'pyromancer') s += 5;
      if (p.counter) s -= p.counter.dmg * p.counter.hit / 200;
      if (unit.cd <= 0 && ability && (ability.kind === 'strike' || ability.kind === 'nova')) s += 7, useAbility = s > score;
      if (s > (target ? target.s : -Infinity)) target = { hero, s };
    }
    if (target) score += target.s;
    else {
      // No shot from here: close on the nearest hero (or the objective tile).
      const goal = objectiveTile(state) || nearest(heroes, tile);
      if (goal) score -= dist(tile, goal) * 2.2;
    }
    // Area abilities: value a blast that catches 2+ heroes.
    if (unit.cd <= 0 && ability && ability.kind === 'area') {
      for (const hero of heroes) {
        if (dist(tile, hero) > (ability.range || 3)) continue;
        const caught = heroes.filter(h => Math.abs(h.x - hero.x) <= 1 && Math.abs(h.y - hero.y) <= 1).length;
        const s = caught * 13;
        if (caught >= 2 && score + s > best.score) best = { score:score + s, tile, target:hero, useAbility:true };
      }
    }
    if (score > best.score) best = { score, tile, target: target ? target.hero : null, useAbility: !!(target && useAbility) };
  }
  return { moveTo:best.tile, target:best.target, useAbility:best.useAbility, reach };
}
function nearest(units, tile) {
  let best = null, bd = Infinity;
  for (const u of units) { const d = dist(u, tile); if (d < bd) { bd = d; best = u; } }
  return best;
}
function objectiveTile(state) {
  if (state.mission.objective !== 'defend') return null;
  for (let y = 0; y < state.map.length; y++) for (let x = 0; x < state.map[0].length; x++)
    if (state.map[y][x] === '*') return { x, y };
  return null;
}
export { coverFor };
