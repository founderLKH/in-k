// The whole site on this computer. Nothing from outside is needed, so the checks give the same answer every time.
// In pages, addresses of the live site and of the font service are pointed back here while they are handed out; the files themselves are not changed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(process.env.SITE_DIR || fileURLToPath(new URL('..', import.meta.url)));
export const BASE = '/in-k/', LIVE = 'https://founderlkh.github.io/in-k/';
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', xml: 'application/xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', pdf: 'application/pdf' };

// iphone: hide the prefetch links from the browser and say it does not know them, as Safari does; the page's own fallback must then do the work
export async function start({ port = 0, iphone = false } = {}) {
  const seen = [], ready = new Map(); let home = '';
  const server = http.createServer((q, s) => {
    const url = decodeURIComponent(q.url.split('?')[0]); seen.push(url);
    if (url.startsWith('/_fonts/')) { s.writeHead(200, { 'content-type': 'text/css', 'cache-control': 'private, max-age=86400' }); return s.end('/* the checks do not need the fonts */'); }
    let file = url.startsWith(BASE) ? path.normalize(path.join(ROOT, url.slice(BASE.length))) : ''; if (file && url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { s.writeHead(404, { 'content-type': 'text/plain' }); return s.end('not found'); }
    const kind = path.extname(file).slice(1), type = TYPE[kind] || 'application/octet-stream', head = { 'content-type': type, 'cache-control': 'max-age=600' };   // GitHub also keeps files for 10 minutes
    if (!/^(text|application\/(json|xml|manifest))/.test(type)) { s.writeHead(200, head); return s.end(fs.readFileSync(file)); }
    const id = file + fs.statSync(file).mtimeMs;
    if (!ready.has(id)) { let t = fs.readFileSync(file); if (kind === 'html') t = Buffer.from(String(t).replaceAll(LIVE, home + BASE).replaceAll('https://fonts.googleapis.com/', home + '/_fonts/').replace(iphone ? /rel="prefetch"|rel=prefetch\]|supports\('prefetch'\)/g : /$^/, x => ({ 'rel="prefetch"': 'rel="later"', 'rel=prefetch]': 'rel=later]' })[x] || 'supports(\'later\')')); ready.set(id, zlib.gzipSync(t)); }
    s.writeHead(200, { ...head, 'content-encoding': 'gzip', vary: 'Accept-Encoding' }); s.end(ready.get(id));
  });
  server.on('clientError', (e, socket) => socket.destroy());                       // a closed tab is not a fault
  await new Promise(ok => server.listen(port, '127.0.0.1', ok)); home = `http://127.0.0.1:${server.address().port}`;
  return { site: home + BASE, seen, stop: () => new Promise(ok => { server.close(ok); server.closeAllConnections(); }) };
}
export const chromeArgs = ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'];

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await start({ port: +process.env.PORT || 8080 })).site);
