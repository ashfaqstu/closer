// Copies core/src into the Lens Studio project so the Lens runs the same tested
// logic. Run from core/: `npm run sync:lens`. The Lens project lives at the repo
// root (the folder with the .esproj file).
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '..', 'src');
const repoRoot = resolve(here, '..', '..');
const target = join(repoRoot, 'Assets', 'Scripts', 'CloserCore');

const hasLensProject = readdirSync(repoRoot).some((f) => f.endsWith('.esproj'));
if (!hasLensProject) {
  console.error('No .esproj at the repo root yet. Create the SPECS project first (see ROADMAP.md, Tier 0).');
  process.exit(1);
}

if (existsSync(target)) rmSync(target, { recursive: true });
mkdirSync(target, { recursive: true });
cpSync(src, target, { recursive: true });
console.log(`Synced ${src} -> ${target}`);
