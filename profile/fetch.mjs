// Reads your public GitHub data with the GraphQL API and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN (the GitHub Action passes its built-in token). Without one it does nothing.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const config = JSON.parse(readFileSync(new URL('config.json', root), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set, so no data was fetched. The cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) throw new Error(`GitHub API error (${res.status}): ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const flatDays = (cal) => cal.weeks.flatMap((w) => w.contributionDays);
const login = config.username;

// 1. Profile, totals and the last year's contribution calendar.
const main = await gql(
  `query($login: String!) {
    user(login: $login) {
      login name createdAt
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
      }
    }
  }`,
  { login }
);
const user = main.user;
if (!user) throw new Error(`No GitHub user called ${login}`);

const calendar = flatDays(user.contributionsCollection.contributionCalendar).map((d) => ({
  date: d.date,
  count: d.contributionCount,
  level: LEVEL[d.contributionLevel] ?? 0,
}));

// 2. Public repositories you own: stars and language sizes.
const repos = [];
let after = null;
let repoCount = 0;
do {
  const page = await gql(
    `query($login: String!, $after: String) {
      user(login: $login) {
        repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            name stargazerCount
            languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
          }
        }
      }
    }`,
    { login, after }
  );
  const r = page.user.repositories;
  repoCount = r.totalCount;
  for (const n of r.nodes)
    repos.push({
      name: n.name,
      stars: n.stargazerCount,
      languages: n.languages.edges.map((e) => ({ name: e.node.name, color: e.node.color, size: e.size })),
    });
  after = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (after);

// 3. Every year since the account was made: commits and daily counts (for the longest streak).
let commits = 0;
const days = [];
const now = new Date();
for (let y = new Date(user.createdAt).getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
  const from = new Date(Math.max(Date.UTC(y, 0, 1), Date.parse(user.createdAt)));
  const to = new Date(Math.min(Date.UTC(y, 11, 31, 23, 59, 59), now.getTime()));
  const year = await gql(
    `query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          contributionCalendar { weeks { contributionDays { date contributionCount } } }
        }
      }
    }`,
    { login, from: from.toISOString(), to: to.toISOString() }
  );
  const c = year.user.contributionsCollection;
  commits += c.totalCommitContributions;
  days.push(...flatDays(c.contributionCalendar).map((d) => ({ date: d.date, count: d.contributionCount })));
}

const data = {
  fetchedAt: now.toISOString(),
  login: user.login,
  name: user.name,
  createdAt: user.createdAt,
  totals: {
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repos.reduce((s, r) => s + r.stars, 0),
    repos: repoCount,
    followers: user.followers.totalCount,
  },
  calendar,
  days,
  repos,
};

mkdirSync(new URL('data/', root), { recursive: true });
writeFileSync(new URL('data/github.json', root), JSON.stringify(data, null, 2));
console.log(
  `Saved profile/data/github.json: ${commits} commits, ${data.totals.pullRequests} PRs, ` +
    `${data.totals.issues} issues, ${data.totals.stars} stars, ${repoCount} repos.`
);
