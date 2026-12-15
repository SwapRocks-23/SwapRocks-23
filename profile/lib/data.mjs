import { existsSync, readFileSync } from 'node:fs';
import { rng } from './util.mjs';

/**
 * Load profile/data/github.json (written by fetch.mjs). If it isn't there, make
 * clearly-labelled sample data instead: cards that use it show "Sample data".
 */
export function loadData(file, config) {
  const raw = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const src = raw ?? sampleData(config.username);
  const exclude = new Set((config.languagesExclude ?? []).map((s) => s.toLowerCase()));

  // Language sizes summed over public repos.
  const sizes = new Map();
  for (const repo of src.repos) {
    if (exclude.has(repo.name.toLowerCase())) continue;
    for (const l of repo.languages) {
      const cur = sizes.get(l.name) ?? { name: l.name, color: l.color, size: 0 };
      cur.size += l.size;
      sizes.set(l.name, cur);
    }
  }
  const languages = [...sizes.values()].sort((a, b) => b.size - a.size);

  const days = [...new Map([...src.days, ...src.calendar].map((d) => [d.date, d])).values()].sort((a, b) =>
    a.date < b.date ? -1 : 1
  );

  return {
    sample: !raw,
    fetchedAt: src.fetchedAt,
    calendar: src.calendar,
    totals: src.totals,
    languages,
    contributionsLastYear: src.calendar.reduce((s, d) => s + d.count, 0),
    ...streaks(days),
  };
}

/** Current and longest run of days with at least one contribution. */
function streaks(days) {
  let longest = { length: 0, start: null, end: null };
  let run = null;
  for (const d of days) {
    if (d.count > 0) {
      run = run ? { ...run, end: d.date, length: run.length + 1 } : { start: d.date, end: d.date, length: 1 };
      if (run.length > longest.length) longest = run;
    } else run = null;
  }
  // Today doesn't break the streak until the day is over.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  const end = i >= 0 ? days[i].date : null;
  let len = 0;
  while (i >= 0 && days[i].count > 0) {
    len++;
    i--;
  }
  const current = len ? { length: len, start: days[i + 1].date, end } : { length: 0, start: null, end: null };
  return { current, longest };
}

const isoDay = (d) => d.toISOString().slice(0, 10);
const levelOf = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 8 ? 3 : 4);

/** Made-up but realistic-looking data, used only when nothing was fetched. */
function sampleData(username) {
  const r = rng('sample:' + username);
  const today = new Date(isoDay(new Date()) + 'T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // back to Sunday, like GitHub
  const calendar = [];
  for (let d = new Date(start); d <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const active = r() < (weekend ? 0.35 : 0.62);
    const count = active ? 1 + Math.floor(r() ** 2 * 12) : 0;
    calendar.push({ date: isoDay(d), count });
  }
  // A visible streak in the middle and a short current one.
  for (let i = 190; i < 214; i++) calendar[i].count ||= 2 + Math.floor(r() * 4);
  for (let i = calendar.length - 6; i < calendar.length; i++) calendar[i].count ||= 1 + Math.floor(r() * 3);
  calendar.forEach((d) => (d.level = levelOf(d.count)));

  return {
    fetchedAt: null,
    calendar,
    days: [],
    totals: { commits: 642, pullRequests: 38, issues: 21, stars: 12, repos: 8, followers: 3 },
    repos: [
      {
        name: 'sample',
        stars: 0,
        languages: [
          { name: 'JavaScript', color: '#f1e05a', size: 412000 },
          { name: 'Python', color: '#3572A5', size: 286000 },
          { name: 'TypeScript', color: '#3178c6', size: 98000 },
          { name: 'HTML', color: '#e34c26', size: 51000 },
          { name: 'CSS', color: '#563d7c', size: 30000 },
          { name: 'Shell', color: '#89e051', size: 8000 },
        ],
      },
    ],
  };
}
