/* النشاط يُرفع للخادم للجميع: الدرجة اليدوية من لوحة الفصل + سجلات السلوك، مقصوصة 0–5 وبحد أقصى 5. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const ck = 'g12_s1_أ';
const STATE = { classes: { [ck]: [{ id: 's1', name: 'أ' }, { id: 's2', name: 'ب' }, { id: 's3', name: 'ج' }, { id: 's4', name: 'د' }] }, sections: { g12_s1: ['أ'] },
  studentGrades: { [ck]: { activity: { s1: { value: 4, max: 5, at: '2026-12-01T10:00:00Z' }, s3: { value: 9, max: 5, at: '2026-12-01T10:00:00Z' } } } },
  behavior: { [ck]: { x: { s2: [{ delta: 7, ts: 5 }] } } } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((s) => {
    try { sessionStorage.setItem('mashati_auth', 't'); localStorage.setItem('mashati_v1', JSON.stringify(s)); } catch (e) {}
    window.__ev = []; var real; Object.defineProperty(window, '__mx', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { isOn: () => true, sess: () => ({ uid: 'u-test' }), syncRoster: () => Promise.resolve(), rpc: function (fn, a) {
        if (fn === 'mx_t_grade_events') { (a.p_events || []).forEach(function (e) { if (e.item) window.__ev.push([e.student_id, e.item.item_key, e.item.value, e.item.max]); }); return Promise.resolve({ ok: true }); }
        if (fn === 'mx_t_grade_items') return Promise.resolve({ items: [] });
        return Promise.resolve({}); } }); } });
  }, STATE);
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.evaluate(() => navigate('home')); await p.waitForTimeout(4500);
  const ev = await p.evaluate(() => window.__ev.filter(x => x[1] === 'act'));
  const by = {}; ev.forEach(x => { by[x[0]] = x; });
  assert.deepStrictEqual([by.s1[2], by.s1[3]], [4, 5], 'النشاط اليدوي يُرفع بحد أقصى 5');
  assert.deepStrictEqual([by.s2[2], by.s2[3]], [5, 5], 'مجموع السلوك يُقصّ إلى 5');
  assert.strictEqual(by.s3[2], 5, 'قيمة يدوية أكبر من 5 تُقصّ');
  assert(!by.s4, 'من ليس له نشاط لا يُرفع له شيء');
  assert.strictEqual(errs.filter(e => !/Fetch API/.test(e)).length, 0, 'أخطاء جافاسكربت');
  await b.close(); console.log('✅ activity-sync');
})().catch(e => { console.error('activity-sync FAIL', e.message); process.exit(1); });
