/* واجبات الدروس الإلكترونية (جانب المعلم): سحب أسئلة تلقائي من بنك الفصل، النشر، سحب التسليمات.
   بيانات تجريبية مفتعلة، وقاعدة محاكاة. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const bank = (n) => Array.from({ length: n }, (_, i) => ({ id: 'b' + i, q: 'سؤال ' + i, options: ['أ', 'ب', 'ج'], answer: i % 3, status: 'approved' }));
const STATE = { classes: { g12_s1_أ: [{ id: 's1', name: 'طالب تجريبي أ', code: '1' }, { id: 's2', name: 'طالب تجريبي ب', code: '2' }] },
  sections: { g12_s1_أ: [{ id: 's1' }, { id: 's2' }] }, studentGrades: {},
  questionBank: { 'g12_s1::chapter-2': bank(12).concat([{ id: 'draft', q: 'مسودة', options: ['أ', 'ب'], answer: 0, status: 'draft' }]) } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((s) => {
    try { sessionStorage.setItem('mashati_auth', 't'); localStorage.setItem('mashati_v1', JSON.stringify(s)); } catch (e) {}
    window.__pub = []; window.__subs = [];
    var real; Object.defineProperty(window, '__mx', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { isOn: () => true, sess: () => ({ uid: 'u-test' }), syncRoster: () => Promise.resolve(), rpc: function (fn, a) {
        if (fn === 'mx_t_hw_publish') { window.__pub.push(a.p_a); return Promise.resolve({ ok: true, questions: a.p_a.questions.length }); }
        if (fn === 'mx_t_hw_submissions') return Promise.resolve({ items: window.__subs.filter(function (x) { return x.aid === a.p_id; }).map(function (x) { return x.row; }) });
        if (fn === 'mx_t_grade_items') return Promise.resolve({ items: [] });
        return Promise.resolve({ ok: true }); } }); } });
  }, STATE);
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.evaluate(() => navigate('home')); await p.waitForTimeout(2500);
  const out = await p.evaluate(async () => {
    var res = {};
    if (!document.getElementById('lessonDetail')) { var d = document.createElement('div'); d.id = 'lessonDetail'; document.body.appendChild(d); }
    window.openEducationAssignments(); mxHwSetClass('g12_s1_أ');
    // الدرس 2-1 (بنك الفصل الثاني): 5 أسئلة
    mxHwOpenForm('2-1'); res.formHasN = !!document.getElementById('mxHwN');
    document.getElementById('mxHwTitle').value = 'واجب الأحماض'; document.getElementById('mxHwN').value = '5';
    document.querySelectorAll('.mxHwCk').forEach(function (c) { c.checked = true; });
    mxHwSave('2-1', null); await new Promise(r => setTimeout(r, 300));
    var a1 = state.studentGrades.g12_s1_أ.homework.assignments[0];
    res.q1 = a1.questions.length; res.ids1 = a1.questions.map(q => q.id);
    // درس ثانٍ: لا يكرر أسئلة الأول ما دام البنك يكفي
    mxHwOpenForm('2-2'); document.getElementById('mxHwTitle').value = 'واجب القوة'; document.getElementById('mxHwN').value = '5';
    mxHwSave('2-2', null); await new Promise(r => setTimeout(r, 300));
    var a2 = state.studentGrades.g12_s1_أ.homework.assignments[1];
    res.overlap = a2.questions.filter(q => res.ids1.indexOf(q.id) >= 0).length;
    res.hasDraft = a1.questions.concat(a2.questions).some(q => q.id === 'draft');
    // الفصل الأول بلا بنك: واجب يدوي
    mxHwOpenForm('1-1'); res.noBankN = !document.getElementById('mxHwN') || document.getElementById('mxHwN').value === '0';
    document.getElementById('mxHwTitle').value = 'يدوي'; mxHwSave('1-1', null);
    var a3 = state.studentGrades.g12_s1_أ.homework.assignments[2]; res.manualQ = (a3.questions || []).length;
    res.pub = window.__pub.map(x => ({ id: x.id, cls: x.class_key, n: x.questions.length, lesson: x.lesson, hasAns: x.questions.every(q => Number.isInteger(q.answer)) }));
    res.published = !!(a1.online && a1.online.at);
    // سحب التسليمات: تُدمج في درجات الواجب
    window.__subs.push({ aid: a1.id, row: { student_id: 's1', score: 8, max: 10, correct: 4, total: 5, attempts: 2, submitted_at: new Date().toISOString() } });
    await mxHwPull();
    res.merged = a1.grades.s1 && a1.grades.s1.value; res.src = a1.grades.s1 && a1.grades.s1.src;
    stuOpenClass = 'g12_s1_أ'; res.pct = calcHomeworkScore('s1').percent;
    // تعديل يدوي أحدث لا يُستبدل بتسليم أقدم
    a1.grades.s1 = { value: 5, ts: Date.now() + 100000 }; await mxHwPull(); res.keptManual = a1.grades.s1.value;
    return res;
  });
  assert(out.formHasN, 'حقل عدد الأسئلة غير موجود');
  assert.strictEqual(out.q1, 5, 'عدد الأسئلة'); assert.strictEqual(new Set(out.ids1).size, 5, 'أسئلة مكررة');
  assert.strictEqual(out.overlap, 0, 'تكرار أسئلة بين دروس رغم كفاية البنك'); assert(!out.hasDraft, 'سُحب سؤال غير معتمد');
  assert.strictEqual(out.manualQ, 0, 'الفصل الأول يجب أن يبقى يدويًا');
  assert.strictEqual(out.pub.length, 2, 'نُشر واجبان فقط (الأسئلة الإلكترونية): ' + JSON.stringify(out.pub));
  assert(out.pub.every(x => x.n === 5 && x.hasAns && x.cls === 'g12_s1_أ'), 'حمولة النشر');
  assert(out.published, 'علامة النشر لم تُحفظ');
  // 3 واجبات بلا موعد: (8/10) و(0/10) و(0/10) مع إسقاط أدنى واحد = 8/20
  assert.strictEqual(out.merged, 8); assert.strictEqual(out.src, 'online'); assert.strictEqual(out.pct, 40);
  assert.strictEqual(out.keptManual, 5, 'تعديل المعلم الأحدث يجب ألا يُستبدل');
  const real = errs.filter(e => !/Fetch API/.test(e));
  assert.strictEqual(real.length, 0, 'أخطاء جافاسكربت: ' + real.join(' | '));
  await b.close(); console.log('homework online (teacher): OK');
})().catch(e => { console.error('homework online: FAIL', e.message); process.exit(1); });
