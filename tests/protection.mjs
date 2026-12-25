import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer';
import middleware, { config } from '../middleware.js';

// Run after a build: node tests/protection.mjs (it serves dist/ itself).
// Set SHOTS=<folder> to also save screenshots.
const list = JSON.parse(readFileSync('src/data/protected-designs.json', 'utf8'));
const templates = JSON.parse(readFileSync('src/data/templates.json', 'utf8'));
const hasPage = ({ id }) => existsSync(`public/${id}/index.html`);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp4: 'video/mp4', mp3: 'audio/mpeg', m4a: 'audio/mp4', woff2: 'font/woff2', txt: 'text/plain' };
const matchers = config.matcher.map((pattern) => new RegExp(`^${pattern}$`));

/** Serves dist/ the way Vercel does (behind the middleware) or the way GitHub Pages does (without it). */
const serve = (guarded) => new Promise((resolve) => {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (guarded && matchers.some((pattern) => pattern.test(url.pathname))) {
      const answer = middleware(new Request(url, { headers: request.headers }));
      if (answer) return response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
    }
    let file = path.join('dist', decodeURIComponent(url.pathname));
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    if (!existsSync(file) || statSync(file).isDirectory()) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': types[path.extname(file).slice(1)] ?? 'application/octet-stream', 'content-length': statSync(file).size });
    createReadStream(file).on('error', () => response.end()).pipe(response);
  }).listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
});
const [vercel, pages] = await Promise.all([serve(true), serve(false)]);
const browser = await puppeteer.launch({ headless: true });

const open = async (origin, target) => {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('response', (response) => { if (response.status() === 403) problems.push(`refused ${response.url()}`); });
  await page.setViewport({ width: 390, height: 844 });
  await page.setRequestInterception(true);
  page.on('request', (request) => request.url().startsWith(origin) || /^(data|blob):/.test(request.url()) ? request.continue() : request.abort());
  await page.goto(`${origin}/${target}`, { waitUntil: 'load' });
  return { page, problems };
};
/** The design inside the open preview. */
const previewFrame = async (page) => (await page.waitForSelector('dialog.preview iframe.is-loaded', { timeout: 20000 })).contentFrame();
/** True when the page cancelled the event, i.e. the browser's own menu or drag never starts. */
const blocked = (frame, selector, type) => frame.$eval(selector, (element, name) => {
  element.scrollIntoView({ block: 'center' });
  const { left, top, width, height } = element.getBoundingClientRect();
  const Kind = name === 'dragstart' ? DragEvent : MouseEvent;
  return !element.dispatchEvent(new Kind(name, { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }));
}, type);

