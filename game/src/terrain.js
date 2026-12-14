// Terrain legend and rules. Position matters: forest and crates grant cover, hills extend
// range and damage, lava burns, water and rock block movement, rock also blocks sight.
export const TERRAIN = {
  '.': { name:'Plain',  cost:1, cover:0,  pass:true,  sight:true,  fill:'#3d5a3a', edge:'#2c4429' },
  'F': { name:'Forest', cost:2, cover:25, pass:true,  sight:true,  fill:'#2e5230', edge:'#1e3a20', note:'Cover: attackers -25% hit. Move cost 2.' },
  'H': { name:'Hill',   cost:2, cover:10, pass:true,  sight:true,  fill:'#7a6a42', edge:'#5d502f', note:'High ground: +1 range, +2 damage, -10% to be hit.' },
  'C': { name:'Crate',  cost:9, cover:30, pass:false, sight:true,  fill:'#8a6a3b', edge:'#644a26', note:'Cover block: adjacent defenders -30% to be hit. Destructible.' },
  'R': { name:'Rock',   cost:9, cover:0,  pass:false, sight:false, fill:'#5b6068', edge:'#3e4249', note:'Blocks movement and line of sight.' },
  '~': { name:'River',  cost:9, cover:0,  pass:false, sight:true,  fill:'#2b5f7a', edge:'#1d4357', note:'Impassable. Cross at a bridge.' },
  '=': { name:'Bridge', cost:1, cover:0,  pass:true,  sight:true,  fill:'#9a7b4f', edge:'#715a38', note:'A bridge over river or lava.' },
  'L': { name:'Lava',   cost:2, cover:0,  pass:true,  sight:true,  fill:'#c1441e', edge:'#7c2a10', note:'Burns: 6 damage when a unit ends its activation here.' },
  'G': { name:'Gate',   cost:1, cover:15, pass:true,  sight:true,  fill:'#b8912f', edge:'#7c6119', note:'Objective tile. Cover -15% to be hit.' },
  '*': { name:'Shrine', cost:1, cover:15, pass:true,  sight:true,  fill:'#c9a83c', edge:'#8a7220', note:'Sacred tile. Heals a hero standing here by 4 each round.' },
};
export function tileAt(map, x, y) {
  if (x < 0 || y < 0 || y >= map.length || x >= map[0].length) return null;
  return TERRAIN[map[y][x]] || TERRAIN['.'];
}
export function tileChar(map, x, y) {
  if (x < 0 || y < 0 || y >= map.length || x >= map[0].length) return 'R';
  return map[y][x];
}
// Cover a defender gets from its own tile plus any adjacent crate between it and the attacker.
export function coverFor(map, defender, attacker) {
  const own = tileAt(map, defender.x, defender.y);
  let cover = own ? own.cover : 0;
  const dx = Math.sign(attacker.x - defender.x), dy = Math.sign(attacker.y - defender.y);
  if (tileChar(map, defender.x + dx, defender.y) === 'C') cover = Math.max(cover, 30);
  if (tileChar(map, defender.x, defender.y + dy) === 'C') cover = Math.max(cover, 30);
  return cover;
}
export function onHill(map, unit) { return tileChar(map, unit.x, unit.y) === 'H'; }
