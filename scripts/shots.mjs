// صور شاشة للفحص فقط (تشتغل في GitHub Actions بكروم الموجود على السيرفر). ما تدخل التطبيق.
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'www');
const out = process.env.SHOTS || 'shots'; mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.m4a': 'audio/mp4', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
}).listen(8099);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
async function phone(w = 393, h = 852) {
  const pg = await browser.newPage();
  await pg.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  pg.on('pageerror', (e) => errs.push(String(e)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  pg.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  return pg;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function shot(pg, name) { await wait(900); const f = join(out, name + '.jpg'); await pg.screenshot({ path: f, type: 'jpeg', quality: 62 }); console.log('IMG ' + name + '.jpg'); console.log(readFileSync(f).toString('base64')); }
async function click(pg, sel) { await pg.waitForSelector(sel, { timeout: 8000 }); await pg.$eval(sel, (b) => b.click()); await wait(500); }
const U = 'http://localhost:8099/index.html';

// صفحة البداية
let pg = await phone(); await pg.goto(U, { waitUntil: 'networkidle0' }); await wait(1500); await shot(pg, '01-landing');
try { await pg.click('.acct-wrap [data-a=signup]'); await shot(pg, '01b-signup'); await pg.click('.acct-wrap [data-a=close]').catch(() => {}); } catch (e) { console.log('acct', e.message); }
try { await pg.evaluate(() => { const w = document.querySelector('.acct-wrap'); if (w) { w.classList.remove('on'); w.innerHTML = ''; } }); await shot(pg, '01c-landing-chip'); } catch (e) {}
// ادخل لاعب
await pg.goto(U + '?play&local', { waitUntil: 'networkidle0' }); await shot(pg, '02-join');
// المضيف: وضع تجربة ثم الشاشة الرئيسية (قائمة الألعاب)
await pg.goto(U + '?host&local', { waitUntil: 'networkidle0' }); await wait(800); await shot(pg, '03-lobby');
await click(pg, '[data-act=test]'); await wait(600);
await click(pg, '[data-act=start]'); await shot(pg, '04-home');
for (const m of ['emoji', 'pic', 'quiz', 'tf', 'order', 'proverb']) {
  await pg.evaluate(() => { const b = document.querySelector('[data-act=exit-menu]'); if (b) b.click(); });
  const has = await pg.$('[data-act=mode][data-id=' + m + ']');
  if (!has) { await click(pg, '[data-act=exit]'); await wait(300); await click(pg, '[data-act=exit-menu]'); }
  await click(pg, '[data-act=mode][data-id=' + m + ']'); await wait(5000); await shot(pg, '05-' + m);
  const w = await pg.evaluate(() => { const s = document.querySelector('.stage'); const r = s.getBoundingClientRect(); let worst = 0, who = ''; s.querySelectorAll('*').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width && (b.left < r.left - 2 || b.right > r.right + 2)) { const o = Math.max(r.left - b.left, b.right - r.right); if (o > worst) { worst = o; who = e.className || e.tagName; } } }); return worst ? who + ' ' + Math.round(worst) : 'ok'; });
  console.log('overflow', m, w);
  await click(pg, '[data-act=exit]'); if (m === 'emoji') await shot(pg, '06-exit-confirm');
  await click(pg, '[data-act=exit-menu]');
}
// شاشة التلفزيون بالعرض
const tv = await browser.newPage(); await tv.setViewport({ width: 1280, height: 720 });
await tv.goto(U + '?host&local', { waitUntil: 'networkidle0' }); await wait(500);
await tv.$eval('[data-act=test]', (b) => b.click()); await wait(400); await tv.$eval('[data-act=start]', (b) => b.click()); await shot(tv, '07-tv-menu');
await tv.$eval('[data-act=mode][data-id=emoji]', (b) => b.click()); await wait(5000); await shot(tv, '08-tv-emoji');
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await browser.close(); srv.close();