try {
  // Requests from outside the site get no design files.
  const status = async (target, headers = {}) => (await fetch(`${vercel.origin}/${target}`, { redirect: 'manual', headers })).status;
  assert.equal(await status('winter-palace/'), 307);
  assert.equal(await status('winter-palace'), 307);
  assert.equal(await status('winter-palace/index.html'), 307);
  assert.equal(await status('winter-palace/assets/palace.jpg'), 403);
  assert.equal(await status('winter-palace/main.js', { referer: 'https://example.com/' }), 403);
  assert.equal(await status('winter-palace/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' }), 307);
  assert.equal(await status('assets/video_invitation_4.mp4', { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' }), 307);
  assert.equal(await status('winter-palace/', { referer: `${vercel.origin}/` }), 200, 'browsers without Sec-Fetch-* still see the preview');
  assert.equal(await status('eleganza/'), 200);

  const queue = templates.filter(hasPage);
  const errors = [];
  const check = async (template) => {
    const { id, isVideo } = template;
    // Alternate hosts, so both ways of closing the direct link are covered.
    const { origin } = queue.length % 2 ? vercel : pages;
    const { page, problems } = await open(origin, `${id}/`);
    if (!list[id]) {
      assert.equal(new URL(page.url()).pathname, `/${id}/`);
      assert.equal(await page.$('meta[name="ajwaa-design"], #ajwaa-watermark'), null, id);
    } else {
      // A direct link lands on the gallery with this design open.
      await page.waitForFunction(() => document.querySelector('dialog.preview')?.open, { timeout: 20000 });
      assert.equal(new URL(page.url()).pathname, '/', id);
      assert.equal(await page.$eval('#preview-title', (title) => title.textContent), template.title);
      if (!isVideo) {
        const frame = await previewFrame(page);
        assert.equal(await frame.$eval('meta[name="ajwaa-design"]', (meta) => meta.content), list[id].fingerprint);
        assert.equal(await frame.$eval('#ajwaa-watermark', (layer) => getComputedStyle(layer).pointerEvents), 'none');
        assert.equal(await frame.evaluate(() => {
          const image = document.body.appendChild(new Image(80, 80));
          image.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483646';
          const send = (Kind, type) => image.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
          return !send(MouseEvent, 'contextmenu') && !send(DragEvent, 'dragstart');
        }), true, `${id}: artwork can be saved or dragged`);
        assert.equal(await page.$('a.preview__full'), null, `${id}: links straight to its page`);
      }
    }
    await page.close();
    errors.push(...problems.map((problem) => `${id}: ${problem}`));
  };
  const total = queue.length;
  await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) await check(queue.shift()); }));
  assert.deepEqual(errors, []);

  // Full screen stays inside the page; Escape leaves it, then closes the preview.
  const winter = await open(vercel.origin, '?design=winter-palace');
  const frame = await previewFrame(winter.page);
  await winter.page.click('button.preview__full');
  await winter.page.waitForFunction(() => document.querySelector('.preview__phone').getBoundingClientRect().width === innerWidth);
  await frame.click('#open');
  await frame.waitForFunction(() => !document.querySelector('#main').inert, { timeout: 15000 });
  if (process.env.SHOTS) {
    await frame.waitForFunction(() => !document.querySelector('#intro'), { timeout: 15000 });
    await winter.page.screenshot({ path: `${process.env.SHOTS}/full-screen.png` });
  }
  // Guests can still paste into a reply form.
  assert.equal(await blocked(frame, 'input[name=name]', 'contextmenu'), false);
  assert.equal(await blocked(frame, '.place img', 'contextmenu'), true);
  await winter.page.focus('.preview__close');
  await winter.page.keyboard.press('Escape');
  await winter.page.waitForFunction(() => !document.querySelector('.preview--full'));
  assert.equal(await winter.page.$eval('dialog.preview', (dialog) => dialog.open), true);
  await winter.page.keyboard.press('Escape');
  await winter.page.waitForFunction(() => !document.querySelector('dialog.preview').open);
  assert.equal(new URL(winter.page.url()).search, '');
  assert.deepEqual(winter.problems, []);

  // The gallery guards protected thumbnails only, and links to the copyright page.
  const { page } = await open(vercel.origin, '');
  for (const id of ['winter-palace', 'eleganza']) {
    assert.equal(await blocked(page, `#designs-panel img[src*="${id}"]`, 'contextmenu'), id in list, id);
  }
  assert.ok(await page.$('footer a[href$="copyright/"]'), 'the footer links to the copyright page');
  assert.ok(await page.$('meta[name="copyright"]'));
  const copyright = await open(vercel.origin, 'copyright/');
  const listed = await copyright.page.$$eval('.designs code', (codes) => codes.map((code) => code.textContent).sort());
  assert.deepEqual(listed, Object.values(list).map(({ fingerprint }) => fingerprint).sort());
  if (process.env.SHOTS) await copyright.page.screenshot({ path: `${process.env.SHOTS}/copyright.png` });

  // AI training crawlers are turned away; search engines are not.
  const robots = await (await fetch(`${vercel.origin}/robots.txt`)).text();
  assert.match(robots, /User-agent: GPTBot[\s\S]*Disallow: \/\r?\n\r?\nUser-agent: \*\r?\nAllow: \//);
  console.log(`PASS ${total} design pages: direct links, preview, full screen, reply form, gallery and copyright page`);
} finally {
  await browser.close();
  for (const { server } of [vercel, pages]) { server.closeAllConnections(); server.close(); }
}
