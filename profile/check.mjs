// Checks every card: valid SVG (it must parse and draw), and nothing GitHub would block.
// Also saves a PNG of each finished card to profile/data/check/ so you can look at them.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = fileURLToPath(new URL('cards/', import.meta.url));
const out = fileURLToPath(new URL('data/check/', import.meta.url));
mkdirSync(out, { recursive: true });

const rules = [
  [/<script/i, 'has a <script>'],
  [/\son[a-z]+\s*=/i, 'has an event handler (onclick etc.)'],
  [/(?:xlink:)?href\s*=\s*"(?!#)/i, 'links to an outside file'],
  [/url\((?!#|data:)/i, 'loads an outside url()'],
  [/<foreignObject/i, 'uses foreignObject'],
  [/:hover/i, 'uses :hover'],
];

let failed = 0;
const files = readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
for (const f of files) {
  const svg = readFileSync(dir + f, 'utf8');
  const problems = rules.filter(([re]) => re.test(svg)).map(([, msg]) => msg);
  if (!/<title[^>]*>[^<]+<\/title>/.test(svg)) problems.push('has no <title>');
  if (!/prefers-reduced-motion/.test(svg)) problems.push('has no reduced-motion rule');
  try {
    await sharp(Buffer.from(svg)).png().toFile(out + f.replace('.svg', '.png'));
  } catch (e) {
    problems.push('is not valid SVG: ' + e.message.split('\n')[0]);
  }
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${f.padEnd(34)} ${(svg.length / 1024).toFixed(0).padStart(4)} KB ${problems.join('; ')}`);
}
console.log(failed ? `\n${failed} of ${files.length} cards have problems.` : `\nAll ${files.length} cards are valid.`);
process.exit(failed ? 1 : 0);
