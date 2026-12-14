// Emberfall Command — game state, activation flow, player actions, ability resolution,
// enemy turns, objectives, campaign progression and input. Rendering lives in
// render-board.js / render-hud.js; rules maths in combat.js / pathfinding.js / ai-enemy.js.
import { CLASSES, ABILITIES, PLAYER_ROSTER } from './data-classes.js';
import { MISSIONS } from './data-missions.js';
import { reachableTiles, pathTo, attackTiles, canAttack, dist, key } from './pathfinding.js';
import { previewAttack, resolveAttack, applyStatus, tickStatuses, areaTiles } from './combat.js';
import { buildQueue, nextAlive } from './turn-order.js';
import { planEnemyTurn } from './ai-enemy.js';
import { tileChar } from './terrain.js';
import { drawBoard, VIEW, tilePx } from './render-board.js';
import { drawHud, drawCampaign, drawEndScreen, drawHelp, hudButtons, missionCardAt } from './render-hud.js';
import { sfx, setMuted, isMuted } from './audio-synth.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
let seed = Number.parseInt(params.get('seed') ?? '', 10);
if (!Number.isInteger(seed)) seed = 20261213;
function rng() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const sleep = ms => new Promise(r => setTimeout(r, ms));

let progress = { stars:[], xp:{} };
try { const raw = localStorage.getItem('emberfall.progress'); if (raw) progress = JSON.parse(raw); } catch { /* private mode */ }
function saveProgress() { try { localStorage.setItem('emberfall.progress', JSON.stringify(progress)); } catch { /* ignore */ } }
const levelOf = rosterIdx => 1 + Math.floor((progress.xp[rosterIdx] || 0) / 100);

let screen = 'campaign'; // campaign | play | help (overlay flag below)
let showHelp = false, hoverMission = -1;
let state = null;
const ui = { mode:'move', moveTiles:[], attackTiles:[], abilityTiles:[], path:null, cursor:{x:2,y:4},
  inspect:null, preview:null, hoverTile:null, busy:false, acted:false, movedFrom:null,
  particles:[], floaters:[], banner:null, shake:0, anim:null };
let nextId = 1;

function makeUnit(cls, name, side, x, y, rosterIdx = -1) {
  const c = CLASSES[cls];
  const level = rosterIdx >= 0 ? levelOf(rosterIdx) : 1;
  const bonusHp = (level - 1) * 3;
  return { id:nextId++, cls, name, side, x, y, rosterIdx, level,
    hp:c.hp + bonusHp, maxHp:c.hp + bonusHp, move:c.move, atk:c.atk + (level - 1),
    def:c.def + Math.floor((level - 1) / 2), spd:c.spd, rng:c.rng.slice(), hit:c.hit,
    crit:c.crit, weapon:c.weapon, ability:c.ability, cd:0, status:{}, xp: rosterIdx >= 0 ? (progress.xp[rosterIdx] || 0) % 100 : 0 };
}
export function startMission(index) {
  const mission = MISSIONS[index];
  nextId = 1;
  const units = [];
  mission.squad.forEach((rosterIdx, i) => {
    const [cls, name] = PLAYER_ROSTER[rosterIdx];
    units.push(makeUnit(cls, name, 'player', mission.heroes[i][0], mission.heroes[i][1], rosterIdx));
  });
  for (const [cls, x, y] of mission.foes)
    units.push(makeUnit(cls, CLASSES[cls].name.replace(/^(Ash |Cinder )/, ''), 'enemy', x, y));
  for (const [x, y] of mission.braziers || [])
    units.push({ id:nextId++, cls:'brazier', name:'Brazier', side:'enemy', x, y, rosterIdx:-1, level:1,
      hp:22, maxHp:22, move:0, atk:0, def:2, spd:0, rng:[0,0], hit:0, crit:0,
      weapon:'—', ability:null, cd:0, status:{}, xp:0 });
  state = { mission, map:mission.map.slice(), units, round:1, phase:'play', activeId:null,
    queue:[], log:[mission.brief], kills:{}, endReason:'', stars:0, reinforced:new Set() };
  screen = 'play';
  banner('MISSION ' + mission.id + ' — ' + mission.name.toUpperCase(), mission.goal);
  beginRound(true);
}
function banner(title, sub) { ui.banner = { title, sub, life:2.6 }; }
function log(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); }
function activeUnit() { return state.units.find(u => u.id === state.activeId) || null; }
function unitAt(x, y) { return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null; }

