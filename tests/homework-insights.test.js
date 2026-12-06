/* لوحة إنجاز الواجبات (دالة نقية) + الرصد الجماعي في المتصفح. بيانات تجريبية مفتعلة. */
const assert = require('assert'), path = require('path');
const { insights } = require('../mx-lesson-homework.js');
const T = '2026-12-06';
const studs = [{ id: 's1', name: 'أ' }, { id: 's2', name: 'ب' }, { id: 's3', name: 'ج' }];
const hw = [
  { id: 'a1', title: 'واجب 1', lesson: '2-1', maxGrade: 10, due: '2026-12-01', grades: { s1: { value: 10 }, s2: { value: 5 } } },
  { id: 'a2', title: 'واجب 2', lesson: '2-2', maxGrade: 10, due: '2026-12-02', grades: { s1: { value: 8 } } },
  { id: 'a3', title: 'مستقبلي', lesson: '2-3', maxGrade: 10, due: '2026-12-30', grades: {} }
];
const I = insights(hw, studs, { today: T, lowThreshold: 50 });
const a1 = I.perAssignment[0], a2 = I.perAssignment[1], a3 = I.perAssignment[2];
assert.strictEqual(a1.graded, 2); assert.strictEqual(a1.missing, 1); assert.strictEqual(a1.rate, 67); assert.strictEqual(a1.avg, 75);
assert.strictEqual(a2.graded, 1); assert.strictEqual(a2.missing, 2); assert.strictEqual(a2.avg, 80);
assert.strictEqual(a3.duePassed, false); assert.strictEqual(a3.missing, 0, 'غير المستحق لا يُحسب نقصًا');
const [s1, s2, s3] = I.perStudent;
assert.strictEqual(s1.counted, 2); assert.strictEqual(s1.done, 2); assert.strictEqual(s1.completion, 100); assert.strictEqual(s1.low, false);
assert.strictEqual(s2.completion, 50); assert.strictEqual(s2.low, false);
assert.strictEqual(s3.completion, 0); assert.strictEqual(s3.low, true);
assert.strictEqual(I.lowCount, 1);
assert.strictEqual(I.completion, 50); // 3 من 6
assert.strictEqual(I.avg, 77);        // (1+.5+.8)/3
const L = Object.fromEntries(I.perLesson.map(l => [l.code, l.avg]));
assert.strictEqual(L['2-1'], 75); assert.strictEqual(L['2-2'], 80); assert.strictEqual(L['2-3'], null);
// واجب مرصود قبل موعده يدخل في الإنجاز
const early = insights([{ id: 'x', maxGrade: 10, due: '2999-01-01', grades: { s1: { value: 10 } } }], studs, { today: T });
assert.strictEqual(early.perStudent[0].counted, 1); assert.strictEqual(early.perStudent[1].counted, 0); assert.strictEqual(early.perStudent[1].completion, null);
// قوائم فارغة بلا أخطاء
const empty = insights([], [], { today: T });
assert.strictEqual(empty.completion, null); assert.strictEqual(empty.lowCount, 0);
// تحليل الأسئلة
const aq = { questions: [{ id: 'q1', q: 'س1', options: ['أ', 'ب', 'ج'], answer: 1 }, { id: 'q2', q: 'س2', options: ['أ', 'ب'], answer: 0 }] };
const QS = require('../mx-lesson-homework.js').questionStats(aq, [
  { answers: { q1: 1, q2: 1 } }, { answers: { q1: 2, q2: 1 } }, { answers: { q1: 2, q2: 0 } }]);
assert.strictEqual(QS[0].rate, 33); assert.strictEqual(QS[0].wrongTop.index, 2); assert.strictEqual(QS[0].wrongTop.count, 2);
assert.strictEqual(QS[1].rate, 33); assert.strictEqual(QS[1].wrongTop.text, 'ب');
assert.strictEqual(require('../mx-lesson-homework.js').questionStats(aq, [])[0].rate, null);
// بنك الفصل الأول
const fs = require('fs'), bank = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'chapter1-question-bank.json'), 'utf8'));
const { seedBank } = require('../mx-lesson-homework.js');
assert.strictEqual(bank.questions.length, 70);
assert.strictEqual(new Set(bank.questions.map(q => q.id)).size, 70);
bank.questions.forEach(q => { assert(q.options.length === 4 && q.answer >= 0 && q.answer < 4 && q.q.trim(), q.id); assert(new Set(q.options).size === 4, 'خيارات مكررة ' + q.id); assert(/^1-[1-4]$/.test(q.lesson)); });
const byId = Object.fromEntries(bank.questions.map(q => [q.id, q]));
const ansText = id => byId[id].options[byId[id].answer];
// فحص حسابي لعينة من الإجابات المفتاحية
assert.strictEqual(ansText('ch1-1-2-14'), '9%');            // 5/55
assert.strictEqual(ansText('ch1-1-2-17'), '16.66%');        // 200/1200
assert.strictEqual(ansText('ch1-1-2-19'), '1.2mol');        // 2.4 × 0.5
assert.strictEqual(ansText('ch1-1-2-24'), '0.25M');         // 10/40 لكل لتر
assert.strictEqual(ansText('ch1-1-2-25'), '450mL');         // 750 - 300
assert.strictEqual(ansText('ch1-1-2-28'), '1.25mol');       // 5 × 0.25
assert.strictEqual(ansText('ch1-1-2-37'), '0.1 مولال');     // 0.2 mol / 2 kg
assert.strictEqual(ansText('ch1-1-2-39'), '0.75');          // 3/4
assert.strictEqual(ansText('ch1-1-4-22'), '86.7°C');        // 76.7 + 2×5
assert.strictEqual(ansText('ch1-1-4-27'), '0.25 °C');       // 0.5 × 0.5
assert.strictEqual(ansText('ch1-1-3-12'), '15');            // 3/2 × 10
const st0 = { questionBank: { 'g12_s1::chapter-1': [{ id: 'mine', q: 'سؤالي', options: ['أ', 'ب'], answer: 0, status: 'approved' }] } };
assert.strictEqual(seedBank(st0, bank), 70);
assert.strictEqual(st0.questionBank['g12_s1::chapter-1'].length, 71, 'لا يستبدل الموجود');
assert.strictEqual(seedBank(st0, bank), 0, 'إعادة الإدخال لا تكرر');
assert.strictEqual(seedBank({}, bank), 70, 'حالة بلا بنك');
console.log('homework insights (pure): OK');

