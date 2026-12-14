// Emberfall Command — unit classes. Eight Emberwatch classes the player commands and six
// Ashen classes the enemy AI fields. Every class owns a silhouette, a weapon profile and one
// named ability with a cooldown, so a unit is readable from its shape alone.
// Fields: hp, move (tiles), atk, def, spd (initiative), rng [min,max], hit (base %), crit (%).
export const CLASSES = {
  warden:   { name:'Warden',    side:'player', hp:34, move:4, atk:11, def:5, spd:6,  rng:[1,1], hit:92, crit:8,  color:'#f2b544', dark:'#8a5a12', weapon:'Oathblade',   ability:'shieldwall', blurb:'Armoured anchor. Shieldwall guards every ally beside her.' },
  lancer:   { name:'Lancer',    side:'player', hp:27, move:5, atk:12, def:3, spd:9,  rng:[1,2], hit:90, crit:14, color:'#57c7e3', dark:'#1d5f78', weapon:'Gale Pike',   ability:'pierce',     blurb:'Strikes over the front rank. Pierce hits a line of two.' },
  archer:   { name:'Archer',    side:'player', hp:21, move:5, atk:11, def:1, spd:10, rng:[2,4], hit:88, crit:18, color:'#8fd14f', dark:'#3f6b1e', weapon:'Yew Longbow', ability:'volley',     blurb:'Deadly from a hill. Volley rains on a 3x3 patch.' },
  pyromancer:{name:'Pyromancer',side:'player', hp:20, move:4, atk:13, def:1, spd:7,  rng:[1,3], hit:86, crit:10, color:'#ff7a3c', dark:'#8f3410', weapon:'Ember Staff', ability:'fireball',   blurb:'Fireball splashes and leaves enemies Burning.' },
  frost:    { name:'Frost Adept',side:'player',hp:22, move:4, atk:10, def:2, spd:8,  rng:[1,3], hit:90, crit:8,  color:'#bfe9ff', dark:'#4a7fa5', weapon:'Rime Rod',    ability:'frostnova',  blurb:'Frost Nova Slows every enemy around her.' },
  cleric:   { name:'Cleric',    side:'player', hp:23, move:4, atk:8,  def:2, spd:7,  rng:[1,2], hit:90, crit:5,  color:'#fff3c4', dark:'#a8892e', weapon:'Dawn Mace',   ability:'mend',       blurb:'Mend restores an ally and cleanses Burn and Poison.' },
  rogue:    { name:'Rogue',     side:'player', hp:22, move:7, atk:11, def:2, spd:13, rng:[1,1], hit:94, crit:30, color:'#c792ea', dark:'#5e3482', weapon:'Twin Fangs',  ability:'backstab',   blurb:'Fastest on the field. Backstab crits from behind.' },
  engineer: { name:'Engineer',  side:'player', hp:25, move:5, atk:9,  def:3, spd:8,  rng:[1,3], hit:89, crit:10, color:'#e3c878', dark:'#7a6420', weapon:'Bolt Thrower',ability:'grenade',    blurb:'Grenade breaks cover. Repairs braziers and gates.' },
  husk:     { name:'Ash Husk',  side:'enemy',  hp:20, move:4, atk:9,  def:2, spd:6,  rng:[1,1], hit:86, crit:6,  color:'#9aa3ad', dark:'#4b5158', weapon:'Rust Cleaver',ability:'lunge',      blurb:'Ashen foot soldier. Lunges at wounded prey.' },
  stinger:  { name:'Stinger',   side:'enemy',  hp:16, move:7, atk:8,  def:1, spd:12, rng:[1,1], hit:92, crit:16, color:'#d8e04a', dark:'#6e7414', weapon:'Venom Sting', ability:'venom',      blurb:'Fast skirmisher. Its sting Poisons.' },
  spitter:  { name:'Spitter',   side:'enemy',  hp:18, move:4, atk:10, def:1, spd:8,  rng:[2,3], hit:85, crit:8,  color:'#7ed491', dark:'#2f6b3c', weapon:'Acid Spit',   ability:'acid',       blurb:'Spits acid that melts armour (Defence down).' },
  brute:    { name:'Cinder Brute',side:'enemy',hp:40, move:3, atk:14, def:5, spd:4,  rng:[1,1], hit:84, crit:10, color:'#e5534b', dark:'#7c211c', weapon:'Slag Maul',   ability:'slam',       blurb:'Slow wall of slag. Slam shakes adjacent tiles.' },
  hexer:    { name:'Hexer',     side:'enemy',  hp:19, move:4, atk:11, def:1, spd:9,  rng:[1,3], hit:87, crit:10, color:'#ff6ec7', dark:'#7c2560', weapon:'Hex Brand',   ability:'hex',        blurb:'Hex Slows and weakens its victim.' },
  golem:    { name:'Ash Golem', side:'enemy',  hp:68, move:3, atk:16, def:7, spd:5,  rng:[1,2], hit:86, crit:12, color:'#ffb199', dark:'#8a3b26', weapon:'Furnace Fist',ability:'eruption',   blurb:'Boss. Eruption burns a cross of tiles.' },
};
export const ABILITIES = {
  shieldwall:{ name:'Shieldwall', cd:3, kind:'self',  text:'Self + adjacent allies gain Shield (+4 Def) for 2 rounds.' },
  pierce:    { name:'Piercing Thrust', cd:2, kind:'line', text:'Hit the target and the enemy directly behind it.' },
  volley:    { name:'Arrow Volley', cd:3, kind:'area', radius:1, range:4, text:'Arrows fall on a 3x3 area at range up to 4.' },
  fireball:  { name:'Fireball', cd:3, kind:'area', radius:1, range:3, text:'Blast a 3x3 area; survivors Burn for 2 rounds.' },
  frostnova: { name:'Frost Nova', cd:3, kind:'nova', text:'Damage + Slow every enemy within 1 tile.' },
  mend:      { name:'Mend', cd:2, kind:'ally', range:3, text:'Heal an ally 14 HP and cleanse Burn / Poison.' },
  backstab:  { name:'Backstab', cd:2, kind:'strike', text:'Guaranteed critical if you stand behind the target.' },
  grenade:   { name:'Sapper Grenade', cd:3, kind:'area', radius:1, range:3, text:'Blast a 3x3 area and destroy crates inside it.' },
  lunge:     { name:'Lunge', cd:2, kind:'strike', text:'Bonus damage against a wounded target.' },
  venom:     { name:'Venom Sting', cd:2, kind:'strike', text:'Strike and Poison the target.' },
  acid:      { name:'Acid Spit', cd:2, kind:'strike', text:'Strike and melt 3 Defence for 2 rounds.' },
  slam:      { name:'Slag Slam', cd:3, kind:'nova', text:'Damage every adjacent enemy.' },
  hex:       { name:'Withering Hex', cd:3, kind:'strike', text:'Strike, Slow and weaken the target.' },
  eruption:  { name:'Eruption', cd:3, kind:'area', radius:1, range:3, text:'The furnace heart erupts over a 3x3 area.' },
};
export const STATUS = {
  burn:  { name:'Burning', icon:'B', color:'#ff7a3c', text:'Takes 4 damage at the start of its activation.' },
  poison:{ name:'Poisoned',icon:'P', color:'#8fd14f', text:'Takes 3 damage at the start of its activation.' },
  slow:  { name:'Slowed',  icon:'S', color:'#bfe9ff', text:'Move -2 and acts later in the turn order.' },
  shield:{ name:'Shielded',icon:'+', color:'#f2b544', text:'+4 Defence.' },
  melt:  { name:'Melted',  icon:'M', color:'#7ed491', text:'-3 Defence.' },
  weaken:{ name:'Weakened',icon:'W', color:'#ff6ec7', text:'-3 Attack.' },
  haste: { name:'Hastened',icon:'H', color:'#ffe27a', text:'Move +2 and acts sooner.' },
};
export const PLAYER_ROSTER = [
  ['warden','Seralune'],['lancer','Tomas'],['archer','Ilya'],['pyromancer','Fenna'],
  ['frost','Noor'],['cleric','Bram'],['rogue','Vex'],['engineer','Odde'],
];
