// Draws every card in light and dark into profile/cards/, then writes README.md.
// Everything comes from profile/config.json and profile/data/github.json (if fetched).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeThemes } from './lib/theme.mjs';
import { loadData } from './lib/data.mjs';
import { photoGrid } from './lib/photo.mjs';
import { svgDoc } from './lib/svg.mjs';
import * as C from './lib/cards.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const config = JSON.parse(readFileSync(here('config.json'), 'utf8'));
const data = loadData(here('data/github.json'), config);
const photo = await photoGrid(here(config.photo.file), {
  crop: config.photo.crop,
  backgroundTolerance: config.photo.backgroundTolerance,
});
const themes = makeThemes(config.colors);
const ctx = { config, data, photo };

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const links = config.links.filter((l) => {
  if (!l.url) console.log(`Skipping the ${l.label} button: it has no url in config.json.`);
  return l.url;
});

// Every card: file name, how to draw it, README width, alt text, and link.
const cards = [
  { id: 'header', draw: (t) => C.header(ctx, t), width: '100%', href: `https://github.com/${config.username}` },
  { id: 'about', draw: (t) => C.about(ctx, t), width: '100%' },
  { id: 'stack', draw: (t) => C.stack(ctx, t), width: '100%' },
  { id: 'stats', draw: (t) => C.stats(ctx, t), width: '49%' },
  { id: 'languages', draw: (t) => C.languages(ctx, t), width: '49%' },
  { id: 'streak', draw: (t) => C.streak(ctx, t), width: '100%' },
  { id: 'projects', draw: (t) => C.projectsHeading(ctx, t), width: '100%' },
  ...config.projects.map((p) => ({ id: `project-${slug(p.name)}`, draw: (t) => C.project(p, t), width: '49%', href: p.url })),
  ...links.map((l) => ({ id: `link-${slug(l.type)}`, draw: (t) => C.linkButton(l, t), width: '23%', href: l.url })),
  { id: 'footer', draw: (t) => C.footer(ctx, t), width: '100%' },
];

const outDir = here('cards/');
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith('.svg')) rmSync(outDir + f);

let bytes = 0;
for (const card of cards) {
  for (const theme of themes) {
    const c = card.draw(theme);
    const svg = await svgDoc({ w: c.w, h: c.h, theme, title: c.title, body: c.body, anim: c.a, defs: c.defs });
    writeFileSync(`${outDir}${card.id}-${theme.name}.svg`, svg);
    bytes += svg.length;
    card.alt = c.title;
  }
}

// README.md: <picture> switches light/dark. Pairs sit side by side at 49%, buttons at 23%.
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const picture = (c) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${c.id}-dark.svg">` +
  `<img src="profile/cards/${c.id}-light.svg" width="${c.width}" alt="${attr(c.alt)}"></picture>`;
const item = (c) => (c.href ? `<a href="${attr(c.href)}">${picture(c)}</a>` : picture(c));

const readme = [
  `<!-- Made by profile/render.mjs from profile/config.json. Edit those files, not this one. -->`,
  `<div align="center">`,
  ...cards.map(item),
  `</div>`,
  '',
].join('\n');
writeFileSync(here('../README.md'), readme);

console.log(
  `Rendered ${cards.length} cards x 2 themes (${Math.round(bytes / 1024)} KB) ` +
    `using ${data.sample ? 'SAMPLE data (no profile/data/github.json)' : 'fetched data'}. Wrote README.md.`
);
