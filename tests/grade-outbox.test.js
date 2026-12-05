/* اختبار منطق طابور الدرجات بلا متصفح: التنظيف وعزل الدرجة التالفة.
   يستخرج الدوال من index.html نفسه، فيفشل إن تغيّرت أو انكسرت. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf('function mxCleanStr'), b = html.indexOf('/* مؤشر ظاهر');
assert(a > 0 && b > a, 'لم أجد دوال الطابور في index.html');
const code = html.slice(a, b);
const ls = {}; let calls = 0, sent = [];
const load = (k, d) => { try { return JSON.parse(ls[k] || 'null') || d; } catch (e) { return d; } };
const store = (k, v) => { ls[k] = JSON.stringify(v); return true; };
const X = { isOn: () => true, syncRoster: () => Promise.resolve(), rpc: (fn, a) => {
  calls++; const ev = a.p_events;
  if (ev.some(e => e.poison)) return Promise.reject(new Error('invalid input syntax for type json'));
  if (global.offline) return Promise.reject(new TypeError('Failed to fetch'));
  sent = sent.concat(ev.map(e => e.id)); return Promise.resolve({ ok: true }); } };
const f = new Function('X', 'load', 'store', 'Promise', code + ';return {sendIso,mxCleanSurrogates,mxCleanStr};');
const R = f(X, load, store, Promise);

(async () => {
  // 1) التنظيف
  assert.strictEqual(R.mxCleanStr('x😀y\uDC00\uDC00z\u0000w\uD800'), 'x😀yzw');
  assert.deepStrictEqual(R.mxCleanSurrogates({ ['a\uD800']: ['\uDC00ok', { v: 'q\u0000' }] }), { a: ['ok', { v: 'q' }] });
  // 2) درجة تالفة واحدة بين 150 لا تمنع الباقي
  const list = []; for (let i = 0; i < 150; i++) list.push({ id: i, poison: i === 77 });
  const r = await R.sendIso(list);
  assert.deepStrictEqual(r.bad.map(e => e.id), [77]);
  assert.strictEqual(sent.length, 149);
  // 3) انقطاع الشبكة لا يُحجز كدرجة تالفة: يُرمى الخطأ ليُعاد لاحقًا
  global.offline = true;
  let threw = false; try { await R.sendIso([{ id: 1 }, { id: 2 }]); } catch (e) { threw = true; }
  assert(threw, 'خطأ الشبكة يجب ألا يُعزل');
  console.log('grade-outbox: OK (calls=' + calls + ')');
})().catch(e => { console.error('grade-outbox: FAIL', e.message); process.exit(1); });
