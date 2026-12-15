import { createHash } from 'node:crypto';

/** Escape text for use inside SVG/HTML. */
export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Round a coordinate so the SVG stays small. */
export const f = (n) => +Number(n).toFixed(2);

/** Small seeded random generator, so every render draws the same "random" pattern. */
export function rng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A git-style short hash made from text. */
export const shortHash = (text) => createHash('sha1').update(text).digest('hex').slice(0, 7);

export const fmtNum = (n) => Number(n).toLocaleString('en-US');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (i) => MONTHS[i];

/** "2026-12-15" -> "Dec 15, 2026" (or without the year). */
export function fmtDate(iso, withYear = true) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`;
}

/** Monospace width of text: JetBrains Mono glyphs are 0.6em wide. */
export const textWidth = (text, size) => String(text).length * size * 0.6;

/** Word-wrap text to lines of at most maxChars; the last line gets "..." if it runs over maxLines. */
export function wrap(text, maxChars, maxLines = 99) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= maxChars) line += ' ' + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > maxChars - 3) last = last.slice(0, last.lastIndexOf(' ') > 0 ? last.lastIndexOf(' ') : maxChars - 3);
    kept[maxLines - 1] = last + '...';
    return kept;
  }
  return lines.map((l) => (l.length > maxChars ? l.slice(0, maxChars - 3) + '...' : l));
}

export const truncate = (s, max) => (s.length > max ? s.slice(0, max - 3) + '...' : s);

const hex = (c) => c.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
/** Mix two #RRGGBB colours, t = 0..1. */
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
