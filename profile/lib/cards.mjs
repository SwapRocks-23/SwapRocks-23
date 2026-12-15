// The cards. Each function returns { w, h, title, body, anim, defs?, css? } for one theme.
import { Anim, rect, text, tspan, prompt, sampleLabel } from './svg.mjs';
import { glyph } from './pixelfont.mjs';
import { icon } from './icons.mjs';
import { esc, f, rng, shortHash, fmtNum, fmtDate, monthName, wrap, truncate, textWidth } from './util.mjs';

const FULL = 1280;
const HALF = 630;

// ---------------------------------------------------------------- 1. Header
export function header({ config, photo }, th) {
  const W = FULL, H = 420, a = new Anim(14);
  const r = rng('header:' + config.username);
  let b = '';

  // Photo: n x n rounded squares, rippling out from the middle.
  const { n, cells } = photo;
  const size = 340, pitch = size / n, sq = pitch * 0.8, px0 = 40, py0 = 40;
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++) {
      const v = cells[row * n + col];
      const fill = v < 0 ? th.levels[0] : th.ramp[th.name === 'light' ? 6 - v : v];
      const dist = Math.hypot(col - n / 2 + 0.5, row - n / 2 + 0.5) / (n * 0.7);
      b += rect(px0 + col * pitch, py0 + row * pitch, sq, sq, fill, { rx: sq * 0.22, cls: a.c('pop', 0.1 + dist * 1.4 + r() * 0.08) });
    }

  // Name: a 5x7 pixel font on a contribution-graph grid.
  const lines = (config.headerName || config.name).toUpperCase().split(/\s+/).filter(Boolean).slice(0, 2);
  const nameCols = Math.max(...lines.map((l) => l.length * 6 - 1));
  const nameRows = lines.length * 8 - 1;
  const gx = 430, gy = 40, gw = 810, gh = 250;
  const p = Math.min(gw / (nameCols + 2), gh / (nameRows + 2));
  const cols = Math.floor(gw / p), rows = nameRows + 2, s = p * 0.8;
  const on = new Set();
  lines.forEach((line, li) =>
    [...line].forEach((ch, ci) =>
      glyph(ch).forEach((gr, ry) => gr.forEach((v, cx) => v && on.add(`${1 + li * 8 + ry},${1 + ci * 6 + cx}`)))
    )
  );
  let lit = '', mask = '';
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = gx + col * p, y = gy + row * p;
      const v = r();
      const lvl = v < 0.78 ? 0 : v < 0.97 ? 1 : 2;
      b += rect(x, y, s, s, th.levels[lvl], { rx: s * 0.2, cls: a.c('pop', 0.1 + col * 0.022 + row * 0.014) });
      if (on.has(`${row},${col}`)) {
        lit += rect(x, y, s, s, th.levels[4], { rx: s * 0.2, cls: a.c('lit', 1.9 + col * 0.026 + row * 0.004) });
        mask += rect(x, y, s, s, '#fff', { rx: s * 0.2 });
      }
    }
  b += lit;

  // A soft light sweeps across the name once it's lit.
  const sweepW = 220, dist = cols * p + sweepW + 40;
  const t0 = 3.75, t1 = 5.05, pc = (t) => f((t / a.P) * 100) + '%';
  a.add(`.sw{animation:sw ${a.P}s cubic-bezier(.45,.05,.55,.95) infinite both}` +
    `@keyframes sw{0%,${pc(t0)}{transform:translateX(0)}${pc(t1)},100%{transform:translateX(${f(dist)}px)}}`);
  const defs =
    `<linearGradient id="sg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="#fff" stop-opacity="${th.name === 'light' ? 0.6 : 0.5}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<mask id="nm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${mask}</mask>`;
  b += `<g mask="url(#nm)"><rect class="m sw" x="${f(gx - sweepW - 20)}" y="${gy}" width="${sweepW}" height="${f(rows * p)}" fill="url(#sg)"/></g>`;

  // Role and location.
  const ty = gy + rows * p + 44;
  const roleLines = wrap(config.role, Math.floor(gw / (21 * 0.6)), 2);
  roleLines.forEach((l, i) => (b += text(gx, ty + i * 30, esc(l), { size: 21, fill: th.text, cls: a.c('rise', 3.3 + i * 0.15) })));
  const ly = ty + roleLines.length * 30 + 10;
  b += rect(gx, ly - 13, 13, 13, th.accent, { rx: 2.5, cls: a.c('pop', 3.6) });
  b += text(gx + 24, ly, `${esc(config.location)}${tspan('  ·  ', th.muted)}${tspan('@' + config.username, th.muted)}`, {
    size: 18, fill: th.muted, cls: a.c('rise', 3.65),
  });

  return { w: W, h: H, a, body: b, defs, title: `${config.name}: ${config.role} ${config.location}.` };
}

