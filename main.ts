// Gull Rock lighthouse point-and-click game: entrypoint.
//
// The game itself is plain static files under game/ (index.html plus its
// modules) with four screenshots under screenshots/. This program's only job
// is to hand those in: copy both folders into the grader's output directory
// and write the dossier.json the judge reads, built by the vendored
// make.fun library (vendor/makefun-game.ts).
//
// Run locally with:
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The folder this file lives in, and the output folder the grader reads.
const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the competition's gate: the text cap shapes the
// dossier bytes; the rest only refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    // Name the cap that refused, when buildDossier says which one it was.
    const cap = err.limit === null ? '' : ` (cap: ${err.limit})`;
    console.error(`main.ts: no dossier.json written${cap}: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
