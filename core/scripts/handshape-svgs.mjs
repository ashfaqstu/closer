// Generates line-art handshape reference images (front view: palm toward the viewer, right hand).
// Same parametric hand as demo/index.html. Output: one SVG per letter.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

// pinky, ring, middle, index
const FINGERS = [{ x: 56, len: 64 }, { x: 86, len: 84 }, { x: 116, len: 92 }, { x: 146, len: 84 }];
const PIVOT = [160, 214];
const P = (ext, rot, th, extra = {}) => ({ ext, rot, th, fold: [1, 1, 1, 1], ring: 0, back: false, ...extra });
const POSES = {
  A: P([0, 0, 0, 0], [0, 0, 0, 0], [6, 58]),
  B: P([1, 1, 1, 1], [-2, -1, 0, 1], [-78, 62]),
  F: P([1, 1, 1, 0.12], [-12, -5, 2, -12], [-24, 66], { ring: 1 }),
  I: P([1, 0, 0, 0], [-3, 0, 0, 0], [-78, 60]),
  L: P([0, 0, 0, 1], [0, 0, 0, 0], [80, 72]),
  M: P([0, 0, 0, 0], [0, 0, 0, 0], [-62, 74], { fold: [1, 1.35, 1.35, 1.35], back: true }),
  R: P([0, 0, 1, 1], [0, 0, 8, -11], [-78, 60]),
  U: P([0, 0, 1, 1], [0, 0, -2, 2], [-78, 60]),
  V: P([0, 0, 1, 1], [0, 0, -11, 11], [-78, 60]),
  W: P([0, 1, 1, 1], [0, -12, 0, 12], [-82, 80]),
  Y: P([1, 0, 0, 0], [-22, 0, 0, 0], [72, 70]),
};

const SKIN = "#EBBE98", FOLD = "#D59F78", LINE = "#7A4A2E", CREASE = "#B9825E";

function svg(p) {
  const parts = [];
  const thumb = `<g transform="translate(${PIVOT[0]},${PIVOT[1]}) rotate(${p.th[0]})"><rect x="-15" y="${-p.th[1]}" width="30" height="${p.th[1] + 4}" rx="15" fill="${SKIN}" stroke="${LINE}" stroke-width="3"/><line x1="-8" x2="8" y1="${-p.th[1] * 0.5}" y2="${-p.th[1] * 0.5}" stroke="${CREASE}" stroke-width="2"/></g>`;
  parts.push(`<rect x="66" y="216" width="68" height="70" rx="22" fill="${SKIN}" stroke="${LINE}" stroke-width="3"/>`);
  parts.push(`<rect x="38" y="118" width="124" height="120" rx="32" fill="${SKIN}" stroke="${LINE}" stroke-width="3"/>`);
  parts.push(`<path d="M70 200 Q100 186 136 196" fill="none" stroke="${CREASE}" stroke-width="2.5"/>`);
  if (p.back) parts.push(thumb);
  FINGERS.forEach((f, i) => {
    const o = Math.max(0, 1 - p.ext[i]);
    if (o > 0.05)
      parts.push(`<g transform="translate(${f.x},128)" opacity="${o.toFixed(2)}"><rect x="-12" y="2" width="24" height="${(40 * p.fold[i]).toFixed(1)}" rx="11" fill="${FOLD}" stroke="${LINE}" stroke-width="2.5"/></g>`);
  });
  FINGERS.forEach((f, i) => {
    const L = f.len * (0.12 + 0.88 * p.ext[i]);
    const crease = p.ext[i] > 0.5 ? `<line x1="-7" x2="7" y1="${(-L * 0.45).toFixed(1)}" y2="${(-L * 0.45).toFixed(1)}" stroke="${CREASE}" stroke-width="2"/><line x1="-7" x2="7" y1="${(-L * 0.75).toFixed(1)}" y2="${(-L * 0.75).toFixed(1)}" stroke="${CREASE}" stroke-width="2"/>` : "";
    parts.push(`<g transform="translate(${f.x},128) rotate(${p.rot[i]})"><rect x="-13" y="${(-L).toFixed(1)}" width="26" height="${(L + 16).toFixed(1)}" rx="13" fill="${SKIN}" stroke="${LINE}" stroke-width="3"/>${crease}</g>`);
  });
  if (!p.back) parts.push(thumb);
  if (p.ring) parts.push(`<circle cx="141" cy="150" r="13" fill="none" stroke="${LINE}" stroke-width="3"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 20 270 280" width="270" height="280">${parts.join("")}</svg>\n`;
}

for (const [k, p] of Object.entries(POSES)) writeFileSync(`${OUT}/Hand_${k}.svg`, svg(p));
console.log("wrote", Object.keys(POSES).join(" "));