// ---------------------------------------------------------------- 2. About (git log)
export function about({ config }, th) {
  const items = config.about;
  const step = 62, top = 116;
  const W = FULL, H = top + (items.length - 1) * step + 50, a = new Anim(12);
  let b = prompt(th, a, 40, 52, 'git log --graph --oneline');

  const gx = 64, gap = 0.5;
  const y0 = top - 7, y1 = top + (items.length - 1) * step - 7;
  if (items.length > 1)
    b += `<path d="M${gx} ${y0}V${y1}" pathLength="1" stroke-dasharray="1" stroke="${th.levels[2]}" stroke-width="4" fill="none" class="${a.c('draw', 0.35, (items.length - 1) * gap)}"/>`;

  items.forEach((it, i) => {
    const y = top + i * step, t = 0.35 + i * gap;
    b += rect(gx - 10, y - 17, 20, 20, i === 0 ? th.accent : th.levels[3], { rx: 4, cls: a.c('pop', t), extra: ` stroke="${th.bg}" stroke-width="3"` });
    const hash = shortHash(it.message + it.date);
    const colon = it.message.indexOf(':');
    const type = colon > 0 && colon < 12 ? it.message.slice(0, colon + 1) : '';
    const rest = type ? it.message.slice(colon + 1).trimStart() : it.message;
    let line = tspan(hash, th.accent, 700) + ' ';
    if (i === 0) line += tspan('(', th.muted) + tspan('HEAD -> main', th.accent, 700) + tspan(') ', th.muted);
    line += (type ? tspan(type + ' ', th.text, 700) : '') + tspan(rest, th.text);
    b += text(100, y, line, { size: 22, fill: th.text, cls: a.c('rise', t + 0.1) });
    b += text(W - 40, y, esc(it.date), { size: 18, fill: th.muted, anchor: 'end', cls: a.c('fade', t + 0.25) });
  });

  const title = 'About me, as a git log: ' + items.map((it) => `${it.message} (${it.date})`).join('; ') + '.';
  return { w: W, h: H, a, body: b, title };
}

// ---------------------------------------------------------------- 3. Stack
export function stack({ config }, th) {
  const tools = config.stack.slice(0, 16);
  const perRow = 8, pitch = 150, tile = 136, rows = Math.ceil(tools.length / perRow);
  const W = FULL, top = 88, H = top + rows * pitch + 26, a = new Anim(12);
  const x0 = (W - (perRow * pitch - (pitch - tile))) / 2;
  let b = prompt(th, a, 40, 52, 'ls ~/stack');
  tools.forEach((tool, i) => {
    const x = x0 + (i % perRow) * pitch, y = top + Math.floor(i / perRow) * pitch;
    const name = truncate(tool.name, 12);
    b +=
      `<g class="${a.c('flip', 0.35 + i * 0.12)}">` +
      rect(x, y, tile, tile, th.levels[0], { rx: 12 }) +
      icon(tool.icon, x + tile / 2 - 26, y + 22, 52, th.text) +
      text(x + tile / 2, y + 112, esc(name), { size: name.length > 10 ? 15 : 17, fill: th.muted, anchor: 'middle' }) +
      `</g>`;
  });
  return { w: W, h: H, a, body: b, title: 'Tech stack: ' + tools.map((t) => t.name).join(', ') + '.' };
}

