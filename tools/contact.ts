// Every species into one contact sheet, for reviewing the whole collection at
// a glance without a browser. This is the gate: it is compared directly against
// the native Metal captures in /Users/kris/Developer/murmur/Assets/collection.png.
//
//   node tools/contact.ts
//   node tools/contact.ts --cell 320 --state success --time 0.5

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { renderSpecies, stats } from './shot.ts';
import { STYLES } from '../src/styles.ts';
import type { State } from '../src/types.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function flag(name: string, fallback: number): number {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : Number(process.argv[at + 1]);
}
function flagStr(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : String(process.argv[at + 1]);
}

const CELL = flag('cell', 260);
const COLUMNS = 6;
const GAP = 10;
const state = flagStr('state', 'thinking') as State;
const time = flag('time', 4);

const rows = Math.ceil(STYLES.length / COLUMNS);
const width = COLUMNS * CELL + (COLUMNS + 1) * GAP;
const height = rows * CELL + (rows + 1) * GAP;
const sheet = new PNG({ width, height });
// The house ink, so the sheet is the ground the presences actually sit on.
for (let i = 0; i < sheet.data.length; i += 4) {
  sheet.data[i] = 11;
  sheet.data[i + 1] = 10;
  sheet.data[i + 2] = 16;
  sheet.data[i + 3] = 255;
}

const rendered = await renderSpecies([...STYLES], { size: CELL, state, time });

for (const [index, style] of STYLES.entries()) {
  const cell = rendered.get(style);
  if (!cell) continue;
  const col = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const x0 = GAP + col * (CELL + GAP);
  const y0 = GAP + row * (CELL + GAP);
  for (let y = 0; y < CELL; y++) {
    const source = y * CELL * 4;
    const destination = ((y0 + y) * width + x0) * 4;
    sheet.data.set(cell.pixels.subarray(source, source + CELL * 4), destination);
  }
  const s = stats(cell.pixels);
  console.log(
    `${String(index + 1).padStart(2, '0')} ${style.padEnd(9)} mean ${s.mean.toFixed(1).padStart(5)}  peak ${String(s.peak).padStart(3)}  clipped ${s.clipped.toFixed(2)}%`,
  );
}

const out = join(root, 'out/contact-sheet.png');
await mkdir(dirname(out), { recursive: true });
await writeFile(out, PNG.sync.write(sheet));
console.log(`\n${out}`);
