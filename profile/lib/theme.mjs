import { mix } from './util.mjs';

/** Build the light and dark themes from config.colors. */
export function makeThemes(colors) {
  return ['light', 'dark'].map((name) => {
    const c = colors[name];
    const levels = c.squares; // empty -> full
    return {
      name,
      bg: c.card,
      border: c.border,
      text: c.text,
      muted: c.secondary,
      levels,
      // The strongest readable accent for text on the card.
      accent: name === 'light' ? levels[3] : levels[4],
      // 7 shades of the accent (dim -> strong) for the photo.
      ramp: ramp7(levels.slice(1)),
      // Colours for categories, biggest first (languages).
      series: [levels[4], levels[3], levels[2], levels[1], c.secondary],
    };
  });
}

function ramp7(stops) {
  return Array.from({ length: 7 }, (_, i) => {
    const p = (i / 6) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(p));
    return mix(stops[k], stops[k + 1], p - k);
  });
}