// ---------------------------------------------------------------- 4. Stats
export function stats({ data }, th) {
  const W = HALF, H = 400, a = new Anim(11);
  const t = data.totals;
  const items = [
    ['Commits', t.commits], ['PRs', t.pullRequests], ['Issues', t.issues], ['Stars', t.stars], ['Repos', t.repos],
  ];
  let b = prompt(th, a, 40, 52, 'git stats');
  if (data.sample) b += sampleLabel(th, W - 30, 52);

  const base = 318, sq = 18, pitch = 22, colW = (W - 80) / items.length;
  items.forEach(([label, value], i) => {
    // Log scale: about 3 blocks for every x10, at least one block for anything above 0.
    const blocks = value > 0 ? Math.min(9, Math.max(1, Math.round(Math.log10(value + 1) * 3))) : 0;
    const cx = 40 + colW * i + colW / 2, x0 = cx - (3 * pitch - (pitch - sq)) / 2;
    const ti = 0.3 + i * 0.25;
    for (let row = 0; row < Math.max(blocks, 1); row++) {
      const lvl = blocks ? Math.max(1, 4 - Math.floor(row / 3)) : 0;
      for (let k = 0; k < 3; k++)
        b += rect(x0 + k * pitch, base - (row + 1) * pitch, sq, sq, th.levels[lvl], { rx: 3.5, cls: a.c('drop', ti + row * 0.11 + k * 0.03) });
    }
    const top = base - Math.max(blocks, 1) * pitch - 14;
    b += text(cx, top, esc(fmtNum(value)), { size: 24, weight: 700, fill: th.text, anchor: 'middle', cls: a.c('rise', ti + Math.max(blocks, 1) * 0.11 + 0.2) });
    b += text(cx, base + 34, esc(label), { size: 17, fill: th.muted, anchor: 'middle', cls: a.c('fade', ti) });
  });
  b += text(W - 40, H - 22, 'log scale', { size: 13, fill: th.muted, anchor: 'end', cls: a.c('fade', 2.6) });
  const title = (data.sample ? 'Sample data. ' : '') + 'GitHub stats: ' + items.map(([l, v]) => `${fmtNum(v)} ${l.toLowerCase()}`).join(', ') + '.';
  return { w: W, h: H, a, body: b, title };
}

// ---------------------------------------------------------------- 5. Languages
export function languages({ data }, th) {
  const W = HALF, H = 400, a = new Anim(12);
  const total = data.languages.reduce((s, l) => s + l.size, 0);
  let langs = data.languages.slice(0, 4).map((l) => ({ name: l.name, size: l.size }));
  const other = total - langs.reduce((s, l) => s + l.size, 0);
  if (other > 0) langs.push({ name: 'Other', size: other });
  // Whole percentages that add up to 100 (largest remainder).
  if (total > 0) {
    langs.forEach((l) => ((l.exact = (l.size / total) * 100), (l.pct = Math.floor(l.exact))));
    let left = 100 - langs.reduce((s, l) => s + l.pct, 0);
    [...langs].sort((x, y) => (y.exact - y.pct) - (x.exact - x.pct)).forEach((l) => left-- > 0 && l.pct++);
  } else langs = [];
  langs.forEach((l, i) => (l.color = l.name === 'Other' ? th.series[4] : th.series[i]));

  let b = prompt(th, a, 40, 52, 'git languages');
  if (data.sample) b += sampleLabel(th, W - 30, 52);
  const sq = 21, pitch = 25, gx = 40, gy = 92;
  const fills = langs.flatMap((l) => Array(l.pct).fill(l.color));
  for (let k = 0; k < 100; k++) {
    const x = gx + (k % 10) * pitch, y = gy + Math.floor(k / 10) * pitch;
    b += rect(x, y, sq, sq, th.levels[0], { rx: 4 });
    if (fills[k]) b += rect(x, y, sq, sq, fills[k], { rx: 4, cls: a.c('pop', 0.3 + k * 0.025) });
  }
  const lx = 322;
  langs.forEach((l, i) => {
    const y = 120 + i * 42, t = 0.4 + i * 0.2;
    b += rect(lx, y - 16, 18, 18, l.color, { rx: 3.5, cls: a.c('pop', t) });
    b += text(lx + 30, y, esc(truncate(l.name, 13)), { size: 19, fill: th.text, cls: a.c('rise', t + 0.05) });
    b += text(W - 40, y, `${l.pct}%`, { size: 19, weight: 700, fill: th.text, anchor: 'end', cls: a.c('rise', t + 0.1) });
  });
  if (!langs.length) b += text(lx, 130, 'No public code yet', { size: 18, fill: th.muted });
  b += text(lx, gy + 10 * pitch - 6, '1 square = 1%', { size: 14, fill: th.muted, cls: a.c('fade', 0.6) });
  const title = (data.sample ? 'Sample data. ' : '') + 'Top languages by code size: ' + langs.map((l) => `${l.name} ${l.pct}%`).join(', ') + '.';
  return { w: W, h: H, a, body: b, title };
}

