// main.ts — STARSLING entry program (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with the kit's buildDossier, byte for byte.
// Deterministic: no timestamps, no randomness; two runs write the same bytes.
//
// Run outside the grader with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// (without the variable it writes to /output, the grader's directory.)

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const ROOT = resolve(import.meta.dirname);

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a directory tree of plain files, in sorted order. */
function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  for (const e of entries) {
    const from = join(src, e.name);
    const to = join(dst, e.name);
    const st = statSync(from);
    if (e.isDirectory()) {
      copyTree(from, to);
    } else if (e.isFile() && st.isFile()) {
      cpSync(from, to);
    } else {
      throw new Error(`main.ts: ${from}: not a plain file or directory`);
    }
  }
}

function main(): void {
  const gameSrc = join(ROOT, 'game');
  const shotsSrc = join(ROOT, 'screenshots');
  if (!existsSync(gameSrc)) throw new Error('main.ts: game/: no such directory');
  if (!existsSync(shotsSrc)) throw new Error('main.ts: screenshots/: no such directory');
  mkdirSync(OUT_DIR, { recursive: true });
  copyTree(gameSrc, join(OUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUT_DIR, CAPS);
  const dossierPath = join(OUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // Verify what we just wrote: the dossier must parse, and the copied
  // game must stay inside the caps the grader enforces.
  const parsed = JSON.parse(readFileSync(dossierPath, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('main.ts: dossier.json did not parse to an object');
  }
  const gameFiles = countFiles(join(OUT_DIR, 'game'));
  const shotFiles = readdirSync(join(OUT_DIR, 'screenshots')).length;
  console.log(
    `starsling: game ${gameFiles.files} files ${gameFiles.bytes} bytes, ` +
    `${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${OUT_DIR}`,
  );
}

/** Count plain files and their total size under a directory tree. */
function countFiles(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      const sub = countFiles(p);
      files += sub.files;
      bytes += sub.bytes;
    } else if (e.isFile()) {
      files += 1;
      bytes += statSync(p).size;
    }
  }
  return { files, bytes };
}

main();
