// Turkey Trot's hand-in program (Node 22, standard library only).
//
// Revision 2 — Lucky Acorn bonus event (game/src/bonus.js): a golden acorn
// appears on the track and starts a 5 s ACORN RUSH with double points.
// The hand-in itself is unchanged: same files copied, same dossier build,
// same byte-identical runs. The revision lives in the game, not the build.
//
// The game is plain static files in game/ beside this file. This program
// copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library, which is the
// summary the judge reads: the screenshots, the first load's files and
// bytes, and the game's source. Leave vendor/makefun-game.ts exactly
// as the kit shipped it: the scorer rebuilds the dossier with its own
// copy and the two must match byte for byte.
//
// Run it locally as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Gate caps, named so the numbers in the buildDossier call below read as policy.
const DOSSIER_TEXT_MAX_BYTES = 163840; // dossier text cap: 160 KiB
const SCREENSHOT_MAX_BYTES = 262144; // per-screenshot cap: 256 KiB (max 4)
const GAME_MAX_FILES = 993; // game/ file count cap
const GAME_MAX_BYTES = 50331648; // game/ size cap: 48 MiB

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps mirror the gate's: at most 4 screenshots of 256 KiB, game/ within
// 993 files and 48 MiB, and the dossier text capped at 160 KiB.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: DOSSIER_TEXT_MAX_BYTES,
    screenshots: { max: 4, max_bytes: SCREENSHOT_MAX_BYTES },
    game_max_files: GAME_MAX_FILES,
    game_max_bytes: GAME_MAX_BYTES,
  }),
);
