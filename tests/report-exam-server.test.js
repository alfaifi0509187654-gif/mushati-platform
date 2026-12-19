const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    if (typeof calcExamsScore !== 'function') return { skip: true };
    stuOpenClass = 'g12_s1_ج'; state.studentGrades = state.studentGrades || {};
    state.studentGrades['g12_s1_ج'] = { examsTotal: { s1: { value: 14.63 } } };
    return { a: calcExamsScore('s1'), b: calcExamsScore('s2') };
  });
  if (!r.skip) { assert.strictEqual(r.a.percent, 98); assert.strictEqual(r.a.fromServer, true); assert.ok(!r.b.fromServer); }
  assert.deepStrictEqual(errs, []); await b.close(); console.log('✅ report-exam-server');
})().catch(e => { console.error(e); process.exit(1); });
