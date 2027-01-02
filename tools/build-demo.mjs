#!/usr/bin/env node
// Składa paczkę demo na itch.io: node tools/build-demo.mjs [katalog wyjściowy, domyślnie dist]
// To te same pliki co w grze, z jednym znacznikiem w index.html (js/demo.js). Wymaga polecenia `zip`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist'));
const folder = path.join(out, 'demo');
const version = fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8').match(/GAME_VERSION = '(v[\d.]+)'/)[1];
const zip = path.join(out, `post-apo-survival-demo-${version}.zip`);

fs.rmSync(folder, { recursive: true, force: true });
fs.rmSync(zip, { force: true });
fs.mkdirSync(folder, { recursive: true });
for (const name of ['js', 'css', 'assets', 'CREDITS.md']) fs.cpSync(path.join(ROOT, name), path.join(folder, name), { recursive: true });
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const marked = html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n  <meta name="game-mode" content="demo" />');
if (marked === html) throw new Error('index.html: nie ma gdzie dopisać znacznika demo');
fs.writeFileSync(path.join(folder, 'index.html'), marked);
execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: folder });
console.log(`${zip}: ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB`);
