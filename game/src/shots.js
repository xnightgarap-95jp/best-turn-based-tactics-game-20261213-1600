// Screenshot staging (?shot=cover|ability|boss|victory): real missions repositioned into
// mid-battle states through the game's own start/overlay/preview code, so each frame is
// what play really looks like — move + range overlays, combat preview, turn order, status.
import { previewAttack, areaTiles } from './combat.js';
function find(state, cls, nth = 0) {
  return state.units.filter(u => u.cls === cls)[nth];
}
function place(unit, x, y, hp = null, status = null) {
  if (!unit) return unit;
  unit.x = x; unit.y = y;
  if (hp !== null) unit.hp = hp;
  if (status) unit.status = status;
  return unit;
}
function setOrder(game, units) {
  const state = game.state;
  const rest = state.units.filter(u => u.hp > 0 && u.cls !== 'brazier' && !units.includes(u));
  state.queue = [...units, ...rest].map(u => u.id);
  state.activeId = units[0].id;
  game.ui.inspect = units[0];
  game.ui.cursor = { x:units[0].x, y:units[0].y };
}
export function stageShot(name, game) {
  const ui = game.ui;
  ui.banner = null; ui.busy = false; ui.acted = false; ui.movedFrom = null;
  if (name === 'ability') {
    game.startMission(4); // The Burning Orchard — lava, clustered foes
    const s = game.state; s.round = 4; ui.banner = null;
    const fenna = place(find(s, 'pyromancer'), 5, 4, 17);
    place(find(s, 'warden'), 3, 3, 26, { shield:2 });
    place(find(s, 'lancer'), 4, 6, 21);
    place(find(s, 'frost'), 2, 5, 19);
    place(find(s, 'cleric'), 2, 3, 23);
    place(find(s, 'rogue'), 5, 7, 15, { haste:1 });
    const brute = place(find(s, 'brute'), 8, 4, 24, { slow:1 });
    place(find(s, 'stinger'), 8, 3, 9, { burn:2 });
    place(find(s, 'husk'), 9, 5, 13);
    place(find(s, 'hexer'), 10, 6, 19);
    place(find(s, 'spitter'), 10, 2, 18);
    setOrder(game, [fenna, brute, find(s, 'rogue'), find(s, 'stinger'), find(s, 'warden'), find(s, 'hexer')]);
    ui.mode = 'ability';
    ui.abilityTiles = areaTiles(8, 4, 1, s.map);
    ui.moveTiles = []; ui.attackTiles = [];
    ui.cursor = { x:8, y:4 };
    ui.preview = { attacker:fenna, defender:brute, p:previewAttack(s, fenna, brute) };
    s.log = ['Noor Frost Novas the Stinger — SLOWED.', 'Vex backstabs from the flank: CRITICAL 17.',
      'Fenna lines up Fireball on the clustered Ashen…'];
    game.floater(find(s, 'stinger'), 'BURNING', '#ff7a3c', 15);
    game.burst(8, 4, '#ff7a3c', 20, 110);
    return;
  }
  if (name === 'boss') {
    game.startMission(6); // The Ash Golem Wakes
    const s = game.state; s.round = 6; ui.banner = null;
    const warden = place(find(s, 'warden'), 8, 5, 22, { shield:2 });
    const lancer = place(find(s, 'lancer'), 10, 5, 18);
    place(find(s, 'archer'), 5, 2, 16);
    place(find(s, 'pyromancer'), 5, 7, 14);
    place(find(s, 'cleric'), 6, 5, 20);
    place(find(s, 'engineer'), 4, 4, 25);
    const golem = place(find(s, 'golem'), 9, 5, 31, { burn:1, melt:2 });
    place(find(s, 'husk'), 10, 2, 8, { slow:1 });
    place(find(s, 'spitter'), 11, 7, 18);
    place(find(s, 'hexer'), 11, 2, 11);
    place(find(s, 'stinger'), 10, 8, 16, { poison:2 });
    setOrder(game, [warden, golem, lancer, find(s, 'hexer'), find(s, 'archer'), find(s, 'stinger')]);
    ui.mode = 'attack';
    game.refreshOverlays();
    ui.cursor = { x:9, y:5 };
    ui.preview = { attacker:warden, defender:golem, p:previewAttack(s, warden, golem) };
    s.log = ['Odde grenades the crate — cover destroyed.', 'Fenna Fireballs the Golem: BURNING.',
      'Seralune flanks the Golem with Tomas opposite!'];
    game.floater(golem, 'MELTED · BURNING', '#ffb199', 15);
    return;
  }
  if (name === 'victory') {
    game.startMission(7); // Emberfall, won
    const s = game.state; s.round = 9; ui.banner = null;
    const spots = [[6,4],[7,3],[5,2],[5,7],[4,5],[4,3],[8,5],[3,6]];
    s.units.filter(u => u.side === 'player').forEach((u, i) => {
      place(u, spots[i][0], spots[i][1], Math.max(9, u.maxHp - 6 - i));
      u.level = 3; u.xp = 70;
    });
    s.units.filter(u => u.side === 'enemy').forEach(u => { u.hp = 0; });
    s.phase = 'won'; s.stars = 3; s.endReason = 'the Ashen host is routed';
    s.log = ['🏆 Victory — the Ashen host is routed.'];
    ui.mode = 'move'; ui.moveTiles = []; ui.attackTiles = []; ui.abilityTiles = [];
    return;
  }
  // cover: the final battle, all eight heroes, archer on a hill lining up a flanked shot
  game.startMission(7);
  const s = game.state; s.round = 4; ui.banner = null;
  const archer = place(find(s, 'archer'), 3, 2, 21);
  place(find(s, 'warden'), 5, 4, 29, { shield:2 });
  place(find(s, 'lancer'), 5, 6, 24);
  place(find(s, 'pyromancer'), 4, 7, 18);
  place(find(s, 'frost'), 4, 3, 22);
  place(find(s, 'cleric'), 3, 5, 23);
  place(find(s, 'rogue'), 8, 5, 17, { haste:1 });
  place(find(s, 'engineer'), 3, 8, 25);
  const brute = place(find(s, 'brute', 0), 8, 3, 27, { slow:1 });
  place(find(s, 'golem'), 10, 4, 52);
  place(find(s, 'brute', 1), 9, 7, 34);
  place(find(s, 'hexer'), 11, 2, 19);
  place(find(s, 'spitter'), 11, 8, 18);
  place(find(s, 'stinger'), 9, 5, 12, { burn:2 });
  place(find(s, 'husk', 0), 10, 3, 15);
  place(find(s, 'husk', 1), 10, 6, 20);
  setOrder(game, [archer, find(s, 'rogue'), brute, find(s, 'warden'), find(s, 'hexer'),
    find(s, 'lancer'), find(s, 'golem'), find(s, 'frost')]);
  ui.mode = 'move';
  game.refreshOverlays();
  ui.cursor = { x:8, y:3 };
  ui.preview = { attacker:archer, defender:brute, p:previewAttack(s, archer, brute) };
  s.log = ['Noor Slows the Cinder Brute.', 'Fenna sets the Stinger Burning.',
    'Ilya on the hill: +1 range, +10% hit — shot lined up.'];
}
