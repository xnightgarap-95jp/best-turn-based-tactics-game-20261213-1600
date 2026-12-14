// Combat maths and resolution. Every attack is previewed with the exact numbers used here:
// hit chance (cover, elevation, flanking), damage, crit, and the counterattack if one is owed.
// A miss always explains itself in the log ("missed — forest cover").
import { coverFor, onHill, tileChar } from './terrain.js';
import { canAttack, dist } from './pathfinding.js';

export function effectiveAtk(unit) { return unit.atk - (unit.status.weaken ? 3 : 0); }
export function effectiveDef(unit) {
  return Math.max(0, unit.def + (unit.status.shield ? 4 : 0) - (unit.status.melt ? 3 : 0));
}
// Flanking: an ally of the attacker stands on the opposite side of the defender.
export function isFlanking(state, attacker, defender) {
  return state.units.some(u => u.hp > 0 && u !== attacker && u.side === attacker.side &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1 &&
    (u.x - defender.x) === -(attacker.x - defender.x) && (u.y - defender.y) === -(attacker.y - defender.y) &&
    (attacker.x !== defender.x || attacker.y !== defender.y));
}
export function previewAttack(state, attacker, defender, opts = {}) {
  const cover = coverFor(state.map, defender, attacker);
  const high = onHill(state.map, attacker) && !onHill(state.map, defender);
  const low = onHill(state.map, defender) && !onHill(state.map, attacker);
  const flank = isFlanking(state, attacker, defender);
  let hit = attacker.hit - cover + (high ? 10 : 0) - (low ? 10 : 0) + (flank ? 15 : 0) + (opts.hitBonus || 0);
  hit = Math.max(25, Math.min(100, hit));
  let dmg = Math.max(1, effectiveAtk(attacker) + (high ? 2 : 0) + (flank ? 2 : 0) + (opts.dmgBonus || 0) - effectiveDef(defender));
  const crit = opts.guaranteedCrit ? 100 : attacker.crit + (flank ? 10 : 0);
  const counter = defender.hp > 0 && !opts.noCounter && canAttack(state, defender, attacker)
    ? previewAttack(state, defender, attacker, { noCounter:true }) : null;
  const reasons = [];
  if (cover) reasons.push('cover -' + cover + '%');
  if (high) reasons.push('high ground +10% / +2 dmg');
  if (low) reasons.push('shooting uphill -10%');
  if (flank) reasons.push('FLANKING +15% / +2 dmg');
  return { hit, dmg, critDmg: Math.round(dmg * 1.6), crit, cover, flank, high, counter, reasons };
}
export function resolveAttack(state, attacker, defender, rng, opts = {}) {
  const p = previewAttack(state, attacker, defender, opts);
  const roll = Math.floor(rng() * 100);
  const events = [];
  if (roll >= p.hit) {
    const why = p.cover >= 25 ? 'forest/crate cover' : p.cover ? 'cover' : 'evaded';
    events.push({ type:'miss', unit:defender, text:'MISS — ' + why });
    return { hit:false, dmg:0, crit:false, preview:p, events, counter:null };
  }
  const crit = Math.floor(rng() * 100) < p.crit;
  const dmg = crit ? p.critDmg : p.dmg;
  defender.hp -= dmg;
  events.push({ type: crit ? 'crit' : 'hit', unit:defender, text:(crit ? 'CRIT ' : '') + '-' + dmg });
  let counter = null;
  if (defender.hp > 0 && p.counter) {
    counter = resolveAttack(state, defender, attacker, rng, { noCounter:true, dmgBonus:-2 });
    events.push(...counter.events.map(e => ({ ...e, counter:true })));
  }
  return { hit:true, dmg, crit, preview:p, events, counter };
}
export function applyStatus(unit, name, rounds) {
  unit.status[name] = Math.max(unit.status[name] || 0, rounds);
}
// Damage-over-time and expiry at the start of a unit's activation. Returns log lines.
export function tickStatuses(unit) {
  const lines = [];
  if (unit.status.burn) { unit.hp -= 4; lines.push(unit.name + ' burns for 4.'); }
  if (unit.status.poison) { unit.hp -= 3; lines.push(unit.name + ' suffers 3 poison damage.'); }
  for (const k of Object.keys(unit.status)) { unit.status[k]--; if (unit.status[k] <= 0) delete unit.status[k]; }
  if (unit.cd > 0) unit.cd--;
  return lines;
}
export function areaTiles(cx, cy, radius, map) {
  const out = [];
  for (let y = cy - radius; y <= cy + radius; y++) for (let x = cx - radius; x <= cx + radius; x++)
    if (x >= 0 && y >= 0 && y < map.length && x < map[0].length) out.push({ x, y });
  return out;
}
export { dist, tileChar };
