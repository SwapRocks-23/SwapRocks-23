// Local preview: shows README.md's cards in light and dark side by side, at GitHub's
// README width (about 830 px), and serves it at http://localhost:4173/
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.PORT) || 4173;

function page() {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  // Each <picture> becomes a plain <img> of one theme, so both themes show on one page.
  const themed = (theme) =>
    readme.replace(
      /<picture><source media="\(prefers-color-scheme: dark\)" srcset="([^"]+)"><img src="([^"]+)"([^>]*)><\/picture>/g,
      (_, dark, light, rest) => `<img src="/${theme === 'dark' ? dark : light}"${rest}>`
    );
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile README preview</title>
<style>
  body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
  .bar{padding:10px 16px;background:#24292f;color:#fff;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
  .bar label{cursor:pointer}
  .wrap{display:flex;flex-wrap:wrap}
  .side{flex:1 1 900px;padding:24px 0}
  .side h2{font-size:13px;font-weight:600;margin:0 auto 12px;width:830px;max-width:calc(100% - 32px);opacity:.7}
  .light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#e6edf3}
  /* GitHub's README column: ~830px wide, images keep their width="" percentages. */
  .readme{width:830px;max-width:calc(100% - 32px);margin:0 auto}
  .readme img{max-width:100%;box-sizing:content-box}
  .readme a{color:inherit}
  .still img{animation:none}
</style></head>
<body>
<div class="bar"><strong>Profile README preview</strong>
  <span>Cards loop every 10 to 14 s. Reload the page to restart them.</span></div>
<div class="wrap">
  <section class="side light"><h2>Light mode</h2><div class="readme">${themed('light')}</div></section>
  <section class="side dark"><h2>Dark mode</h2><div class="readme">${themed('dark')}</div></section>
</div>
</body></html>`;
}

const types = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' });
    return res.end(page());
  }
  const file = normalize(join(root, url));
  if (!file.startsWith(join(root, 'profile')) || !existsSync(file) || !types[extname(file)]) {
    res.writeHead(404);
    return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' });
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}/`));