function beginRound(first = false) {
  if (!first) {
    state.round++;
    for (const r of state.mission.reinforcements || []) {
      if (r.round === state.round && !state.reinforced.has(r.round)) {
        state.reinforced.add(r.round);
        for (const [cls, x, y] of r.foes) if (!unitAt(x, y))
          state.units.push(makeUnit(cls, CLASSES[cls].name, 'enemy', x, y));
        log('⚠ Reinforcements arrive at the map edge!');
        banner('REINFORCEMENTS', 'More Ashen close in — hold the line.');
      }
    }
    // Shrine healing at round start.
    for (const u of state.units)
      if (u.hp > 0 && u.side === 'player' && tileChar(state.map, u.x, u.y) === '*') {
        u.hp = Math.min(u.maxHp, u.hp + 4); floater(u, '+4 shrine', '#8fe388', 15);
      }
    if ((state.mission.objective === 'defend' || state.mission.objective === 'survive') &&
        state.round > state.mission.rounds) return endMission(true,
          state.mission.objective === 'defend' ? 'the shrine bell still rings' : 'dawn breaks — you survived');
  }
  state.queue = buildQueue(state.units.filter(u => u.cls !== 'brazier'));
  advance();
}
async function advance() {
  if (checkEnd()) return;
  const unit = nextAlive(state);
  if (!unit) { beginRound(); return; }
  state.activeId = unit.id;
  ui.mode = 'move'; ui.acted = false; ui.movedFrom = null; ui.inspect = unit; ui.preview = null;
  ui.cursor = { x:unit.x, y:unit.y };
  for (const line of tickStatuses(unit)) { log(line); floater(unit, 'status tick', '#ffb199', 14); }
  if (unit.hp <= 0) { killUnit(unit, null); return advance(); }
  refreshOverlays();
  statusEl.textContent = unit.name + ' to act. Round ' + state.round + '. ' + state.mission.goal;
  if (unit.side === 'enemy') { ui.busy = true; await sleep(420); await enemyAct(unit); }
  else { ui.busy = false; sfx.turn(); }
}
function refreshOverlays() {
  const u = activeUnit();
  ui.moveTiles = []; ui.attackTiles = []; ui.abilityTiles = []; ui.path = null;
  if (!u || u.side !== 'player' || state.phase !== 'play') return;
  if (ui.mode === 'move' && !ui.movedFrom)
    ui.moveTiles = [...reachableTiles(state, u).values()].filter(t => !(t.x === u.x && t.y === u.y));
  if (ui.mode === 'move' || ui.mode === 'attack') ui.attackTiles = attackTiles(state, u);
  if (ui.mode === 'ability') ui.abilityTiles = abilityTargetTiles(u);
}
function abilityTargetTiles(u) {
  const ab = ABILITIES[u.ability];
  if (!ab) return [];
  const tiles = [];
  if (ab.kind === 'area') {
    for (let y = 0; y < 10; y++) for (let x = 0; x < 14; x++)
      if (Math.abs(x - u.x) + Math.abs(y - u.y) <= ab.range) tiles.push({ x, y });
  } else if (ab.kind === 'ally') {
    for (const a of state.units) if (a.hp > 0 && a.side === u.side && dist(u, a) <= ab.range) tiles.push({ x:a.x, y:a.y });
  } else tiles.push(...attackTiles(state, u));
  return tiles;
}
function floater(unit, text, color = '#ffffff', size = 18) {
  const { px, py } = tilePx(unit.x, unit.y);
  ui.floaters.push({ x:px + 29, y:py + 6, text, color, size, life:1.5 });
}
function burst(x, y, color, n = 16, speed = 130) {
  const { px, py } = tilePx(x, y);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.3 + rng());
    ui.particles.push({ x:px + 29, y:py + 29, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 40,
      r:2 + rng() * 3.5, color, life:0.55 + rng() * 0.5 });
  }
}
async function animateMove(unit, path) {
  ui.busy = true;
  for (let i = 1; i < path.length; i++) {
    const from = tilePx(path[i - 1].x, path[i - 1].y), to = tilePx(path[i].x, path[i].y);
    const t0 = performance.now();
    await new Promise(done => {
      const step = now => {
        const k = Math.min(1, (now - t0) / 150);
        ui.anim = { unitId:unit.id, x:from.px + 29 + (to.px - from.px) * k, y:from.py + 30 + (to.py - from.py) * k };
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    unit.x = path[i].x; unit.y = path[i].y; sfx.step();
  }
  ui.anim = null;
}
function killUnit(unit, by) {
  unit.hp = Math.min(unit.hp, 0);
  burst(unit.x, unit.y, unit.side === 'player' ? '#8fd8ff' : '#ff9a8f', 26, 170);
  floater(unit, '☠ ' + unit.name + ' falls', '#ffd9a0', 17);
  log('☠ ' + unit.name + ' (' + (CLASSES[unit.cls]?.name || 'Brazier') + ') is defeated' + (by ? ' by ' + by.name : '') + '.');
  sfx.death();
  if (by && by.rosterIdx >= 0) { state.kills[by.id] = (state.kills[by.id] || 0) + 1; by.xp += 30; }
}
function checkEnd() {
  if (!state || state.phase !== 'play') return true;
  const heroes = state.units.filter(u => u.side === 'player' && u.hp > 0);
  const foes = state.units.filter(u => u.side === 'enemy' && u.cls !== 'brazier' && u.hp > 0);
  if (!heroes.length) { endMission(false, 'the Emberwatch has fallen'); return true; }
  const obj = state.mission.objective;
  if (obj === 'rout' && !foes.length) { endMission(true, 'the Ashen host is routed'); return true; }
  if (obj === 'boss' && !state.units.some(u => u.cls === 'golem' && u.hp > 0)) { endMission(true, 'the Ash Golem crumbles'); return true; }
  if (obj === 'destroy' && !state.units.some(u => u.cls === 'brazier' && u.hp > 0)) { endMission(true, 'the braziers are cold'); return true; }
  return false;
}
function endMission(won, reason) {
  state.phase = won ? 'won' : 'lost'; state.endReason = reason; ui.busy = false;
  ui.moveTiles = []; ui.attackTiles = []; ui.abilityTiles = [];
  if (won) {
    const heroesAlive = state.units.filter(u => u.side === 'player' && u.hp > 0).length;
    state.stars = 1 + (state.round <= state.mission.par ? 1 : 0) +
      (heroesAlive === state.mission.squad.length ? 1 : 0);
    const idx = state.mission.id - 1;
    progress.stars[idx] = Math.max(progress.stars[idx] || 0, state.stars);
    for (const u of state.units) if (u.rosterIdx >= 0)
      progress.xp[u.rosterIdx] = (progress.xp[u.rosterIdx] || 0) + 40 + (state.kills[u.id] || 0) * 30;
    saveProgress(); sfx.victory();
  } else sfx.defeat();
  log((won ? '🏆 Victory — ' : '💀 Defeat — ') + reason + '.');
}
async function finishActivation(unit) {
  // End-of-activation tile effects and objective checks.
  if (unit.hp > 0 && tileChar(state.map, unit.x, unit.y) === 'L') {
    unit.hp -= 6; floater(unit, 'LAVA -6', '#ff9a5e', 17); burst(unit.x, unit.y, '#ff7a3c', 14);
    log(unit.name + ' ends on lava and burns for 6.');
    if (unit.hp <= 0) killUnit(unit, null);
  }
  if (unit.side === 'player' && state.mission.objective === 'seize' &&
      tileChar(state.map, unit.x, unit.y) === 'G' && unit.hp > 0) {
    endMission(true, unit.name + ' seizes the gate'); return;
  }
  if (unit.side === 'enemy' && state.mission.objective === 'defend' &&
      tileChar(state.map, unit.x, unit.y) === '*' && unit.hp > 0) {
    endMission(false, 'the shrine is desecrated'); return;
  }
  state.queue.shift();
  ui.busy = false;
  await sleep(240);
  advance();
}
function applyHitFx(attacker, defender, result) {
  for (const e of result.events) {
    const col = e.type === 'miss' ? '#c8d2de' : e.type === 'crit' ? '#ffe27a' : '#ff8f7a';
    floater(e.unit, (e.counter ? 'counter ' : '') + e.text, col, e.type === 'crit' ? 23 : 18);
    if (e.type !== 'miss') burst(e.unit.x, e.unit.y, col, e.type === 'crit' ? 24 : 14);
  }
  if (result.crit) { ui.shake = 7; sfx.crit(); }
  else if (result.hit) sfx.hit(); else sfx.miss();
  if (defender.hp <= 0) killUnit(defender, attacker);
  if (attacker.hp <= 0) killUnit(attacker, defender);
}
async function doAttack(attacker, defender, opts = {}) {
  const ranged = dist(attacker, defender) > 1;
  if (attacker.cls === 'archer' || attacker.cls === 'engineer') sfx.bow();
  else if (attacker.cls === 'pyromancer') sfx.fire();
  else if (attacker.cls === 'frost') sfx.frost();
  else sfx.sword();
  if (ranged) { burst(defender.x, defender.y, CLASSES[attacker.cls].color, 8, 80); await sleep(190); }
  const result = resolveAttack(state, attacker, defender, rng, opts);
  const p = result.preview;
  log(attacker.name + ' → ' + defender.name + ': ' + p.hit + '% to hit' +
    (p.reasons.length ? ' (' + p.reasons.join(', ') + ')' : '') + ' — ' +
    (result.hit ? (result.crit ? 'CRITICAL ' : '') + result.dmg + ' damage.' : 'missed.'));
  if (result.counter) log('↩ ' + defender.name + ' counterattacks ' + attacker.name + '.');
  applyHitFx(attacker, defender, result);
  if (attacker.rosterIdx >= 0 && result.hit) attacker.xp += 10;
  await sleep(430);
  return result;
}
async function doAbility(unit, targetTile) {
  const ab = ABILITIES[unit.ability];
  unit.cd = ab.cd;
  log('✦ ' + unit.name + ' uses ' + ab.name + '!');
  if (ab.kind === 'self') { // Shieldwall
    for (const a of state.units)
      if (a.hp > 0 && a.side === unit.side && dist(unit, a) <= 1) { applyStatus(a, 'shield', 3); floater(a, 'SHIELD +4 Def', '#f2b544', 15); }
    burst(unit.x, unit.y, '#f2b544', 22); sfx.heal();
  } else if (ab.kind === 'nova') { // Frost Nova / Slag Slam
    if (unit.cls === 'frost') sfx.frost(); else { sfx.hit(); ui.shake = 6; }
    burst(unit.x, unit.y, CLASSES[unit.cls].color, 34, 200);
    for (const e of state.units.filter(u => u.hp > 0 && u.side !== unit.side && dist(unit, u) <= 1)) {
      const dmg = Math.max(2, unit.atk - 2 - e.def);
      e.hp -= dmg; floater(e, '-' + dmg, '#bfe9ff', 18);
      if (unit.cls === 'frost') { applyStatus(e, 'slow', 2); floater(e, 'SLOWED', '#bfe9ff', 14); }
      if (e.hp <= 0) killUnit(e, unit);
    }
  } else if (ab.kind === 'ally') { // Mend
    const ally = unitAt(targetTile.x, targetTile.y);
    if (ally) { ally.hp = Math.min(ally.maxHp, ally.hp + 14);
      delete ally.status.burn; delete ally.status.poison;
      floater(ally, '+14 Mend', '#8fe388', 19); burst(ally.x, ally.y, '#8fe388', 20, 90); sfx.heal();
      log(ally.name + ' is mended for 14 and cleansed.'); }
  } else if (ab.kind === 'area') { // Volley / Fireball / Grenade / Eruption
    if (unit.ability === 'fireball' || unit.ability === 'eruption') sfx.fire();
    else if (unit.ability === 'volley') sfx.bow(); else sfx.hit();
    ui.shake = 6;
    for (const t of areaTiles(targetTile.x, targetTile.y, ab.radius, state.map)) {
      burst(t.x, t.y, CLASSES[unit.cls].color, 9, 120);
      if (unit.ability === 'grenade' && tileChar(state.map, t.x, t.y) === 'C') {
        state.map[t.y] = state.map[t.y].substring(0, t.x) + '.' + state.map[t.y].substring(t.x + 1);
        log('💥 A crate is blasted apart — that cover is gone.');
      }
      const victim = unitAt(t.x, t.y);
      if (victim && victim.side !== unit.side) {
        const dmg = Math.max(3, unit.atk + 4 - victim.def);
        victim.hp -= dmg; floater(victim, '-' + dmg, '#ffb199', 19);
        if (unit.ability === 'fireball' || unit.ability === 'eruption') applyStatus(victim, 'burn', 2);
        if (victim.hp <= 0) killUnit(victim, unit);
      }
    }
  } else if (ab.kind === 'line') { // Piercing Thrust
    const target = unitAt(targetTile.x, targetTile.y);
    if (target) {
      await doAttack(unit, target, { dmgBonus:2 });
      const behind = unitAt(target.x + Math.sign(target.x - unit.x), target.y + Math.sign(target.y - unit.y));
      if (behind && behind.side !== unit.side && behind.hp > 0) {
        behind.hp -= Math.max(2, unit.atk - behind.def);
        floater(behind, 'pierced', '#8fd8ff', 16);
        if (behind.hp <= 0) killUnit(behind, unit);
      }
    }
  } else { // strike abilities with a rider
    const target = unitAt(targetTile.x, targetTile.y);
    if (target) {
      const behind = state.units.some(u => u.hp > 0 && u.side === unit.side && u !== unit &&
        dist(u, target) === 1 && (u.x - target.x) === -(unit.x - target.x) && (u.y - target.y) === -(unit.y - target.y));
      const opts = unit.ability === 'backstab' && behind ? { guaranteedCrit:true, dmgBonus:3 }
        : unit.ability === 'lunge' && target.hp < target.maxHp / 2 ? { dmgBonus:4 } : { dmgBonus:1 };
      const res = await doAttack(unit, target, opts);
      if (res.hit && target.hp > 0) {
        if (unit.ability === 'venom') { applyStatus(target, 'poison', 3); floater(target, 'POISONED', '#8fd14f', 14); }
        if (unit.ability === 'acid') { applyStatus(target, 'melt', 2); floater(target, 'DEF -3', '#7ed491', 14); }
        if (unit.ability === 'hex') { applyStatus(target, 'slow', 2); applyStatus(target, 'weaken', 2); floater(target, 'HEXED', '#ff6ec7', 14); }
      }
    }
  }
  await sleep(420);
}
async function enemyAct(unit) {
  const plan = planEnemyTurn(state, unit);
  if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
    const path = pathTo(plan.reach, plan.moveTo.x, plan.moveTo.y);
    if (path.length > 1) await animateMove(unit, path);
  }
  if (checkEnd()) return;
  if (plan.target && plan.target.hp > 0) {
    if (plan.useAbility && unit.cd <= 0 && ABILITIES[unit.ability])
      await doAbility(unit, { x:plan.target.x, y:plan.target.y });
    else if (canAttack(state, unit, plan.target)) await doAttack(unit, plan.target);
  } else log(unit.name + ' advances, seeking a target.');
  ui.busy = false;
  finishActivation(unit);
}
async function playerMove(unit, tile) {
  const reach = reachableTiles(state, unit);
  const path = pathTo(reach, tile.x, tile.y);
  if (path.length < 2) return;
  ui.movedFrom = { x:unit.x, y:unit.y };
  await animateMove(unit, path);
  ui.busy = false; ui.mode = 'attack';
  log(unit.name + ' moves to ' + tileChar(state.map, unit.x, unit.y) + ' ground (' + unit.x + ',' + unit.y + ').');
  refreshOverlays();
}
async function playerActOnTile(tile) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || ui.busy || state.phase !== 'play') return;
  const target = unitAt(tile.x, tile.y);
  if (ui.mode === 'ability') {
    if (ui.abilityTiles.some(t => t.x === tile.x && t.y === tile.y)) {
      ui.busy = true; ui.acted = true; await doAbility(unit, tile); finishActivation(unit);
    }
    return;
  }
  if (target && target.side === 'enemy' && canAttack(state, unit, target)) {
    ui.busy = true; ui.acted = true; await doAttack(unit, target); finishActivation(unit); return;
  }
  if (target) { ui.inspect = target; sfx.select(); return; }
  if (!ui.movedFrom && ui.moveTiles.some(t => t.x === tile.x && t.y === tile.y)) await playerMove(unit, tile);
}
function pressButton(id) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || ui.busy || state.phase !== 'play') return;
  if (id === 'attack') { ui.mode = 'attack'; sfx.select(); }
  else if (id === 'ability') {
    const ab = ABILITIES[unit.ability];
    if (unit.cd > 0) return;
    if (ab.kind === 'self' || ab.kind === 'nova') {
      ui.busy = true; ui.acted = true;
      doAbility(unit, { x:unit.x, y:unit.y }).then(() => finishActivation(unit));
      return;
    }
    ui.mode = 'ability'; sfx.select();
  } else if (id === 'undo' && ui.movedFrom && !ui.acted) {
    unit.x = ui.movedFrom.x; unit.y = ui.movedFrom.y; ui.movedFrom = null; ui.mode = 'move'; sfx.select();
  } else if (id === 'wait') { log(unit.name + ' waits.'); finishActivation(unit); return; }
  refreshOverlays();
}
function updateHover(tile) {
  ui.hoverTile = tile;
  const unit = state && activeUnit();
  ui.preview = null;
  if (!unit || !tile) return;
  const target = unitAt(tile.x, tile.y);
  if (target && target.side !== unit.side && unit.side === 'player' && canAttack(state, unit, target))
    ui.preview = { attacker:unit, defender:target, p:previewAttack(state, unit, target) };
  if (!ui.movedFrom && unit.side === 'player' && ui.mode === 'move' &&
      ui.moveTiles.some(t => t.x === tile.x && t.y === tile.y))
    ui.path = pathTo(reachableTiles(state, unit), tile.x, tile.y);
  else ui.path = null;
}
function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  return { x:(ev.clientX - r.left) * VIEW.w / r.width, y:(ev.clientY - r.top) * VIEW.h / r.height };
}
function tileFromPx(px, py) {
  const x = Math.floor((px - VIEW.ox) / VIEW.cell), y = Math.floor((py - VIEW.oy) / VIEW.cell);
  return x >= 0 && x < 14 && y >= 0 && y < 10 ? { x, y } : null;
}
canvas.addEventListener('pointermove', ev => {
  const p = toLogical(ev);
  if (screen === 'campaign') { hoverMission = missionCardAt(p.x, p.y); return; }
  const tile = tileFromPx(p.x, p.y);
  if (tile) { ui.cursor = tile; updateHover(tile); }
});
canvas.addEventListener('pointerdown', ev => {
  const p = toLogical(ev);
  if (showHelp) { showHelp = false; return; }
  if (screen === 'campaign') {
    const i = missionCardAt(p.x, p.y);
    if (i >= 0 && (i === 0 || progress.stars[i - 1] > 0)) { sfx.select(); startMission(i); }
    return;
  }
  if (state.phase !== 'play') {
    if (p.x >= 470 && p.x <= 810 && p.y >= 478 && p.y <= 530) nextAfterEnd();
    return;
  }
  for (const b of hudButtons(state, ui))
    if (b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { pressButton(b.id); return; }
  const tile = tileFromPx(p.x, p.y);
  if (tile) playerActOnTile(tile);
});
function nextAfterEnd() {
  if (state.phase === 'won' && state.mission.id < 8) startMission(state.mission.id);
  else if (state.phase === 'lost') startMission(state.mission.id - 1);
  else screen = 'campaign';
}
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (k === 'h') { showHelp = !showHelp; return; }
  if (showHelp) { showHelp = false; return; }
  if (screen === 'campaign') {
    const n = Number.parseInt(k, 10);
    if (n >= 1 && n <= 8 && (n === 1 || progress.stars[n - 2] > 0)) startMission(n - 1);
    return;
  }
  if (state.phase !== 'play') {
    if (k === 'enter' || k === ' ') nextAfterEnd();
    if (k === 'escape') screen = 'campaign';
    return;
  }
  if (k.startsWith('arrow')) {
    ev.preventDefault();
    ui.cursor.x = Math.max(0, Math.min(13, ui.cursor.x + (k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0)));
    ui.cursor.y = Math.max(0, Math.min(9, ui.cursor.y + (k === 'arrowdown' ? 1 : k === 'arrowup' ? -1 : 0)));
    updateHover(ui.cursor);
  } else if (k === 'enter' || k === ' ') { ev.preventDefault(); playerActOnTile(ui.cursor); }
  else if (k === '1') pressButton('attack');
  else if (k === '2') pressButton('ability');
  else if (k === 'e') pressButton('wait');
  else if (k === 'tab') {
    ev.preventDefault();
    const alive = state.units.filter(u => u.hp > 0);
    const i = alive.indexOf(ui.inspect);
    ui.inspect = alive[(i + 1) % alive.length];
    ui.cursor = { x:ui.inspect.x, y:ui.inspect.y };
  } else if (k === 'escape') { ui.mode = 'move'; ui.preview = null; refreshOverlays(); }
});
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  ui.shake = Math.max(0, ui.shake - dt * 26);
  if (ui.banner) { ui.banner.life -= dt; if (ui.banner.life <= 0) ui.banner = null; }
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  ui.particles = ui.particles.filter(p => p.life > 0);
  for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt; }
  ui.floaters = ui.floaters.filter(f => f.life > 0);
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (screen === 'campaign') drawCampaign(ctx, progress, now, hoverMission);
  else {
    drawHud(ctx, state, ui, now);
    drawBoard(ctx, state, ui, now);
    if (state.phase !== 'play') drawEndScreen(ctx, state, ui, now);
  }
  if (showHelp) drawHelp(ctx);
}
// Hooks the screenshot stager (shots.js) drives — the same functions real play uses.
export const game = { startMission, get state() { return state; }, ui, refreshOverlays,
  updateHover, setActive(id) { state.activeId = id;
    state.queue = [id, ...state.queue.filter(q => q !== id)]; },
  setProgress(p) { progress = p; }, floater, burst, log };
const shot = params.get('shot');
if (shot) {
  stageShot(shot, game);
  let painted = 0;
  const paint = () => { frame(performance.now()); painted++;
    if (painted < 3) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
} else {
  statusEl.textContent = 'Emberfall Command. Choose a mission.';
  requestAnimationFrame(frame);
}
void key;
