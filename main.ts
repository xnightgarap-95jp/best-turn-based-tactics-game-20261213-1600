// Emberfall Command — entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory and writes
// dossier.json with the vendored make.fun library, exactly as the kit requires.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Identity of this entry, printed after the dossier is written (never inside it).
const ENTRY = {
  title: 'Emberfall Command — 8 Missions · 14 Classes · Cover, Elevation & Flanking',
  slug: 'best-turn-based-tactics-game-20261213-1600',
  missions: 8,
  classes: 14,
  abilities: 14,
  statuses: 7,
  objectives: ['rout', 'seize', 'defend', 'destroy', 'survive', 'boss'],
  systems: ['initiative turn order', 'terrain cover', 'elevation', 'flanking',
    'zone of control', 'damage preview with counterattack', 'status effects',
    'scoring enemy AI', 'campaign XP and levels', 'synthesized sound'],
};

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots')))
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: ' + err.message);
  process.exitCode = 1;
}

function countFiles(dir: string): { files: number; bytes: number } {
  let files = 0, bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) { const sub = countFiles(path); files += sub.files; bytes += sub.bytes; }
    else { files++; bytes += st.size; }
  }
  return { files, bytes };
}
const gameStats = countFiles(join(here, 'game'));
const shotCount = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter(n => !n.startsWith('.')).length : 0;
console.log(ENTRY.title);
console.log('slug ' + ENTRY.slug + ' · ' + ENTRY.missions + ' missions · ' + ENTRY.classes +
  ' classes · ' + ENTRY.abilities + ' abilities · ' + ENTRY.statuses + ' statuses');
console.log('objectives: ' + ENTRY.objectives.join(', '));
console.log('systems: ' + ENTRY.systems.join('; '));
console.log('game/: ' + gameStats.files + ' files, ' + gameStats.bytes + ' bytes · screenshots: ' + shotCount);
