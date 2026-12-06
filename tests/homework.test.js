/* اختبار واجبات الدروس: 1) قواعد الحساب (نقي) 2) المتصفح: إضافة واجب لدرس، رصد، حساب درجة الـ10، حماية الحذف.
   كل البيانات تجريبية مفتعلة، لا اتصال بالقاعدة. */
const assert = require('assert'); const path = require('path');
const { calc, score } = require('../mx-lesson-homework.js');
const T = '2026-12-06';
const A = (max, val, due) => ({ maxGrade: max, due, grades: val == null ? {} : { s1: { value: val } } });

// نسبة بسيطة، بلا إسقاط (أقل من 3 واجبات)
let r = calc([A(10, 10), A(10, 5)], 's1', { today: T });
assert.strictEqual(r.percent, 75); assert.strictEqual(r.dropped, 0); assert.strictEqual(score(r, 10), 7.5);
// واجب لم يحن موعده ولم يُرصد: لا يُحتسب
r = calc([A(10, 10), A(10, 10), A(10, null, '2026-12-20')], 's1', { today: T });
assert.strictEqual(r.percent, 100); assert.strictEqual(r.pending, 1);
// بعد الموعد وبلا درجة: صفر
r = calc([A(10, 10), A(10, 10), A(10, null, '2026-12-01')], 's1', { today: T, dropLowest: 0 });
assert.strictEqual(r.percent, 67);
// إسقاط أدنى واجب عند 3 فأكثر
r = calc([A(10, 10), A(10, 10), A(10, null, '2026-12-01')], 's1', { today: T });
assert.strictEqual(r.dropped, 1); assert.strictEqual(r.percent, 100); assert.strictEqual(score(r, 10), 10);
// واجبات قديمة بلا موعد وبلا درجة تُحتسب كما كانت
r = calc([A(10, 8), A(10, null)], 's1', { today: T });
assert.strictEqual(r.percent, 40);
// لا واجبات محتسبة
r = calc([A(10, null, '2026-12-30')], 's1', { today: T });
assert.strictEqual(r.percent, null); assert.strictEqual(score(r, 10), null);
// درجة أعلى من العظمى تُقصّ
r = calc([A(10, 99), A(10, 10)], 's1', { today: T });
assert.strictEqual(r.percent, 100);
console.log('homework calc: OK');

(async () => {
  const { chromium } = require('playwright');
  const URL = 'file://' + path.join(__dirname, '..', 'index.html');
  const STATE = { classes: { g12_s1_أ: [{ id: 's1', name: 'طالب تجريبي أ', code: '1001' }, { id: 's2', name: 'طالب تجريبي ب', code: '1002' }],
                              g12_s1_ب: [{ id: 's3', name: 'طالب تجريبي ج', code: '1003' }] },
                  sections: { g12_s1_أ: [{ id: 's1' }, { id: 's2' }], g12_s1_ب: [{ id: 's3' }] }, studentGrades: {} };
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((s) => { try { sessionStorage.setItem('mashati_auth', 't'); localStorage.setItem('mashati_v1', JSON.stringify(s)); } catch (e) {} }, STATE);
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.evaluate(() => navigate('home')); await p.waitForTimeout(2500);

  const out = await p.evaluate(() => {
    var res = {};
    // لوحة الواجبات (تتطلب عناصر عرض المنهج)
    if (!document.getElementById('lessonDetail')) { var d = document.createElement('div'); d.id = 'lessonDetail'; document.body.appendChild(d); }
    window.openEducationAssignments();
    res.panel = document.getElementById('lessonDetail').innerHTML;
    // إضافة واجب للدرس 1-2 في الشعبتين
    mxHwSetClass('g12_s1_أ');
    mxHwOpenForm('1-2');
    document.getElementById('mxHwTitle').value = 'حل أسئلة التركيز';
    document.getElementById('mxHwMax').value = '10';
    document.getElementById('mxHwDue').value = '2000-01-01';
    document.querySelectorAll('.mxHwCk').forEach(function (c) { c.checked = true; });
    mxHwSave('1-2', null);
    var a = state.studentGrades.g12_s1_أ.homework.assignments, b2 = state.studentGrades.g12_s1_ب.homework.assignments;
    res.addedA = a.length; res.addedB = b2.length; res.lesson = a[0].lesson; res.gidSame = a[0].gid === b2[0].gid;
    // رصد
    var inp = document.createElement('input'); inp.value = '7';
    mxHwSetGrade(a[0].id, 's1', inp);
    stuOpenClass = 'g12_s1_أ';
    var hw = calcHomeworkScore('s1'); res.pct = hw.percent;
    var yw = calcStudentYearWork('s1'); res.yearHw = yw.homework.percent;
    res.weighted = Math.round(hw.ratio * state.yearWorkWeights.homework * 10) / 10;
    // حذف واجب فيه درجات يُمنع
    mxHwDelete(a[0].id); res.stillThere = a.length;
    // واجب فارغ يُحذف
    mxHwOpenForm('1-3'); document.getElementById('mxHwTitle').value = 'مؤقت';
    document.querySelectorAll('.mxHwCk').forEach(function (c) { c.checked = c.value === 'g12_s1_أ'; });
    document.getElementById('mxHwDue').value = '';
    mxHwSave('1-3', null);
    var tmp = state.studentGrades.g12_s1_أ.homework.assignments.filter(function (x) { return x.lesson === '1-3'; })[0];
    window.confirm = function () { return true; };
    mxHwDelete(tmp.id);
    res.afterTmpDelete = state.studentGrades.g12_s1_أ.homework.assignments.length;
    res.panelAfter = document.getElementById('lessonDetail').innerHTML;
    return res;
  });
  assert(out.panel.includes('أنواع المخاليط') && out.panel.includes('التحليل الكهربائي'), 'لوحة الواجبات لا تعرض الدروس');
  assert((out.panel.match(/\+ واجب/g) || []).length === 13, 'يجب أن يظهر زر + واجب لـ 13 درسًا، وجدت ' + (out.panel.match(/\+ واجب/g) || []).length);
  assert.strictEqual(out.addedA, 1); assert.strictEqual(out.addedB, 1); assert.strictEqual(out.lesson, '1-2'); assert(out.gidSame, 'gid يجب أن يتطابق');
  assert.strictEqual(out.pct, 70, 'نسبة الواجبات'); assert.strictEqual(out.yearHw, 70); assert.strictEqual(out.weighted, 7);
  assert.strictEqual(out.stillThere, 1, 'الواجب المرصود يجب ألا يُحذف');
  assert.strictEqual(out.afterTmpDelete, 1, 'الواجب الفارغ يجب أن يُحذف');
  // تقرير ولي الأمر داخل دالة مغلقة: نتحقق من وجود تصفية الواجبات المستقبلية في الكود
  assert(require('fs').readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').includes('String(a.due)<=todayIso'), 'تصفية الواجبات المستقبلية غائبة عن تقرير الدرجات');
  assert(out.panelAfter.includes('حل أسئلة التركيز'), 'الواجب لا يظهر تحت درسه');
  const real = errs.filter(e => !/Fetch API/.test(e));
  assert.strictEqual(real.length, 0, 'أخطاء جافاسكربت: ' + real.join(' | '));
  await b.close(); console.log('homework ui: OK');
})().catch(e => { console.error('homework: FAIL', e.message); process.exit(1); });
