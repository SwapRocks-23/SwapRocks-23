import * as simpleIcons from 'simple-icons';
import { f } from './util.mjs';

const bySlug = new Map(Object.values(simpleIcons).filter((i) => i && i.slug).map((i) => [i.slug, i]));

// Simple line icons (24x24, stroked) for logos that simple-icons doesn't have.
const LINE = {
  email: 'M3 6h18v12H3z M3 7l9 6 9-6',
  linkedin: 'M4 4h16v16H4z M8 10.5V16 M8 7.5v.5 M11.5 16v-5.5 M11.5 13c0-1.8 1-2.6 2.3-2.6s2.2.8 2.2 2.6V16',
  instagram: 'M5 5h14v14H5z M12 9.2a2.8 2.8 0 1 1 0 5.6a2.8 2.8 0 1 1 0-5.6 M16 8h.01',
  web: 'M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18 M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18',
  code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
};

/** Does simple-icons have this logo? */
export const hasIcon = (slug) => bySlug.has(slug);

/**
 * Draw a logo at (x, y) with the given size and colour. Uses simple-icons when it has the
 * logo, otherwise a simple line icon. Returns markup with a transform, so don't animate it
 * directly: wrap it in an animated <g>.
 */
export function icon(slug, x, y, size, color) {
  const s = f(size / 24);
  const si = bySlug.get(slug);
  if (si) return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="${si.path}" fill="${color}"/></g>`;
  const d = LINE[slug] ?? LINE.code;
  return (
    `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="${d}" fill="none" stroke="${color}" ` +
    `stroke-width="${f(1.8)}" stroke-linecap="round" stroke-linejoin="round"/></g>`
  );
}
