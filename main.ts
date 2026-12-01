// Emberfen: Lanterns of the Mire — make.fun entry hand-in script (Node 22+, stdlib only).
// Copies static game/ files and screenshots/ to the output directory and writes dossier.json
// using the unmodified vendored make.fun dossier builder.
//
// Local test from any directory:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ENTRY_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function exportEntryArtifacts(entryRoot: string, outputDir: string): void {
  mkdirSync(outputDir, { recursive: true });
  const gameSrc = join(entryRoot, 'game');
  const shotsSrc = join(entryRoot, 'screenshots');

  cpSync(gameSrc, join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, join(outputDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossierPayload = buildDossier(outputDir, SCORER_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierPayload);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`emberfen main.ts dossier build refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

exportEntryArtifacts(ENTRY_ROOT, OUTPUT_DIR);
