import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';
import { esc, f } from './util.mjs';

// ---------- Animation ----------
// Every card loops on one timeline of P seconds: build (squares pop in one after
// another), hold the finished card, clear, start again. Each animated element gets
// a class whose keyframes are built for its start time, so all of them hold together
// and clear together. Without animation (or with reduced motion) the element simply
// shows its normal style, which is the finished card.
const KINDS = {
  pop:  { id: 'p', dur: 0.42, hide: 'opacity:0;transform:scale(0)', mid: 'opacity:1;transform:scale(1.22)', show: 'opacity:1;transform:scale(1)' },
  lit:  { id: 'l', dur: 0.36, hide: 'opacity:0;transform:scale(.3)', mid: 'opacity:1;transform:scale(1.35)', show: 'opacity:1;transform:scale(1)' },
  fade: { id: 'f', dur: 0.4, hide: 'opacity:0', show: 'opacity:1' },
  type: { id: 'y', dur: 0.04, hide: 'opacity:0', show: 'opacity:1' },
  rise: { id: 'r', dur: 0.45, hide: 'opacity:0;transform:translateY(12px)', show: 'opacity:1;transform:translateY(0)' },
  drop: { id: 'd', dur: 0.45, hide: 'opacity:0;transform:translateY(-80px)', mid: 'opacity:1;transform:translateY(3px)', show: 'opacity:1;transform:translateY(0)' },
  flip: { id: 'x', dur: 0.5, hide: 'opacity:0;transform:scaleX(0)', mid: 'opacity:1;transform:scaleX(1.08)', show: 'opacity:1;transform:scaleX(1)' },
  draw: { id: 'w', dur: 1, hide: 'stroke-dashoffset:1', show: 'stroke-dashoffset:0' },
};

export class Anim {
  constructor(period) {
    this.P = period;
    this.out = period - 1.5; // when the clear starts
    this.rules = new Map();
    this.extra = [];
  }

  /** Class for an element that appears at time t (seconds). */
  c(kind, t, dur) {
    const def = KINDS[kind];
    const tb = Math.max(0, Math.round(t / 0.05));
    const db = Math.round((dur ?? def.dur) * 20);
    const name = `${def.id}${tb}_${db}`;
    if (!this.rules.has(name)) {
      const start = tb * 0.05, d = db / 20;
      if (start + d > this.out - 0.3) throw new Error(`Animation at ${start}s ends after the hold (${this.out}s)`);
      const pc = (s) => f(Math.min(100, Math.max(0, (s / this.P) * 100))) + '%';
      const o1 = this.out + start * 0.12; // the clear ripples quickly in the same order
      const o2 = o1 + 0.35;
      let k = `0%,${pc(start)}{${def.hide}}`;
      if (def.mid) k += `${pc(start + d * 0.65)}{${def.mid}}`;
      k += `${pc(start + d)},${pc(o1)}{${def.show}}${pc(o2)},100%{${def.hide}}`;
      this.rules.set(name, `@keyframes ${name}{${k}}.${name}{animation-name:${name}}`);
    }
    return `a ${name}`;
  }

  /** Extra CSS (custom keyframes). Use class "m" on those elements so reduced motion stops them. */
  add(css) {
    this.extra.push(css);
  }

  css() {
    return (
      `.a{animation-duration:${this.P}s;animation-iteration-count:infinite;animation-fill-mode:both;` +
      `animation-timing-function:cubic-bezier(.3,.7,.4,1);transform-box:fill-box;transform-origin:50% 50%}` +
      [...this.rules.values()].join('') +
      this.extra.join('')
    );
  }
}

// ---------- Font ----------
const fontFile = (w) =>
  new URL(`../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, import.meta.url);
const fontCache = new Map();

async function fontFace(weight, chars) {
  const key = weight + chars;
  if (!fontCache.has(key)) {
    const out = await subsetFont(readFileSync(fontFile(weight)), chars, { targetFormat: 'woff2' });
    fontCache.set(
      key,
      `@font-face{font-family:'JBM';font-weight:${weight};src:url(data:font/woff2;base64,${out.toString('base64')}) format('woff2')}`
    );
  }
  return fontCache.get(key);
}

const decode = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Only the letters that the card's <text> elements use. */
function usedChars(body) {
  let all = '';
  for (const m of body.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) all += decode(m[1].replace(/<[^>]*>/g, ''));
  return [...new Set(all + ' ')].sort().join('');
}

// ---------- Document ----------
export async function svgDoc({ w, h, theme, title, body, anim, defs = '', css = '' }) {
  const chars = usedChars(body);
  const faces = [await fontFace(400, chars)];
  if (body.includes('font-weight="700"')) faces.push(await fontFace(700, chars));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title" xml:space="preserve">` +
    `<title id="title">${esc(title)}</title>` +
    `<style>${faces.join('')}` +
    `text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre}` +
    (anim ? anim.css() : '') +
    css +
    `@media (prefers-reduced-motion:reduce){.a,.m{animation:none!important}}</style>` +
    (defs ? `<defs>${defs}</defs>` : '') +
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${theme.bg}" stroke="${theme.border}" stroke-width="2"/>` +
    body +
    `</svg>\n`
  );
}

// ---------- Small drawing helpers ----------
export function text(x, y, s, { size = 20, fill, weight, anchor, cls, spacing } = {}) {
  return (
    `<text x="${f(x)}" y="${f(y)}" font-size="${size}"` +
    (weight ? ` font-weight="${weight}"` : '') +
    (anchor ? ` text-anchor="${anchor}"` : '') +
    (spacing ? ` letter-spacing="${spacing}"` : '') +
    ` fill="${fill}"` +
    (cls ? ` class="${cls}"` : '') +
    `>${s}</text>`
  );
}

export const tspan = (s, fill, weight) => `<tspan fill="${fill}"${weight ? ` font-weight="${weight}"` : ''}>${esc(s)}</tspan>`;

export function rect(x, y, w, h, fill, { rx = 3, cls, extra = '' } = {}) {
  return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${extra}/>`;
}

/** The terminal-style title row used by most cards: three squares and "$ command". */
export function prompt(theme, anim, x, y, command) {
  const [, , l2, l3, l4] = theme.levels;
  let s = '';
  [l2, l3, l4].forEach((c, i) => (s += rect(x + i * 18, y - 13, 12, 12, c, { rx: 2.5, cls: anim.c('pop', 0.05 + i * 0.08) })));
  s += text(x + 70, y, `${tspan('$ ', theme.accent, 700)}${tspan(command, theme.muted)}`, { size: 19, fill: theme.muted, cls: anim.c('fade', 0.25) });
  return s;
}

/** Small "Sample data" label, top-right. */
export function sampleLabel(theme, rightX, y) {
  const label = 'Sample data';
  const w = label.length * 15 * 0.6 + 24;
  return (
    rect(rightX - w, y - 19, w, 28, 'none', { rx: 6, extra: ` stroke="${theme.border}" stroke-width="2"` }) +
    text(rightX - w / 2, y, esc(label), { size: 15, fill: theme.muted, anchor: 'middle' })
  );
}
