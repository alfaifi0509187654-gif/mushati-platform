/* اختبار المكتبة: اختيار 100 سؤال ثابت، الاعتماد قبل النشر، التحكم بالنشر، الطباعة بالقالب الموحد */
const assert = require('assert'), path = require('path'), fs = require('fs'), http = require('http');
const L = require('../mx-library.js'); const root = path.join(__dirname, '..');
function load() { const all = []; [['chapter1-question-bank.json', 'b1'], ['chapter2-question-bank.json', 'b2'], ['chapter3-4-source-questions.json', 'b34'], ['tahsili-question-bank.json', 'tah']].forEach(f => all.push(...L.normalize(f[0], f[1], JSON.parse(fs.readFileSync(path.join(root, f[0]), 'utf8'))))); return L.dedupe(all.filter(L.valid)); }
const pool = load(); assert(pool.length >= 150, 'البنك أصغر من المتوقع: ' + pool.length);
const a = L.pickReview(pool), b = L.pickReview(pool.slice().reverse().sort((x, y) => x.id < y.id ? -1 : 1));
assert.strictEqual(a.length, 100); assert.strictEqual(new Set(a.map(q => q.q)).size, 100, 'أسئلة مكررة');
assert.deepStrictEqual(a.map(q => q.id), L.pickReview(pool).map(q => q.id), 'الاختيار غير ثابت');
a.forEach(q => { assert(q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length); });
const cnt = {}; a.forEach(q => cnt[q.ch] = (cnt[q.ch] || 0) + 1); assert([1, 2, 3, 4].every(c => cnt[c] > 0), 'باب بلا أسئلة: ' + JSON.stringify(cnt));
// لا أسئلة مكررة أو متقاربة جداً في المراجعة
const T = a.map(q => q.q); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { if (a[i].ch !== a[j].ch) continue; const A = new Set(T[i].split(/\s+/)), B = new Set(T[j].split(/\s+/)); let n = 0; A.forEach(w => B.has(w) && n++); assert(n / (A.size + B.size - n) < 0.92, 'تشابه شديد: ' + T[i] + ' || ' + T[j]); }
const sh = L.sheets(pool); assert(sh.every(s => s.qs.length <= 20 && s.qs.length > 0));
const sm = L.summary(pool); assert([1, 2, 3, 4].every(c => sm[c].length > 0));
console.log('✅ library (pure)', JSON.stringify(cnt));
const { chromium } = require('playwright');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': f.endsWith('.json') ? 'application/json' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/octet-stream' }); r.end(d); } }); }).listen(0);
  const port = srv.address().port, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { sessionStorage.setItem('mashati_auth', 't'); if (!localStorage.getItem('mashati_v1')) localStorage.setItem('mashati_v1', JSON.stringify({ classes: { c1: [] }, labProfile: { teacher: 'معلم', principal: 'مدير', school: 'مدرسة' } })); window.__rpc = []; });
  await p.goto('http://localhost:' + port + '/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.cdCloudRpc = function (fn, body) { window.__rpc.push({ fn, body }); return Promise.resolve({ ok: true }); }; });
  await p.evaluate(() => mxLibrary.open('rev')); await p.waitForSelector('[data-mxlib] [data-swap]', { timeout: 8000 });
  assert.strictEqual(await p.locator('[data-mxlib] [data-swap]').count(), 100, 'يجب 100 سؤال');
  assert.strictEqual(await p.locator('[data-mxlib] [data-prev]').count(), 0, 'النشر يجب أن يكون مقفلاً قبل الاعتماد');
  const ids = await p.evaluate(() => state.mxLibrary.review.items.map(q => q.id));
  p.once('dialog', d => d.accept()); await p.click('[data-mxlib] [data-approve]'); await p.waitForTimeout(300);
  assert.strictEqual(await p.evaluate(() => state.mxLibrary.review.status), 'approved');
  await p.check('[data-mxlib] [data-prev]'); await p.click('[data-mxlib] [data-publish]'); await p.waitForTimeout(500);
  let rpc = await p.evaluate(() => window.__rpc); assert.strictEqual(rpc.length, 1); assert.strictEqual(rpc[0].fn, 'mx_t_library_publish');
  assert.strictEqual(rpc[0].body.p_payload.review.items.length, 100); assert.strictEqual(rpc[0].body.p_payload.worksheets.length, 0, 'لا ورقة منشورة بلا اختيار');
  // بعد الاعتماد: مقفلة بلا أزرار استبدال، وتبقى ثابتة
  assert.strictEqual(await p.locator('[data-mxlib] [data-swap]').count(), 0, 'يجب قفل الاستبدال بعد الاعتماد');
  const ids2 = await p.evaluate(() => state.mxLibrary.review.items.map(q => q.id)); assert.deepStrictEqual(ids, ids2);
  // أوراق العمل: نشر ورقة واحدة فقط
  await p.click('[data-mxlib] [data-tab="ws"]'); await p.waitForTimeout(200);
  await p.locator('[data-mxlib] [data-psheet]').first().check(); await p.click('[data-mxlib] [data-publish]'); await p.waitForTimeout(500);
  rpc = await p.evaluate(() => window.__rpc); const pl = rpc[1].body.p_payload; assert.strictEqual(pl.worksheets.length, 1); assert(pl.review && pl.review.items.length === 100, 'المراجعة المعتمدة والمنشورة تبقى منشورة');
  // الثبات بعد إعادة التحميل
  await p.reload(); await p.waitForTimeout(2000); await p.evaluate(() => mxLibrary.open('rev')); await p.waitForSelector('[data-mxlib] [data-try]');
  assert.deepStrictEqual(await p.evaluate(() => state.mxLibrary.review.items.map(q => q.id)), ids2, 'المراجعة تغيّرت بعد إعادة التحميل');
  // طباعة بالقالب الموحد
  const pr = await p.evaluate(() => { var w = printWin(); w.document.open(); w.document.write('<html><head><title>x</title></head><body><div class="pg">محتوى</div></body></html>'); w.document.close(); try { w.print(); } catch (e) {} return w.document.querySelectorAll('.mxrt-hd').length; });
  assert.strictEqual(pr, 1);
  // صفحة المكتبة المستقلة في القائمة الجانبية + PDF منظّم
  await p.evaluate(() => { document.querySelectorAll('[data-mxlib]').forEach(x => x.remove()); navigate('library'); });
  await p.waitForSelector('#mxLibPage [data-pdf]', { timeout: 8000 });
  assert.ok(await p.evaluate(() => !!document.querySelector('.nav-btn[data-page="library"]')), 'زر المكتبة مفقود من القائمة');
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('#mxLibPage [data-lb]').length), 3);
  const html = await p.evaluate(async () => { await mxLibrary.load(); var cap = ''; var orig = window.printWin; window.printWin = function () { return { document: { open() {}, write(h) { cap += h; }, close() {}, querySelectorAll() { return []; } }, print() {} }; }; mxLibrary.printReviewPdf(); await new Promise(r => setTimeout(r, 600)); window.printWin = orig; return cap; });
  assert.ok(html.includes('نموذج الإجابة') && html.includes('class="toc"') && (html.match(/class="q"/g) || []).length === 100, 'PDF غير مكتمل');
  // عرض الطالب: يظهر فقط ما نُشر، وتعمل المراجعة والحل
  const st = await p.evaluate(async () => { await mxLibrary.load(); var qs = state.mxLibrary.review.items.slice(0, 3); var P = { worksheets: [{ id: 'w1', ch: 1, title: 'ورقة عمل — الباب الأول (الجزء 1)', qs: qs }], summary: { 1: [{ l: '1', t: 'نقطة تجريبية' }] }, review: { title: 'مراجعة', items: qs } };
    var d = document.createElement('div'); d.id = 'stuT'; d.innerHTML = mxLibrary.studentHtml(P); document.body.appendChild(d); mxLibrary.studentWire(d, P);
    var empty = mxLibrary.studentHtml({}); var hh=d.innerHTML; d.innerHTML=''; d.innerHTML=hh; d.querySelector('[data-sl="rv"]').click(); await new Promise(r => setTimeout(r, 300));
    return { empty: /لم ينشر/.test(empty), cards: d.querySelectorAll('article').length, quiz: !!document.querySelector('[data-mxlib] [data-m="practice"]') }; });
  assert.deepStrictEqual(st, { empty: true, cards: 3, quiz: true }, JSON.stringify(st));
  // وضع الطالب الحقيقي: html.mx-mode يخفي كل عناصر body عدا #mxRoot — يجب أن تبقى نافذة المراجعة ظاهرة
  await p.evaluate(() => { document.querySelectorAll('[data-mxlib]').forEach(x => x.remove()); document.documentElement.classList.add('mx-mode'); });
  const vis = await p.evaluate(async () => { mxLibrary.studentWire(document, { review: { title: 'م', items: state.mxLibrary.review.items.slice(0, 3) } }); mxLibrary.studentAct('rv'); await new Promise(r => setTimeout(r, 300)); var o = document.querySelector('[data-mxlib]'); return o && getComputedStyle(o).display; });
  assert.strictEqual(vis, 'flex', 'نافذة المراجعة مخفية في وضع الطالب');
  assert.deepStrictEqual(errs.filter(e => !/fonts|net::|ERR_/.test(e)), [], errs.join('|'));
  console.log('✅ library (browser)'); await b.close(); srv.close();
})().catch(e => { console.error('❌', e.message); process.exit(1); });
