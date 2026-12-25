import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer';

// Run against a local production preview: node tests/protection.mjs
const origin = 'http://127.0.0.1:4173';
const list = JSON.parse(readFileSync('src/data/protected-designs.json', 'utf8'));
const templates = JSON.parse(readFileSync('src/data/templates.json', 'utf8'));
const pages = templates.filter(({ id }) => existsSync(`public/${id}/index.html`));

/** True when the page cancelled the event, i.e. the browser's own menu or drag never starts. */
const blocked = (page, selector, type) => page.$eval(selector, (element, name) => {
  element.scrollIntoView({ block: 'center' });
  const { left, top, width, height } = element.getBoundingClientRect();
  const Kind = name === 'dragstart' ? DragEvent : MouseEvent;
  return !element.dispatchEvent(new Kind(name, { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }));
}, type);

const browser = await puppeteer.launch({ headless: true });
const open = async (path) => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width: 390, height: 844 });
  await page.setRequestInterception(true);
  page.on('request', (request) => request.url().startsWith(origin) || request.url().startsWith('data:') ? request.continue() : request.abort());
  await page.goto(`${origin}/${path}`, { waitUntil: 'load' });
  return { page, errors };
};

try {
  // Every protected page is watermarked and fingerprinted; the rest carry no Ajwaa claim.
  const check = async ({ id }) => {
    const { page, errors } = await open(`${id}/`);
    const state = await page.evaluate(() => ({
      fingerprint: document.querySelector('meta[name="ajwaa-design"]')?.content,
      watermark: Boolean(document.getElementById('ajwaa-watermark')),
      clickThrough: getComputedStyle(document.getElementById('ajwaa-watermark') ?? document.body).pointerEvents === 'none',
    }));
    if (list[id]) {
      assert.deepEqual(state, { fingerprint: list[id].fingerprint, watermark: true, clickThrough: true }, id);
      assert.equal((await fetch(`${origin}/watermark.svg`)).status, 200);
      assert.equal(await page.evaluate(() => {
        const image = document.body.appendChild(new Image(80, 80));
        image.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483646';
        const send = (Kind, type) => image.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
        return !send(MouseEvent, 'contextmenu') && !send(DragEvent, 'dragstart');
      }), true, `${id}: artwork can be saved or dragged`);
    } else assert.deepEqual([state.fingerprint, state.watermark], [undefined, false], id);
    await page.close();
    return errors.map((error) => `${id}: ${error}`);
  };
  const queue = [...pages];
  const pageErrors = [];
  await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) pageErrors.push(...await check(queue.shift())); }));
  if (pageErrors.length) console.log(`Script errors on design pages:\n  ${pageErrors.join('\n  ')}`);

  // Guests can still paste into a reply form.
  const winter = await open('winter-palace/');
  await winter.page.click('#open');
  await winter.page.waitForFunction(() => !document.querySelector('#main').inert, { timeout: 15000 });
  assert.equal(await blocked(winter.page, 'input[name=name]', 'contextmenu'), false);
  assert.equal(await blocked(winter.page, '.place img', 'contextmenu'), true);
  assert.deepEqual(winter.errors, []);

  // The gallery guards protected thumbnails only, and lists them on the copyright page.
  const { page } = await open('');
  for (const id of ['winter-palace', 'eleganza']) {
    assert.equal(await blocked(page, `#designs-panel img[src*="${id}"]`, 'contextmenu'), id in list, id);
  }
  const copyright = await open('copyright/');
  const listed = await copyright.page.$$eval('.designs code', (codes) => codes.map((code) => code.textContent).sort());
  assert.deepEqual(listed, Object.values(list).map(({ fingerprint }) => fingerprint).sort());
  console.log(`PASS ${pages.length} design pages (${pages.filter(({ id }) => list[id]).length} protected), reply form, gallery and copyright page`);
} finally { await browser.close(); }