// ---------------------------------------------------------------- 6. Streak
export function streak({ data }, th) {
  const W = FULL, H = 320, a = new Anim(14);
  let b = prompt(th, a, 40, 52, 'git streak');
  if (data.sample) b += sampleLabel(th, W - 30, 52);

  const days = data.calendar;
  const firstDow = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const pitch = 15, sq = 12, gx = 40, gy = 122;
  const pos = (i) => ({ col: Math.floor((i + firstDow) / 7), row: (i + firstDow) % 7 });
  let lastMonthCol = -9;
  days.forEach((d, i) => {
    const { col, row } = pos(i);
    const x = gx + col * pitch, y = gy + row * pitch;
    b += rect(x, y, sq, sq, th.levels[d.level ?? 0], { rx: 2.5, cls: a.c('pop', 0.3 + col * 0.03 + row * 0.012) });
    const [, mm, dd] = d.date.split('-').map(Number);
    if (dd === 1 && col - lastMonthCol >= 3 && col < 52) {
      b += text(x, gy - 12, monthName(mm - 1), { size: 14, fill: th.muted, cls: a.c('fade', 0.3 + col * 0.03) });
      lastMonthCol = col;
    }
  });

  // Light up the longest streak, one day at a time.
  const L = data.longest;
  const streakIdx = L.length ? days.map((d, i) => (d.date >= L.start && d.date <= L.end ? i : -1)).filter((i) => i >= 0) : [];
  const stepT = Math.min(0.08, 2.6 / Math.max(1, streakIdx.length));
  streakIdx.forEach((i, k) => {
    const { col, row } = pos(i);
    b += rect(gx + col * pitch, gy + row * pitch, sq, sq, th.levels[4], {
      rx: 2.5, cls: a.c('lit', 2.2 + k * stepT), extra: ` stroke="${th.text}" stroke-width="1.5"`,
    });
  });

  // Numbers beside it.
  const sx = 870;
  const range = (s, e) => (s ? (s === e ? fmtDate(s) : `${fmtDate(s, s.slice(0, 4) !== e.slice(0, 4))} - ${fmtDate(e)}`) : 'No contributions yet');
  const dayWord = (n) => (n === 1 ? 'day' : 'days');
  const rowsData = [
    [fmtNum(data.contributionsLastYear), 'contributions', range(days[0].date, days[days.length - 1].date)],
    [`${data.current.length} ${dayWord(data.current.length)}`, 'current streak', data.current.length ? range(data.current.start, data.current.end) : 'Starts with the next contribution'],
    [`${L.length} ${dayWord(L.length)}`, 'longest streak', L.length ? range(L.start, L.end) : 'No contributions yet'],
  ];
  rowsData.forEach(([num, label, dates], i) => {
    const y = 104 + i * 70, t = 1.6 + i * 0.25;
    if (i === 2) b += rect(sx - 26, y - 19, 14, 14, th.levels[4], { rx: 3, cls: a.c('pop', t), extra: ` stroke="${th.text}" stroke-width="1.5"` });
    b += text(sx, y, `${tspan(num, th.text, 700)}${tspan(' ' + label, th.muted)}`, { size: 24, fill: th.text, cls: a.c('rise', t) });
    b += text(sx, y + 28, esc(dates), { size: 16, fill: th.muted, cls: a.c('fade', t + 0.15) });
  });

  const title =
    (data.sample ? 'Sample data. ' : '') +
    `Contribution graph for the last year: ${rowsData.map(([n, l, d]) => `${n} ${l} (${d})`).join(', ')}.`;
  return { w: W, h: H, a, body: b, title };
}

// ---------------------------------------------------------------- 7. Projects
export function projectsHeading({ config }, th) {
  const W = FULL, H = 120, a = new Anim(10);
  const r = rng('projects:' + config.username);
  let b = prompt(th, a, 40, 52, 'ls ~/projects');
  b += text(110, 90, `${config.projects.length} repos ${tspan('·', th.muted)} pick one to open it`, { size: 18, fill: th.muted, cls: a.c('rise', 0.4) });
  for (let col = 0; col < 18; col++)
    for (let row = 0; row < 4; row++) {
      const v = r();
      const lvl = v < 0.35 ? 0 : v < 0.6 ? 1 : v < 0.8 ? 2 : v < 0.93 ? 3 : 4;
      b += rect(W - 40 - (18 - col) * 19 + 4, 26 + row * 19, 15, 15, th.levels[lvl], { rx: 3, cls: a.c('pop', 0.2 + col * 0.04 + row * 0.03) });
    }
  return { w: W, h: H, a, body: b, title: `Projects: ${config.projects.length} repos.` };
}

