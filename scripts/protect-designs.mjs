/**
 * Marks Ajwaa's own designs as protected.
 *
 *   npm run protect              refresh every design in src/data/protected-designs.json
 *   npm run protect -- <id> …    add designs to that list first
 *
 * Only add designs Ajwaa made or holds the rights to: each one gets an Ajwaa
 * copyright notice and is listed on the public copyright page.
 *
 * For each design this writes a block into its <head> (copyright notice, its own
 * fingerprint, and protect.js), then rebuilds public/copyright/index.html and the
 * list of guarded paths in middleware.js.
 * Run `npm run thumbs` afterwards to watermark the thumbnails. Safe to re-run.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const listFile = path.join(root, 'src/data/protected-designs.json');
const templates = JSON.parse(readFileSync(path.join(root, 'src/data/templates.json'), 'utf8'));
const list = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {};

for (const id of process.argv.slice(2)) {
  const template = templates.find((entry) => entry.id === id);
  if (!template) throw new Error(`"${id}" is not in src/data/templates.json`);
  if (list[id]) continue;
  // The date the design first entered this repository, which git can back up.
  const source = template.isVideo ? `public/${template.image}` : `public/${id}`;
  const dates = execFileSync('git', ['log', '--format=%as', '--', source], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  list[id] = { fingerprint: `ajw-${randomBytes(8).toString('hex')}`, since: dates.at(-1) || new Date().toISOString().slice(0, 10) };
}
writeFileSync(listFile, `${JSON.stringify(list, null, 2)}\n`);

const block = /[ \t]*<!-- ajwaa:protect[\s\S]*?<!-- \/ajwaa:protect -->\r?\n/;
for (const [id, { fingerprint }] of Object.entries(list)) {
  const page = path.join(root, 'public', id, 'index.html');
  if (!existsSync(page)) continue; // a video on its own, with no page
  const html = readFileSync(page, 'utf8').replace(block, '');
  const newline = html.includes('\r\n') ? '\r\n' : '\n';
  const lines = [
    '<!-- ajwaa:protect (delete this block from a customer\'s finished invitation) -->',
    '<meta name="copyright" content="© Ajwaa. All rights reserved.">',
    '<meta name="tdm-reservation" content="1">',
    `<meta name="ajwaa-design" content="${fingerprint}">`,
    '<script src="../protect.js"></script>',
    '<!-- /ajwaa:protect -->',
  ];
  if (!/<\/head>/i.test(html)) throw new Error(`${id}: no </head>`);
  writeFileSync(page, html.replace(/[ \t]*<\/head>/i, (end) => lines.join(newline) + newline + end));
}

const videos = Object.fromEntries(templates.filter(({ id, isVideo }) => list[id] && isVideo).map(({ id, image }) => [`/${image}`, id]));
const folders = Object.keys(list).filter((id) => existsSync(path.join(root, 'public', id))).map((id) => `/${id}(.*)`);
const middlewareFile = path.join(root, 'middleware.js');
writeFileSync(middlewareFile, readFileSync(middlewareFile, 'utf8').replace(/(\/\/ <protected>\r?\n)[\s\S]*?(\/\/ <\/protected>)/, (_, start, end) =>
  `${start}export const config = { matcher: ${JSON.stringify([...folders, ...Object.keys(videos)], null, 2)} };\nconst videos = ${JSON.stringify(videos, null, 2)};\n${end}`));

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const report = (message) => `https://wa.me/201042353785?text=${encodeURIComponent(message)}`;
const rows = templates.filter(({ id }) => list[id]).map(({ id, title }) =>
  `      <li><span>${escape(title)}</span><code>${list[id].fingerprint}</code></li>`).join('\n');
writeFileSync(path.join(root, 'public/copyright/index.html'), `<!doctype html>
<!-- Built by scripts/protect-designs.mjs: edit the text there. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Copyright | Ajwaa</title>
<meta name="description" content="The Ajwaa designs protected by copyright, and how to report a copy.">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<style>
  body { margin: 0; background: #faf9f7; color: #2c2b29; font: 400 1rem/1.7 system-ui, "Segoe UI", Tahoma, sans-serif; }
  main { max-width: 42rem; margin: auto; padding: 3rem 1.25rem 4rem; }
  h1, h2 { font-family: "Playfair Display", Georgia, serif; font-weight: 500; line-height: 1.25; }
  h1 { font-size: 2.25rem; margin: 2rem 0 1rem; }
  h2 { font-size: 1.4rem; margin: 2.5rem 0 .5rem; }
  a { color: #7a5c33; text-underline-offset: 4px; }
  section[lang=ar] { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #2c2b2920; }
  .designs { list-style: none; margin: 1rem 0 0; padding: 0; }
  .designs li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 1rem; padding: .5rem 0; border-top: 1px solid #2c2b2914; }
  .designs code { font-size: .8rem; color: #2c2b29a6; }
</style>
</head>
<body>
<main>
  <a href="../">← Back to Ajwaa</a>
  <h1>Copyright</h1>
  <p>The designs listed on this page belong to Ajwaa: their artwork, layout, animation and code. Please don’t copy, download, rebuild or resell them, in whole or in part, without our written permission. That includes using automated or AI tools to recreate them.</p>
  <p>Each design carries its own fingerprint, shown beside its name, so a copy can be traced back to the original.</p>
  <p>We also ask crawlers not to collect this site’s content for training AI.</p>
  <h2>Report a copy, or your own work</h2>
  <p>If you find one of these designs somewhere else, or believe something on our site belongs to you, <a href="${report('Hello Ajwaa, I would like to report a copyright issue.')}">message us on WhatsApp</a>. Please include:</p>
  <ol>
    <li>The exact link where it appears.</li>
    <li>What was copied, with a screenshot if you can.</li>
    <li>For your own work: a link or file showing the original.</li>
    <li>Your name and the best way to reach you.</li>
  </ol>
  <section lang="ar" dir="rtl">
    <h2>حقوق الملكية</h2>
    <p>التصميمات المذكورة في هذه الصفحة ملك لأجواء: الرسومات والتنسيق والحركة والكود. يُرجى عدم نسخها أو تحميلها أو إعادة بنائها أو بيعها، كليًا أو جزئيًا، دون إذن كتابي منّا، ويشمل ذلك استخدام أدوات آلية أو أدوات ذكاء اصطناعي لتقليدها.</p>
    <p>لكل تصميم بصمة خاصة تظهر بجانب اسمه، لنتمكن من إرجاع أي نسخة إلى أصلها. ونطلب من برامج الزحف عدم جمع محتوى الموقع لتدريب الذكاء الاصطناعي.</p>
    <h2>الإبلاغ عن نسخة، أو عن عمل يخصّك</h2>
    <p>إذا وجدت أحد هذه التصميمات في مكان آخر، أو رأيت أن شيئًا في موقعنا يخصّك، <a href="${report('مرحبًا أجواء، أود الإبلاغ عن مشكلة حقوق ملكية.')}">راسلنا على واتساب</a>، واذكر في رسالتك:</p>
    <ol>
      <li>الرابط الذي يظهر فيه المحتوى.</li>
      <li>ما الذي تم نسخه، مع صورة للشاشة إن أمكن.</li>
      <li>إذا كان العمل يخصّك: رابط أو ملف يوضح الأصل.</li>
      <li>اسمك وأفضل طريقة للتواصل معك.</li>
    </ol>
  </section>
  <h2>Protected designs</h2>
  <ul class="designs">
${rows}
  </ul>
</main>
</body>
</html>
`);
console.log(`${Object.keys(list).length} designs protected`);