(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(1500);
  await p.evaluate(() => {
    state.classes = { g12_s1_أ: [{ id: 'st1', name: 'طالب ١' }, { id: 'st2', name: 'طالب ٢' }] };
    state.sections = { g12_s1: ['أ', 'ب', 'ج', 'د', 'ه'] };
    state.studentGrades = state.studentGrades || {};
    state.studentGrades.g12_s1_أ = { homework: { assignments: [
      { id: 'h1', title: 'اختبار رصد', maxGrade: 10, date: '2026-12-01', due: '2026-12-02', lesson: '2-1', grades: {} },
      { id: 'h2', title: 'واجب ثان', maxGrade: 5, date: '2026-12-01', due: '2026-12-03', lesson: '2-2', grades: { st1: { value: 4, ts: 1, src: 'online' } } }
    ] } };
    openEducationAssignments();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => mxHwSetMode('grid')); await p.waitForTimeout(300);
  let t = await p.evaluate(() => document.getElementById('lessonDetail').innerText);
  assert(t.includes('الرصد الجماعي') && t.includes('طالب ١') && t.includes('اختبار رصد'), 'جدول الرصد الجماعي لا يظهر');
  assert((await p.$$('#lessonDetail input.gr-input')).length === 4, 'يجب 4 خانات (2 طالب × 2 واجب)');
  assert((await p.$$('#lessonDetail span[title="درجة إلكترونية"]')).length === 1, 'علامة الدرجة الإلكترونية');
  // رصد خانة يدويًا
  await p.evaluate(() => { var i = document.querySelectorAll('#lessonDetail input.gr-input')[0]; i.value = '7'; i.dispatchEvent(new Event('change')); });
  assert.strictEqual(await p.evaluate(() => state.studentGrades.g12_s1_أ.homework.assignments[0].grades.st1.value), 7);
  // تعبئة الفارغ بالدرجة العظمى لا تمس المرصود
  await p.evaluate(() => mxHwFill('h1', 'max'));
  const g = await p.evaluate(() => state.studentGrades.g12_s1_أ.homework.assignments[0].grades);
  assert.strictEqual(g.st1.value, 7, 'المرصود لا يتغير'); assert.strictEqual(g.st2.value, 10, 'الفارغ يُملأ بالعظمى');
  // تجاوز الحد الأقصى يُقصّ
  await p.evaluate(() => { var i = document.querySelectorAll('#lessonDetail input.gr-input')[1]; i.value = '99'; mxHwGridSet('h1', 'st2', i); });
  assert.strictEqual(await p.evaluate(() => state.studentGrades.g12_s1_أ.homework.assignments[0].grades.st2.value), 10);
  // سحب الأسئلة يفضّل أسئلة الدرس نفسه
  const pk = await p.evaluate((bank) => {
    state.questionBank = {}; window.mxHwSeed(state, bank);
    var ok = true, n = 0;
    for (var i = 0; i < 20; i++) { var qs = mxHwPick('1-3', 5, ['g12_s1_أ']); n += qs.length; qs.forEach(q => { if (!/^ch1-1-3-/.test(q.id)) ok = false; }); }
    var many = mxHwPick('1-3', 15, ['g12_s1_أ']);
    return { ok, n, many: many.length, tagged: many.filter(q => /^ch1-1-3-/.test(q.id)).length, firstTagged: many.slice(0, 11).every(q => /^ch1-1-3-/.test(q.id)) };
  }, bank);
  assert(pk.ok && pk.n === 100, 'أسئلة الدرس الثالث أولًا');
  assert.strictEqual(pk.many, 15); assert.strictEqual(pk.tagged, 11); assert(pk.firstTagged, 'الموسوم بالدرس يأتي أولًا ثم يُكمَّل من الفصل');
  // تبويب الإنجاز
  await p.evaluate(() => mxHwSetMode('insights')); await p.waitForTimeout(300);
  t = await p.evaluate(() => document.getElementById('lessonDetail').innerText);
  assert(t.includes('نسبة الإنجاز') && t.includes('حسب الواجب') && t.includes('حسب الدرس') && t.includes('حسب الطالب'), 'لوحة الإنجاز ناقصة');
  assert(t.includes('اختبار رصد') && t.includes('طالب ٢'));
  await p.evaluate(() => mxHwSetMode('lessons')); await p.waitForTimeout(200);
  t = await p.evaluate(() => document.getElementById('lessonDetail').innerText);
  assert(t.includes('واجبات الدروس') && t.includes('+ واجب'), 'العودة لتبويب الدروس');
  const real = errs.filter(e => !/Fetch API/.test(e));
  assert.strictEqual(real.length, 0, 'أخطاء جافاسكربت: ' + real.join(' | '));
  await b.close(); console.log('homework insights (browser): OK');
})().catch(e => { console.error('homework insights: FAIL', e.message); process.exit(1); });
