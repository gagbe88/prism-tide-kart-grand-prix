// Prism Tide Kart Grand Prix hands in this repository's game/ and screenshots/ exactly as the
// bounty asks: the program copies both directories to the output directory (the grader's /output,
// or MAKEFUN_OUTPUT_DIR outside it) and writes dossier.json there with the kit's own buildDossier,
// from vendor/makefun-game.ts copied unchanged. Node 22 runs this file as it is, with no install
// and no network. The same repository always writes the same bytes.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the text cap shapes the dossier's bytes, the rest refuse what the scorer
// refuses. game/ counts beside /output's own 1,000-entry cap, so the kit's game cap is 993.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const IMAGE_MAGIC = {
  png: [0x89, 0x50, 0x4e, 0x47],
  jpeg: [0xff, 0xd8, 0xff],
};

/** Count the files and bytes under a directory, for the report this program prints. */
function treeTotals(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

/** The screenshots the dossier will carry, in the order buildDossier reads them, with their sizes. */
function listScreenshots(dir: string): { name: string; bytes: number; format: string }[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const head = readFileSync(join(dir, name)).subarray(0, 4);
      const format =
        head[0] === IMAGE_MAGIC.png[0] && head[1] === IMAGE_MAGIC.png[1] ? 'PNG'
          : head[0] === IMAGE_MAGIC.jpeg[0] && head[1] === IMAGE_MAGIC.jpeg[1] ? 'JPEG'
            : 'not an image';
      return { name, bytes: lstatSync(join(dir, name)).size, format };
    });
}

function handIn(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) throw new Error('game/index.html is missing from the repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing from the repository');

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  const game = treeTotals(join(outputDir, 'game'));
  const shots = listScreenshots(join(outputDir, 'screenshots'));
  const lines = [
    'Prism Tide Kart Grand Prix',
    `game/: ${game.files} files, ${game.bytes} bytes`,
    `screenshots/: ${shots.length} images`,
    ...shots.map((shot, index) => `  ${index === 0 ? 'cover' : `shot ${index + 1}`}: ${shot.name}, ${shot.format}, ${shot.bytes} bytes`),
    `dossier.json: ${dossier.length} bytes`,
  ];
  console.log(lines.join('\n'));
}

try {
  handIn();
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