export function project(p, th) {
  const W = HALF, H = 232, a = new Anim(10);
  let b = '';
  [th.levels[4], th.levels[3], th.levels[2], th.levels[3]].forEach((c, i) =>
    (b += rect(40 + (i % 2) * 12, 38 + Math.floor(i / 2) * 12, 10, 10, c, { rx: 2, cls: a.c('pop', 0.1 + i * 0.07) })));
  b += text(76, 60, esc(truncate(p.name, 28)), { size: 26, weight: 700, fill: th.text, cls: a.c('rise', 0.25) });
  b += `<g class="${a.c('fade', 0.5)}"><path d="M${W - 56} 56L${W - 40} 40M${W - 52} 40H${W - 40}V52" fill="none" stroke="${th.muted}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  wrap(p.description, Math.floor((W - 80) / (18 * 0.6)), 3).forEach(
    (l, i) => (b += text(40, 102 + i * 26, esc(l), { size: 18, fill: th.text, cls: a.c('rise', 0.45 + i * 0.12) }))
  );
  const by = 198;
  b += rect(40, by - 14, 15, 15, th.accent, { rx: 3, cls: a.c('pop', 0.9) });
  b += text(64, by, esc(p.language), { size: 16, fill: th.muted, cls: a.c('fade', 0.95) });
  let x = 64 + textWidth(p.language, 16) + 22;
  (p.tags ?? []).slice(0, 3).forEach((tag, i) => {
    const w = textWidth(tag, 15) + 22;
    if (x + w > W - 30) return;
    b += `<g class="${a.c('pop', 1.05 + i * 0.15)}">` + rect(x, by - 20, w, 28, th.levels[0], { rx: 7 }) +
      text(x + w / 2, by - 1, esc(tag), { size: 15, fill: th.muted, anchor: 'middle' }) + `</g>`;
    x += w + 10;
  });
  return { w: W, h: H, a, body: b, title: `${p.name}: ${p.description} Main language: ${p.language}.` };
}

// ---------------------------------------------------------------- 8. Links
export function linkButton(l, th) {
  const W = 300, H = 96, a = new Anim(10);
  let b = `<g class="${a.c('pop', 0.2)}">${icon(l.type, 28, 30, 36, th.text)}</g>`;
  if (l.handle) {
    b += text(82, 46, esc(l.label), { size: 22, weight: 700, fill: th.text, cls: a.c('rise', 0.35) });
    b += text(82, 72, esc(truncate(l.handle, 17)), { size: 15, fill: th.muted, cls: a.c('rise', 0.5) });
  } else b += text(82, 57, esc(l.label), { size: 22, weight: 700, fill: th.text, cls: a.c('rise', 0.35) });
  [th.levels[2], th.levels[3], th.levels[4]].forEach((c, i) =>
    (b += rect(W - 34, 26 + i * 16, 11, 11, c, { rx: 2.5, cls: a.c('pop', 0.55 + i * 0.1) })));
  return { w: W, h: H, a, body: b, title: `${l.label}${l.handle ? ': ' + l.handle : ''}` };
}

// ---------------------------------------------------------------- 9. Footer
export function footer({ config }, th) {
  const W = FULL, H = 210, a = new Anim(12);
  const cmd = 'git push origin main';
  let typed = tspan('$ ', th.accent, 700);
  [...cmd].forEach((ch, i) => (typed += `<tspan class="${a.c('type', 0.3 + i * 0.06)}">${esc(ch)}</tspan>`));
  let b = text(40, 60, typed, { size: 24, fill: th.text });
  b += text(40, 96, `Pushing to github.com/${esc(config.username)}`, { size: 17, fill: th.muted, cls: a.c('fade', 1.65) });

  const count = 48, pitch = (W - 80 + 6) / count, sq = pitch - 6, by = 116;
  let track = '';
  for (let i = 0; i < count; i++) track += rect(40 + i * pitch, by, sq, sq, th.levels[0], { rx: 3.5 });
  b += `<g class="${a.c('fade', 1.7)}">${track}</g>`;
  for (let i = 0; i < count; i++)
    b += rect(40 + i * pitch, by, sq, sq, th.levels[1 + Math.min(3, Math.floor((i / count) * 4))], { rx: 3.5, cls: a.c('pop', 1.9 + i * 0.045) });

  b += text(40, 182, 'Everything up-to-date', { size: 22, weight: 700, fill: th.accent, cls: a.c('rise', 4.25) });
  b += text(W - 40, 182, 'rebuilt daily by GitHub Actions', { size: 15, fill: th.muted, anchor: 'end', cls: a.c('fade', 4.45) });
  return { w: W, h: H, a, body: b, title: 'git push origin main. Everything up-to-date.' };
}
