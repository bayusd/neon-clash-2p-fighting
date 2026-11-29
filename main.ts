// main.ts — NEON CLASH: Rooftop Rumble, the make.fun hand-in program (Node 22,
// standard library only). It copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program never deletes /output itself — it only writes files inside it —
// because the grader may mount that folder. Both runs write identical bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all).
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
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// main.ts — second half: a small pre-flight report so a local run names every
// refusal buildDossier would make, instead of stopping at the first one.

function countTree(dir: string): { files: number; bytes: number; dirs: number } {
  let files = 0;
  let bytes = 0;
  let dirs = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        dirs++;
        stack.push(path);
      } else if (entry.isFile()) {
        files++;
        bytes += lstatSync(path).size;
      } else {
        files++;
      }
    }
  }
  return { files, bytes, dirs };
}

function refusalReport(dir: string, err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  try {
    const game = countTree(join(dir, 'game'));
    lines.push(`  game/: ${game.files} files, ${game.dirs} directories, ${game.bytes} bytes`);
    if (game.files + game.dirs > 993) lines.push('  dossier cap: game/ has more than 993 files and directories');
    if (game.bytes > 50331648) lines.push('  dossier cap: game/ is over 48 MiB');
    const shots = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'));
    lines.push(`  screenshots/: ${shots.length} files`);
    for (const shot of shots) {
      const size = lstatSync(join(dir, 'screenshots', shot.name)).size;
      if (size > 262144) lines.push(`  dossier cap: screenshots/${shot.name} is over 256 KiB`);
    }
  } catch {
    lines.push('  (could not walk the output tree for the report)');
  }
  return lines.join('\n');
}
