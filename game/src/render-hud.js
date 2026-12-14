// HUD: top bar (mission / round / objective), right rail (turn order queue, selected unit
// card, combat preview with reasons, action buttons, battle log) and the campaign /
// victory / help screens. Every number shown comes from the same rules the game resolves.
import { CLASSES, ABILITIES, STATUS, PLAYER_ROSTER } from './data-classes.js';
import { MISSIONS, CAMPAIGN } from './data-missions.js';
import { queuePreview } from './turn-order.js';
import { drawUnitFigure, VIEW } from './render-board.js';
import { tileAt } from './terrain.js';

const INK = '#eef1f5', MUT = '#9aa7b8', GOLD = '#ffe27a', PANEL = '#171d28', EDGE = '#2c3648';
function box(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size = 14, color = INK, bold = false, align = 'left') {
  ctx.fillStyle = color; ctx.font = (bold ? '800 ' : '600 ') + size + 'px system-ui';
  ctx.textAlign = align; ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size = 13, color = INK, lh = 17, maxLines = 3) {
  ctx.font = '600 ' + size + 'px system-ui';
  const words = String(s).split(' '); let line = '', lines = 0;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line, x, y + lines * lh, size, color); line = ''; lines++;
      if (lines >= maxLines) return y + lines * lh;
    }
    line += w + ' ';
  }
  if (line && lines < maxLines) { text(ctx, line.trim(), x, y + lines * lh, size, color); lines++; }
  return y + lines * lh;
}
export function hudButtons(state, ui) {
  const active = state.units.find(u => u.id === state.activeId);
  const mine = active && active.side === 'player' && !ui.busy && state.phase === 'play';
  const ab = active ? ABILITIES[active.ability] : null;
  const defs = [
    { id:'attack', label:'⚔ Attack', sub: active ? active.weapon + ' · rng ' + active.rng[0] + '-' + active.rng[1] : '', on: mine && !ui.acted },
    { id:'ability', label:'✦ ' + (ab ? ab.name : 'Ability'), sub: active ? (active.cd > 0 ? 'cooldown ' + active.cd + ' rounds' : 'ready — click, then target') : '', on: mine && !ui.acted && active.cd <= 0 },
    { id:'undo', label:'↩ Undo move', sub:'before acting', on: mine && ui.movedFrom && !ui.acted },
    { id:'wait', label:'⏭ Wait / End turn', sub:'key E', on: mine },
  ];
  return defs.map((d, i) => ({ ...d, x: 852 + (i % 2) * 204, y: 470 + Math.floor(i / 2) * 56, w: 196, h: 50, enabled: !!d.on, mode: ui.mode }));
}
export function drawHud(ctx, state, ui, t) {
  ctx.fillStyle = '#0d1119'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // top bar
  box(ctx, 8, 6, 1264, 50, '#141b28');
  text(ctx, '🔥 ' + CAMPAIGN.title, 20, 38, 21, GOLD, true);
  text(ctx, 'Mission ' + state.mission.id + '/8 · ' + state.mission.name, 330, 30, 16, INK, true);
  text(ctx, state.mission.place, 330, 48, 12, MUT);
  const active = state.units.find(u => u.id === state.activeId);
  text(ctx, 'ROUND ' + state.round, 830, 38, 18, INK, true, 'center');
  text(ctx, active ? (active.side === 'player' ? '▶ ' + active.name + ' (' + CLASSES[active.cls].name + ') to act'
    : '▶ Enemy: ' + active.name + ' (' + CLASSES[active.cls].name + ')') : '', 1260, 38, 15,
    active && active.side === 'player' ? '#8fd8ff' : '#ff9a8f', true, 'right');
  // right rail: turn order
  box(ctx, 840, 64, 432, 92);
  text(ctx, 'TURN ORDER — initiative, fastest first', 852, 86, 13, GOLD, true);
  queuePreview(state, 9).forEach((u, i) => {
    const x = 852 + i * 46, y = 94;
    ctx.fillStyle = u.id === state.activeId ? '#3a2f10' : '#10151f';
    ctx.beginPath(); ctx.roundRect(x, y, 42, 54, 7); ctx.fill();
    ctx.strokeStyle = u.id === state.activeId ? GOLD : u.side === 'player' ? '#57c7e3' : '#ff6b5e';
    ctx.lineWidth = u.id === state.activeId ? 3 : 1.5; ctx.stroke();
    if (u.cls !== 'brazier') drawUnitFigure(ctx, u, x + 21, y + 24, 0.52, t);
    text(ctx, u.name.slice(0, 6), x + 21, y + 50, 9.5, INK, true, 'center');
    if (i === 0) text(ctx, '▶', x + 21, y + 13, 11, GOLD, true, 'center');
  });
  drawSelected(ctx, state, ui, t);
  drawPreview(ctx, state, ui);
  for (const b of hudButtons(state, ui)) {
    const chosen = (b.id === 'attack' && ui.mode === 'attack') || (b.id === 'ability' && ui.mode === 'ability');
    box(ctx, b.x, b.y, b.w, b.h, chosen ? '#3a2f10' : b.enabled ? '#1d2739' : '#12161f');
    if (chosen) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.stroke(); }
    text(ctx, b.label, b.x + 12, b.y + 22, 15, b.enabled ? INK : '#5d6879', true);
    text(ctx, b.sub, b.x + 12, b.y + 40, 11, b.enabled ? MUT : '#454f5f');
  }
  // battle log
  box(ctx, 840, 590, 432, 122);
  text(ctx, 'BATTLE LOG', 852, 610, 12, GOLD, true);
  state.log.slice(-5).forEach((line, i) => wrap(ctx, line, 852, 630 + i * 16, 408, 12, i === state.log.slice(-5).length - 1 ? INK : MUT, 15, 1));
  // bottom strip under the board: objective + controls
  box(ctx, 8, 652, 820, 60);
  text(ctx, 'OBJECTIVE: ', 20, 676, 13, GOLD, true);
  wrap(ctx, state.mission.goal, 112, 676, 700, 13, INK, 16, 2);
  text(ctx, 'Click blue tile = move · red enemy = attack · 1 Attack · 2 Ability · E Wait · Arrows+Enter cursor · Tab inspect · H help · M mute',
    20, 704, 11.5, MUT);
  if (ui.banner) {
    ctx.globalAlpha = Math.min(1, ui.banner.life);
    box(ctx, 240, 300, 560, 84, 'rgba(16,20,30,0.94)');
    text(ctx, ui.banner.title, 520, 338, 30, GOLD, true, 'center');
    text(ctx, ui.banner.sub, 520, 366, 15, INK, false, 'center');
    ctx.globalAlpha = 1;
  }
}
function drawSelected(ctx, state, ui, t) {
  box(ctx, 840, 164, 432, 166);
  const u = ui.inspect || state.units.find(x => x.id === state.activeId);
  if (!u) { text(ctx, 'No unit selected', 852, 190, 14, MUT); return; }
  const c = CLASSES[u.cls] || { name:'Brazier', color:'#ff7a3c', blurb:'Corrupted brazier. Destroy it.', weapon:'—' };
  text(ctx, (u.side === 'player' ? '◆ ' : '▲ ') + u.name + ' — ' + c.name + (u.level ? '  Lv ' + u.level : ''),
    852, 188, 17, u.side === 'player' ? '#8fd8ff' : '#ff9a8f', true);
  if (u.cls !== 'brazier') drawUnitFigure(ctx, u, 892, 238, 1.05, t);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = '#0b0e14'; ctx.fillRect(930, 202, 320, 16);
  ctx.fillStyle = frac > 0.5 ? '#69d84f' : frac > 0.25 ? '#f2b544' : '#e5534b';
  ctx.fillRect(931, 203, 318 * frac, 14);
  text(ctx, 'HP ' + Math.max(0, u.hp) + ' / ' + u.maxHp, 1090, 215, 12, '#10141c', true, 'center');
  const stats = [['Move', u.move], ['Atk', u.atk], ['Def', u.def], ['Speed', u.spd],
    ['Range', u.rng[0] + '-' + u.rng[1]], ['Hit', u.hit + '%'], ['Crit', u.crit + '%'], ['XP', u.xp || 0]];
  stats.forEach(([k, v], i) => {
    const x = 930 + (i % 4) * 82, y = 240 + Math.floor(i / 4) * 30;
    text(ctx, k, x, y, 11, MUT, true); text(ctx, String(v), x, y + 16, 15, INK, true);
  });
  const ab = ABILITIES[u.ability];
  text(ctx, '⚔ ' + c.weapon + (ab ? '   ✦ ' + ab.name + (u.cd > 0 ? ' (cd ' + u.cd + ')' : ' READY') : ''), 852, 306, 13, GOLD, true);
  const st = Object.keys(u.status).map(k => STATUS[k].name + ' ' + u.status[k]).join(' · ');
  wrap(ctx, st ? 'Status: ' + st : c.blurb, 852, 324, 408, 12, st ? '#ffd9a0' : MUT, 15, 1);
  void state;
}
function drawPreview(ctx, state, ui) {
  box(ctx, 840, 338, 432, 124);
  if (ui.preview) {
    const { attacker, defender, p } = ui.preview;
    text(ctx, 'COMBAT PREVIEW', 852, 360, 13, GOLD, true);
    text(ctx, attacker.name + ' → ' + defender.name, 852, 382, 16, INK, true);
    text(ctx, p.hit + '% hit · ' + p.dmg + ' dmg · crit ' + p.crit + '% (' + p.critDmg + ')', 852, 404, 15,
      p.hit >= 80 ? '#8fe388' : p.hit >= 55 ? '#ffd9a0' : '#ff9a8f', true);
    text(ctx, p.reasons.length ? p.reasons.join(' · ') : 'clean shot — no cover, no flank', 852, 424, 12, MUT);
    text(ctx, p.counter ? 'Counterattack: ' + p.counter.hit + '% for ' + p.counter.dmg + ' dmg'
      : defender.hp <= p.dmg ? '☠ This blow kills.' : 'No counterattack (out of their range).',
      852, 444, 12.5, p.counter ? '#ffb199' : '#8fe388');
  } else if (ui.hoverTile) {
    const ter = tileAt(state.map, ui.hoverTile.x, ui.hoverTile.y);
    text(ctx, 'TERRAIN — ' + ter.name, 852, 360, 13, GOLD, true);
    wrap(ctx, ter.note || 'Open ground. No cover, no bonus — flanking and forests decide fights here.',
      852, 384, 408, 13, INK, 17, 2);
    const foes = state.units.filter(u => u.hp > 0 && u.side === 'enemy').length;
    const heroes = state.units.filter(u => u.hp > 0 && u.side === 'player').length;
    text(ctx, 'Heroes standing: ' + heroes + ' · Enemies left: ' + foes + ' · Par: ' + state.mission.par + ' rounds',
      852, 444, 12.5, MUT);
  } else {
    text(ctx, 'HOW A TURN WORKS', 852, 360, 13, GOLD, true);
    wrap(ctx, 'Blue tiles = move (forest/hill cost 2, beside a foe +1). Red outline = weapon range. ' +
      'Hover an enemy for the exact hit / damage / counterattack before you commit.',
      852, 384, 408, 13, INK, 17, 3);
  }
}
export function drawCampaign(ctx, progress, t, hoverMission) {
  ctx.fillStyle = '#0d1119'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, '#2a1608'); grad.addColorStop(1, '#0d1119');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, 300);
  text(ctx, '🔥 ' + CAMPAIGN.title, 640, 74, 52, GOLD, true, 'center');
  text(ctx, CAMPAIGN.tagline, 640, 106, 17, INK, true, 'center');
  text(ctx, 'Turn-based tactics: initiative order, cover & elevation, flanking, abilities that combine — 8 hand-built missions.',
    640, 132, 14, MUT, false, 'center');
  PLAYER_ROSTER.forEach(([cls, name], i) => {
    const x = 190 + i * 128;
    drawUnitFigure(ctx, { cls, side:'player', id:i + 1 }, x, 196, 1.15, t);
    text(ctx, name, x, 238, 13, INK, true, 'center');
    text(ctx, CLASSES[cls].name, x, 254, 11, MUT, false, 'center');
  });
  MISSIONS.forEach((m, i) => {
    const x = 70 + (i % 4) * 292, y = 282 + Math.floor(i / 4) * 168, w = 272, h = 152;
    const unlocked = i === 0 || progress.stars[i - 1] > 0;
    box(ctx, x, y, w, h, hoverMission === i && unlocked ? '#22304a' : '#151c29');
    text(ctx, 'MISSION ' + m.id, x + 14, y + 26, 12, GOLD, true);
    text(ctx, unlocked ? m.name : '🔒 ' + m.name, x + 14, y + 50, 17, unlocked ? INK : MUT, true);
    wrap(ctx, m.goal, x + 14, y + 72, w - 28, 12, MUT, 15, 3);
    const stars = progress.stars[i] || 0;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars) + '   squad ' + m.squad.length + ' · par ' + m.par,
      x + 14, y + h - 14, 13, GOLD, true);
  });
  text(ctx, 'Click a mission to deploy · heroes level up between missions · H = help · M = mute', 640, 706, 13, MUT, false, 'center');
}
export function missionCardAt(px, py) {
  for (let i = 0; i < MISSIONS.length; i++) {
    const x = 70 + (i % 4) * 292, y = 282 + Math.floor(i / 4) * 168;
    if (px >= x && px <= x + 272 && py >= y && py <= y + 152) return i;
  }
  return -1;
}
export function drawEndScreen(ctx, state, ui, t) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  box(ctx, 340, 150, 600, 400, '#141b28');
  const won = state.phase === 'won';
  text(ctx, won ? '🏆 VICTORY' : '💀 DEFEAT', 640, 216, 44, won ? GOLD : '#ff9a8f', true, 'center');
  text(ctx, state.mission.name + ' — ' + state.endReason, 640, 248, 15, INK, false, 'center');
  if (won) text(ctx, '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars) +
    '   finished round ' + state.round + ' (par ' + state.mission.par + ')', 640, 282, 19, GOLD, true, 'center');
  const heroes = state.units.filter(u => u.side === 'player');
  heroes.forEach((u, i) => {
    const x = 430 + (i % 4) * 140, y = 322 + Math.floor(i / 4) * 84;
    if (u.cls !== 'brazier') drawUnitFigure(ctx, u, x, y, 0.95, t);
    text(ctx, u.name + ' Lv ' + (u.level || 1), x, y + 40, 12, u.hp > 0 ? INK : MUT, true, 'center');
    text(ctx, u.hp > 0 ? 'HP ' + u.hp + '/' + u.maxHp + ' · XP ' + (u.xp || 0) : 'fallen', x, y + 56, 11, MUT, false, 'center');
  });
  const label = won ? (state.mission.id < 8 ? '▶ Next mission (Enter)' : '▶ Campaign complete — back to map (Enter)')
    : '↻ Retry mission (Enter)';
  box(ctx, 470, 478, 340, 52, '#3a2f10');
  text(ctx, label, 640, 511, 17, GOLD, true, 'center');
  text(ctx, 'Esc = campaign map', 640, 536, 12, MUT, false, 'center');
  void ui;
}
export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,10,16,0.82)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  box(ctx, 290, 90, 700, 540, '#141b28');
  text(ctx, 'HOW TO COMMAND', 640, 140, 30, GOLD, true, 'center');
  const lines = [
    'TURN ORDER — every unit acts once per round, fastest first (queue, top right).',
    'MOVE — blue tiles. Forest & hill cost 2; stepping beside a foe costs +1 (zone of control).',
    'ATTACK — red outline is weapon range. Hover a foe: exact hit %, damage, crit, counterattack.',
    'COVER — forest -25% to be hit, crate -30%, gate/shrine -15%. Grenades destroy crates.',
    'ELEVATION — attacking from a hill: +10% hit, +2 damage, +1 range. Uphill shots suffer.',
    'FLANKING — ally on the far side of your target: +15% hit, +2 damage, +10% crit.',
    'ABILITIES — one per class, on cooldown: Shieldwall, Volley, Fireball, Frost Nova, Mend…',
    'STATUS — Burning/Poison tick, Slow delays initiative, Shield/Melt/Weaken shift stats.',
    'OBJECTIVES — rout, seize the gate, defend the shrine, break braziers, survive, slay the Golem.',
    'KEYS — 1 attack · 2 ability · E wait · arrows + Enter cursor · Tab inspect · M mute · H close.',
  ];
  lines.forEach((l, i) => wrap(ctx, '• ' + l, 330, 182 + i * 42, 620, 14, INK, 18, 2));
}
