/* مراجعة بنك الأسئلة 2026-12-13: التصحيحات الخمسة، سلامة التحصيلي، وتطبيق التصحيح على النسخ المستوردة سابقًا. */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), assert = require('assert');
const root = path.join(__dirname, '..');
const J = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const c34 = J('chapter3-4-source-questions.json'), th = J('tahsili-question-bank.json').questions;
const get = (ch, pg, n) => c34.find(q => q.chapter === ch && q.page === pg && q.number === n);
assert.strictEqual(get(3, 24, 21).options[get(3, 24, 21).answer], '3');
assert.strictEqual(get(4, 28, 24).options[get(4, 28, 24).answer], '1.54');
assert.strictEqual(get(4, 27, 9).options[get(4, 27, 9).answer], 'قنطرة ملحية');
assert.strictEqual(get(4, 31, 5).options[get(4, 31, 5).answer], 'الخلية الجافة');
assert(!get(4, 31, 5).options.includes('البطارية القلوية'));
assert.deepStrictEqual(get(4, 32, 20).options, ['الاختزال', 'الكربنة', 'الجلفنة', 'الأكسدة']);
assert.strictEqual(th.length, 92);
th.forEach(q => { assert.strictEqual(q.options.length, 4); assert(q.answer >= 0 && q.answer < 4, 'q' + q.number); });
const A = n => th[n - 1].options[th[n - 1].answer];
assert.strictEqual(A(3), '35'); assert.strictEqual(A(9), '60.48L'); assert.strictEqual(A(21), '98g');
assert.strictEqual(A(48), '9'); assert.strictEqual(A(83), '0.4V'); assert.strictEqual(A(20), '125 mL');
const inline = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(inline.includes('"options":["بطارية الهاتف","خلية الوقود","الخلية الجافة","بطارية الحاسوب"]'));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto('file://' + path.join(root, 'index.html')); await p.waitForTimeout(1500);
  const r = await p.evaluate(({ th }) => {
    window.__MX_TAHSILI_BANK = th;
    const k3 = questionBankChapterKey(2), k4 = questionBankChapterKey(3);
    state.questionBank = {};
    state.questionBank[k3] = [{ id: 'o1', q: 'x', options: ['6', '3', '2', '4'], answer: 0, status: 'approved', sourcePage: 24, sourceQuestionNumber: 21 }];
    state.questionBank[k4] = [{ id: 'o2', q: 'y', options: ['a', 'b', 'c', 'd'], answer: 1, status: 'approved', provenance: { pages: [28], sourceQuestionNumber: 24 } }];
    const fixed = mxFixChapter34Questions(), fixed2 = mxFixChapter34Questions();
    const added = mxEnsureTahsiliQuestions(), added2 = mxEnsureTahsiliQuestions();
    return { fixed, fixed2, a3: state.questionBank[k3][0].answer, a4: state.questionBank[k4][0].answer, added, added2,
      total: Object.keys(state.questionBank).reduce((s, k) => s + state.questionBank[k].filter(q => q.collection === 'tahsili').length, 0) };
  }, { th });
  assert.strictEqual(r.fixed, 2); assert.strictEqual(r.fixed2, 0); assert.strictEqual(r.a3, 1); assert.strictEqual(r.a4, 2);
  assert.strictEqual(r.added, 92); assert.strictEqual(r.added2, 0); assert.strictEqual(r.total, 92);
  assert.deepStrictEqual(errs, []);
  await b.close(); console.log('✅ question-bank-audit');
})().catch(e => { console.error(e); process.exit(1); });
