// Board renderer: terrain, overlays (move / attack / ability / path), and one distinct
// silhouette per class — shield, pike, bow, staff, hood, mace, twin daggers, wrench,
// cleaver, sting tail, acid sac, slag bulk, hex horns, furnace golem. Range overlays are
// translucent borders so they never hide the board beneath.
import { TERRAIN } from './terrain.js';
import { CLASSES, STATUS } from './data-classes.js';
export const VIEW = { w:1280, h:720, ox:14, oy:64, cell:58, cols:14, rows:10 };
export const tilePx = (x, y) => ({ px: VIEW.ox + x * VIEW.cell, py: VIEW.oy + y * VIEW.cell });
const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };

function drawTerrain(ctx, state, t) {
  const C = VIEW.cell;
  for (let y = 0; y < VIEW.rows; y++) for (let x = 0; x < VIEW.cols; x++) {
    const ch = state.map[y][x], ter = TERRAIN[ch] || TERRAIN['.'];
    const { px, py } = tilePx(x, y);
    ctx.fillStyle = ter.fill; ctx.fillRect(px, py, C, C);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    if ((x + y) % 2 === 0) ctx.fillRect(px, py, C, C);
    for (let i = 0; i < 5; i++) { // grass / grit speckle, fixed per tile
      ctx.fillStyle = 'rgba(0,0,0,' + (0.08 + hash(x, y, i) * 0.1) + ')';
      ctx.fillRect(px + 4 + hash(x, y, i + 9) * (C - 10), py + 4 + hash(x, y, i + 20) * (C - 10), 3, 2);
    }
    if (ch === 'F') drawTree(ctx, px, py, x, y);
    else if (ch === 'H') drawHill(ctx, px, py);
    else if (ch === 'C') drawCrate(ctx, px, py);
    else if (ch === 'R') drawRock(ctx, px, py, x, y);
    else if (ch === '~') drawRiver(ctx, px, py, x, y, t);
    else if (ch === '=') drawBridge(ctx, px, py);
    else if (ch === 'L') drawLava(ctx, px, py, x, y, t);
    else if (ch === 'G' || ch === '*') drawObjective(ctx, px, py, ch, t);
    ctx.strokeStyle = 'rgba(10,14,10,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, C - 1, C - 1);
  }
}
function drawTree(ctx, px, py, x, y) {
  const C = VIEW.cell;
  for (const [ox, oy, s] of [[16,20,15],[38,16,12],[28,36,14]]) {
    ctx.fillStyle = '#4a3620'; ctx.fillRect(px + ox - 2, py + oy + s - 4, 4, 9);
    ctx.fillStyle = hash(x, y, ox) > 0.5 ? '#1f4d26' : '#27632f';
    ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.75, py + oy + s);
    ctx.lineTo(px + ox + s * 0.75, py + oy + s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(180,255,170,0.18)';
    ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.4, py + oy + s * 0.4);
    ctx.lineTo(px + ox + s * 0.1, py + oy + s * 0.4); ctx.closePath(); ctx.fill();
  }
  void C;
}
function drawHill(ctx, px, py) {
  ctx.fillStyle = '#8f7c4e';
  ctx.beginPath(); ctx.moveTo(px + 4, py + 50); ctx.lineTo(px + 29, py + 12); ctx.lineTo(px + 54, py + 50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8925e';
  ctx.beginPath(); ctx.moveTo(px + 29, py + 12); ctx.lineTo(px + 54, py + 50); ctx.lineTo(px + 29, py + 50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8ddba'; ctx.fillRect(px + 24, py + 12, 10, 5);
  ctx.fillStyle = '#3d2f16'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('▲ HILL', px + 29, py + 56);
}
function drawCrate(ctx, px, py) {
  ctx.fillStyle = '#a67c44'; ctx.fillRect(px + 8, py + 10, 42, 40);
  ctx.strokeStyle = '#644a26'; ctx.lineWidth = 3; ctx.strokeRect(px + 8, py + 10, 42, 40);
  ctx.beginPath(); ctx.moveTo(px + 8, py + 10); ctx.lineTo(px + 50, py + 50);
  ctx.moveTo(px + 50, py + 10); ctx.lineTo(px + 8, py + 50); ctx.stroke();
  ctx.fillStyle = '#fff2cf'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('COVER', px + 29, py + 8);
}
function drawRock(ctx, px, py, x, y) {
  ctx.fillStyle = '#6b7078';
  ctx.beginPath(); ctx.moveTo(px + 6, py + 52); ctx.lineTo(px + 14, py + 18 + hash(x,y,3) * 8);
  ctx.lineTo(px + 32, py + 8); ctx.lineTo(px + 50, py + 22); ctx.lineTo(px + 54, py + 52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#878d96';
  ctx.beginPath(); ctx.moveTo(px + 32, py + 8); ctx.lineTo(px + 50, py + 22); ctx.lineTo(px + 38, py + 52); ctx.lineTo(px + 24, py + 52); ctx.closePath(); ctx.fill();
}
function drawRiver(ctx, px, py, x, y, t) {
  ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = py + 14 + i * 16, off = Math.sin(t / 700 + x + i) * 4;
    ctx.beginPath(); ctx.moveTo(px + 6 + off, yy); ctx.quadraticCurveTo(px + 29, yy - 5, px + 52 - off, yy); ctx.stroke();
  }
  void y;
}
function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#6e4f2a'; ctx.fillRect(px, py + 8, VIEW.cell, 42);
  ctx.fillStyle = '#9a7b4f';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 11, py + 10, 8, 38);
  ctx.fillStyle = '#543c1e'; ctx.fillRect(px, py + 6, VIEW.cell, 4); ctx.fillRect(px, py + 48, VIEW.cell, 4);
}
function drawLava(ctx, px, py, x, y, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t / 500 + x * 1.7 + y);
  ctx.fillStyle = 'rgba(255,' + Math.floor(120 + pulse * 70) + ',30,0.75)';
  ctx.beginPath(); ctx.ellipse(px + 29, py + 30, 20 + pulse * 5, 13 + pulse * 3, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('LAVA 6', px + 29, py + 55);
}
function drawObjective(ctx, px, py, ch, t) {
  const pulse = 0.6 + 0.4 * Math.sin(t / 400);
  ctx.strokeStyle = 'rgba(255,226,122,' + pulse + ')'; ctx.lineWidth = 3;
  ctx.strokeRect(px + 4, py + 4, VIEW.cell - 8, VIEW.cell - 8);
  ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(ch === 'G' ? '⚑' : '✦', px + 29, py + 30);
  ctx.font = 'bold 10px system-ui'; ctx.fillText(ch === 'G' ? 'GATE' : 'SHRINE', px + 29, py + 52);
}
function drawOverlays(ctx, state, ui, t) {
  const C = VIEW.cell;
  const paint = (tiles, fill, stroke) => {
    for (const tile of tiles || []) {
      const { px, py } = tilePx(tile.x, tile.y);
      ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, C - 4, C - 4);
      ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, C - 4, C - 4);
    }
  };
  paint(ui.moveTiles, 'rgba(80,170,255,0.34)', 'rgba(150,215,255,0.95)');
  paint(ui.attackTiles, 'rgba(255,70,60,0.16)', 'rgba(255,110,95,0.95)');
  paint(ui.abilityTiles, 'rgba(190,110,255,0.22)', 'rgba(215,160,255,0.95)');
  if (ui.path && ui.path.length > 1) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.setLineDash([7, 5]); ctx.beginPath();
    ui.path.forEach((p, i) => { const { px, py } = tilePx(p.x, p.y);
      if (i === 0) ctx.moveTo(px + 29, py + 29); else ctx.lineTo(px + 29, py + 29); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (ui.cursor) {
    const { px, py } = tilePx(ui.cursor.x, ui.cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    const l = 13, o = 3;
    for (const [cx, cy, dx, dy] of [[px+o,py+o,1,1],[px+C-o,py+o,-1,1],[px+o,py+C-o,1,-1],[px+C-o,py+C-o,-1,-1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * l, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * l); ctx.stroke();
    }
  }
  const active = state.units.find(u => u.id === state.activeId);
  if (active && active.hp > 0) {
    const { px, py } = tilePx(active.x, active.y);
    ctx.strokeStyle = active.side === 'player' ? '#ffe27a' : '#ff6b5e'; ctx.lineWidth = 3 + Math.sin(t / 220);
    ctx.beginPath(); ctx.ellipse(px + 29, py + 50, 22, 7, 0, 0, 7); ctx.stroke();
  }
}
// One silhouette per class: body shape, headgear and weapon all differ.
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1, t = 0) {
  const c = CLASSES[unit.cls], s = scale, bob = Math.sin(t / 480 + unit.id * 1.7) * 1.2 * s;
  ctx.save(); ctx.translate(cx, cy + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 19 * s, 16 * s, 5 * s, 0, 0, 7); ctx.fill();
  const bulk = unit.cls === 'brute' || unit.cls === 'golem' ? 1.35 : unit.cls === 'rogue' || unit.cls === 'stinger' ? 0.82 : 1;
  // cloak / body
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.moveTo(-13 * s * bulk, 18 * s); ctx.lineTo(-9 * s * bulk, -8 * s);
  ctx.lineTo(9 * s * bulk, -8 * s); ctx.lineTo(13 * s * bulk, 18 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.moveTo(-9 * s * bulk, 17 * s); ctx.lineTo(-6 * s * bulk, -7 * s);
  ctx.lineTo(6 * s * bulk, -7 * s); ctx.lineTo(9 * s * bulk, 17 * s); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = unit.side === 'enemy' ? '#c9b8a6' : '#f0c8a0';
  ctx.beginPath(); ctx.arc(0, -14 * s, 7.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = c.dark; // headgear band
  ctx.fillRect(-7.5 * s, -19 * s, 15 * s, 4.5 * s);
  ctx.fillStyle = '#20242c'; // eyes
  ctx.fillRect(-3.6 * s, -14.5 * s, 2.2 * s, 2.2 * s); ctx.fillRect(1.6 * s, -14.5 * s, 2.2 * s, 2.2 * s);
  drawWeapon(ctx, unit.cls, c, s, t);
  ctx.restore();
}
function drawWeapon(ctx, cls, c, s, t) {
  ctx.lineWidth = 3 * s; ctx.strokeStyle = '#dfe6ee'; ctx.fillStyle = c.color;
  const line = (x1,y1,x2,y2,col,w) => { ctx.strokeStyle = col; ctx.lineWidth = (w||3)*s;
    ctx.beginPath(); ctx.moveTo(x1*s,y1*s); ctx.lineTo(x2*s,y2*s); ctx.stroke(); };
  if (cls === 'warden') { // tower shield + sword
    ctx.fillStyle = '#f2b544'; ctx.fillRect(-19*s,-10*s,11*s,26*s);
    ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 2*s; ctx.strokeRect(-19*s,-10*s,11*s,26*s);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(-13.5*s,2*s,3*s,0,7); ctx.fill();
    line(10,-2,20,-18,'#eef3f8',3.5); line(7,-5,13,1,'#8a5a12',3);
  } else if (cls === 'lancer') { line(9,14,20,-26,'#c9a35f',3); line(20,-26,24,-34,'#eef3f8',3.5);
    ctx.fillStyle = '#57c7e3'; ctx.beginPath(); ctx.moveTo(18*s,-22*s); ctx.lineTo(9*s,-15*s); ctx.lineTo(18*s,-11*s); ctx.fill();
  } else if (cls === 'archer') { ctx.strokeStyle = '#7a4f22'; ctx.lineWidth = 3*s;
    ctx.beginPath(); ctx.arc(13*s,-4*s,15*s,-1.25,1.25); ctx.stroke();
    line(18,-17,18,9,'#f5f0dc',1.4); line(2,-4,24,-4,'#d8c9a0',2);
  } else if (cls === 'pyromancer' || cls === 'frost' || cls === 'hexer') {
    line(11,16,15,-20,'#5d4020',3.5);
    const glow = 0.7 + 0.3 * Math.sin(t / 240);
    ctx.fillStyle = c.color; ctx.globalAlpha = glow;
    ctx.beginPath(); ctx.arc(15*s,-24*s,6.5*s,0,7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(15*s,-24*s,2.6*s,0,7); ctx.fill();
    if (cls === 'hexer') { line(-6,-19,-13,-29,c.dark,3.5); line(6,-19,13,-29,c.dark,3.5); }
  } else if (cls === 'cleric') { line(10,8,16,-12,'#c9a35f',3.5);
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(17*s,-15*s,6*s,0,7); ctx.fill();
    ctx.strokeStyle = '#fff8d6'; ctx.lineWidth = 2*s;
    ctx.beginPath(); ctx.arc(0,-14*s,11*s,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
  } else if (cls === 'rogue') { line(-10,4,-20,-8,'#eef3f8',3); line(10,4,20,-8,'#eef3f8',3);
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.moveTo(-8*s,-18*s); ctx.lineTo(0,-27*s); ctx.lineTo(8*s,-18*s); ctx.fill();
  } else if (cls === 'engineer') { ctx.fillStyle = '#8a6a3b'; ctx.fillRect(7*s,-6*s,16*s,7*s);
    line(23,-2,29,-2,'#dfe6ee',2.5); ctx.fillStyle = '#e3c878'; ctx.fillRect(-8*s,-24*s,16*s,6*s);
  } else if (cls === 'husk') { line(10,2,22,-14,'#9aa3ad',5); ctx.fillStyle = '#4b5158'; ctx.fillRect(-8*s,-24*s,16*s,6*s);
  } else if (cls === 'stinger') { ctx.strokeStyle = c.dark; ctx.lineWidth = 4*s;
    ctx.beginPath(); ctx.moveTo(-10*s,12*s); ctx.quadraticCurveTo(-24*s,2*s,-18*s,-16*s); ctx.stroke();
    ctx.fillStyle = '#d8e04a'; ctx.beginPath(); ctx.moveTo(-18*s,-22*s); ctx.lineTo(-13*s,-12*s); ctx.lineTo(-23*s,-12*s); ctx.fill();
  } else if (cls === 'spitter') { ctx.fillStyle = '#a8e6a1';
    ctx.beginPath(); ctx.ellipse(0,-2*s,10*s,12*s,0,0,7); ctx.fill();
    ctx.fillStyle = '#2f6b3c'; ctx.beginPath(); ctx.arc(4*s,-6*s,3*s,0,7); ctx.arc(-4*s,2*s,2.4*s,0,7); ctx.fill();
  } else if (cls === 'brute') { line(13,4,24,-20,'#5d4020',5);
    ctx.fillStyle = '#3e4249'; ctx.fillRect(16*s,-30*s,16*s,13*s);
    ctx.fillStyle = '#ff7a3c'; ctx.fillRect(20*s,-26*s,8*s,3*s);
  } else if (cls === 'golem') { ctx.fillStyle = '#5b3a2c'; ctx.fillRect(-20*s,-12*s,12*s,28*s); ctx.fillRect(9*s,-12*s,12*s,28*s);
    const glow = 0.65 + 0.35 * Math.sin(t / 300);
    ctx.fillStyle = 'rgba(255,122,60,' + glow + ')';
    ctx.beginPath(); ctx.arc(0,2*s,7*s,0,7); ctx.fill();
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(0,2*s,3*s,0,7); ctx.fill();
  }
}
function drawUnits(ctx, state, ui, t) {
  const sorted = state.units.filter(u => u.hp > 0).slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const { px, py } = tilePx(unit.x, unit.y);
    const dx = ui.anim && ui.anim.unitId === unit.id ? ui.anim.x : px + 29;
    const dy = ui.anim && ui.anim.unitId === unit.id ? ui.anim.y : py + 30;
    if (unit.cls === 'brazier') { drawBrazier(ctx, unit, dx, dy, t); continue; }
    drawUnitFigure(ctx, unit, dx, dy, unit.cls === 'golem' ? 1.18 : 1, t);
    // side ring + hp bar + status pips + class tag
    ctx.strokeStyle = unit.side === 'player' ? '#57c7e3' : '#ff6b5e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(dx, dy + 19, 17, 5.5, 0, 0, 7); ctx.stroke();
    const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(8,10,12,0.82)'; ctx.fillRect(dx - w/2 - 1, py + 2, w + 2, 8);
    ctx.fillStyle = frac > 0.5 ? '#69d84f' : frac > 0.25 ? '#f2b544' : '#e5534b';
    ctx.fillRect(dx - w/2, py + 3, w * frac, 6);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(unit.hp + '/' + unit.maxHp, dx, py + 10);
    const statuses = Object.keys(unit.status);
    statuses.forEach((st, i) => {
      ctx.fillStyle = STATUS[st].color;
      ctx.beginPath(); ctx.arc(px + 9 + i * 13, py + 49, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#14181f'; ctx.font = 'bold 9px system-ui';
      ctx.fillText(STATUS[st].icon, px + 9 + i * 13, py + 52.5);
    });
    if (unit.cd > 0) { ctx.fillStyle = 'rgba(20,16,32,0.85)'; ctx.beginPath(); ctx.arc(px + 49, py + 18, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#d8b4ff'; ctx.font = 'bold 10px system-ui'; ctx.fillText(unit.cd, px + 49, py + 21.5); }
  }
}
function drawBrazier(ctx, unit, cx, cy, t) {
  ctx.fillStyle = '#3e4249'; ctx.fillRect(cx - 14, cy + 2, 28, 16);
  ctx.fillStyle = '#5b6068'; ctx.fillRect(cx - 17, cy - 4, 34, 8);
  const f = 0.7 + 0.3 * Math.sin(t / 180 + unit.id);
  ctx.fillStyle = 'rgba(255,122,60,' + f + ')';
  ctx.beginPath(); ctx.moveTo(cx - 11, cy - 4); ctx.quadraticCurveTo(cx, cy - 34 * f, cx + 11, cy - 4); ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath(); ctx.moveTo(cx - 5, cy - 4); ctx.quadraticCurveTo(cx, cy - 20 * f, cx + 5, cy - 4); ctx.fill();
  const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(8,10,12,0.82)'; ctx.fillRect(cx - w/2 - 1, cy - 44, w + 2, 8);
  ctx.fillStyle = '#ff7a3c'; ctx.fillRect(cx - w/2, cy - 43, w * frac, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('BRAZIER ' + unit.hp, cx, cy - 37);
}
export function drawBoard(ctx, state, ui, t) {
  ctx.save();
  if (ui.shake > 0) ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  ctx.fillStyle = '#10160f'; ctx.fillRect(VIEW.ox - 6, VIEW.oy - 6, VIEW.cols * VIEW.cell + 12, VIEW.rows * VIEW.cell + 12);
  drawTerrain(ctx, state, t);
  drawOverlays(ctx, state, ui, t);
  drawUnits(ctx, state, ui, t);
  for (const p of ui.particles || []) {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of ui.floaters || []) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = '900 ' + f.size + 'px system-ui';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,10,14,0.9)';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
