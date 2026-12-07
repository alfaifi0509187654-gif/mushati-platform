/* لوحة الطالب الرئيسية: حسابات نقية + عرض داخل المنصة ببيانات محاكاة (لا اتصال بالقاعدة الحقيقية). */
const assert = require('assert'), path = require('path'), { chromium } = require('playwright');
const D = require('../mx-student-dashboard.js');

// ---- حسابات نقية ----
const a = D.attSummary([{ d: '2026-11-01', status: 'present' }, { d: '2026-11-02', status: 'early_leave' }, { d: '2026-11-03', status: 'absent' }, { d: '2026-11-04', status: 'late' }]);
assert.deepStrictEqual([a.n, a.present, a.early, a.absent, a.pct], [4, 2, 1, 1, 75], 'ملخص الحضور');
assert.strictEqual(D.attSummary([]).pct, null, 'بلا حصص: لا نسبة');
const ex = D.examList([{ title: 'الباب 2', value: 15, max: 15 }, { title: 'الباب 2', value: 14, max: 16 }, { title: 'الباب 3', value: 13.88, max: 15 }, { title: 'x', value: null, max: 15 }]);
assert.strictEqual(ex.length, 2, 'اختبار واحد لكل باب'); assert.strictEqual(ex.find(e => e.title === 'الباب 2').value, 15, 'تُؤخذ الأعلى نسبة');
const items = [{ category: 'participation', value: 5, max: 10 }, { category: 'research', value: 10, max: 10 }, { category: 'exams', value: 14.44, max: 15 }, { category: 'homework', value: 8, max: 10 }, { category: 'activity', value: 4, max: 5 }];
const c = D.components(items), by = k => c.find(x => x.key === k);
assert.strictEqual(c.length, 6, 'ستة مكوّنات'); assert.strictEqual(c.reduce((s, x) => s + x.max, 0), 60, 'مجموع السقوف 60');
assert.strictEqual(by('participation').value, 5); assert.strictEqual(by('worksheets').value, null, 'غير مرصود لا يُخترع'); assert.strictEqual(by('activity').title, 'النشاط الفصلي'); assert.strictEqual(by('activity').value, 4);
assert.strictEqual(D.components([]).filter(x => x.value != null).length, 0);
const h = D.hwStats([{ title: 'a', open: true, mine: null, max_grade: 10 }, { title: 'b', open: false, mine: null, max_grade: 10 }, { title: 'c', open: false, mine: { submitted_at: 't', score: 8, max: 10 } }]);
assert.deepStrictEqual([h.total, h.done, h.remaining, h.missed, h.pct], [3, 1, 1, 1, 33], 'إحصاء الواجبات');

// ---- عرض داخل المنصة ----
const hash = Buffer.from(unescape(encodeURIComponent(JSON.stringify({ u: 'https://x.supabase.co', k: 'sb_publishable_test', o: '00000000-0000-0000-0000-0000000000aa' }))), 'binary').toString('base64');
const URL = 'file://' + path.join(__dirname, '..', 'index.html') + '?chat=1#' + hash;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 420, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    var real; Object.defineProperty(window, '__mx', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { isOn: () => true, rpc: function (fn) {
        if (fn === 'mx_s_login') return Promise.resolve({ ok: true, token: '00000000-0000-0000-0000-000000000001', name: 'أحمد محمد علي', class_key: 'g12_s1_ج' });
        if (fn === 'mx_s_home') return Promise.resolve({ name: 'أحمد محمد علي', class_key: 'g12_s1_ج', summary: { score60: 39.44, max60: 60 }, exams: [], ranking: { overall_rank: 3, overall_total: 169, class_rank: 1, class_total: 35, score60: 39.44, class_top10: [{ rank: 1, name: 'أحمد محمد علي', score60: 39.44 }] } });
        if (fn === 'mx_s_dashboard') return Promise.resolve({ attendance: [{ d: '2026-11-01', status: 'present' }, { d: '2026-11-02', status: 'absent' }, { d: '2026-11-03', status: 'early_leave' }], exams: [{ title: 'اختبار الفصل الثاني', value: 15, max: 15 }, { title: 'اختبار الفصل الثاني', value: 14, max: 16 }, { title: 'اختبار الفصل الثالث', value: 13.88, max: 15 }] });
        if (fn === 'mx_s_grades') return Promise.resolve({ items: [{ category: 'participation', value: 5, max: 10 }, { category: 'exams', value: 14.44, max: 15 }] });
        if (fn === 'mx_s_hw_list') return Promise.resolve({ items: [{ id: 'h1', title: 'واجب 1', due: '2999-01-01', open: true, max_grade: 10, mine: null }] });
        if (fn === 'mx_s_inbox') return Promise.resolve({ name: 'أحمد محمد علي', open: true, convs: [] });
        return Promise.resolve({ items: [], ok: true }); } }); } });
  });
  await p.goto(URL); await p.waitForTimeout(1800);
  await p.locator('input[type=text]:visible, input:not([type]):visible').first().fill('C26');
  await p.locator('input[type=password]:visible').first().fill('1234');
  await p.locator('button:visible', { hasText: /^\s*دخول\s*$/ }).first().click(); await p.waitForTimeout(3000);
  const sh = () => p.evaluate(() => { const h = document.getElementById('ndHost'); return h && h.shadowRoot ? h.shadowRoot.querySelector('.nd').innerText : null; });
  let t = await sh(); assert(t, 'اللوحة الجديدة لم تظهر');
  assert(t.includes('مرحبًا بك يا أحمد محمد علي'), 'الاسم الكامل بدل الرمز');
  assert(!/على الفصول/.test(t), 'لا ترتيب على الفصول'); assert(t.includes('في شعبتك من 35'), 'ترتيب الشعبة');
  assert(t.includes('النشاط الفصلي'), 'النشاط الفصلي في التوزيع'); assert(t.includes('لا اختبارات') === false && t.includes('2'), 'اختبارات');
  assert(t.includes('غبت 1'), 'المطلوب: الغياب'); assert(t.includes('عندك 1 واجب لم تسلّمها'), 'المطلوب: الواجبات');
  assert(!t.includes('الأدوات الكيميائية'), 'لا أدوات كيميائية');
  const bell = await p.evaluate(() => { const b = document.getElementById('ndHost').shadowRoot.querySelector('.ic.gold'); return b ? getComputedStyle(b).color : null; });
  assert.strictEqual(bell, 'rgb(255, 201, 51)', 'الجرس ذهبي');
  assert.strictEqual(await p.evaluate(() => getComputedStyle(document.getElementById('ndHost').shadowRoot.querySelector('.nd')).direction), 'rtl', 'من اليمين لليسار');
  await p.screenshot({ path: '/tmp/sd-home.png', fullPage: true });
  // صفحات داخلية
  await p.evaluate(() => mxSD.open('att')); t = await sh(); assert(t.includes('غائب') && t.includes('2 نوفمبر'), 'أيام الغياب تظهر');
  await p.evaluate(() => mxSD.open('exams')); t = await sh(); assert(t.includes('لكل باب اختبار واحد') && !t.includes('14 / 16'), 'اختبار واحد لكل باب');
  await p.evaluate(() => mxSD.open('grades')); t = await sh(); assert(t.includes('النشاط الفصلي') && t.includes('لم تُرصد بعد'), 'النشاط غير المرصود');
  await p.evaluate(() => mxSD.open('hw')); t = await sh(); assert(t.includes('واجب 1') && t.includes('لم يُسلَّم'), 'صفحة الواجبات');
  await p.evaluate(() => mxSD.open('rank')); t = await sh(); assert(t.includes('أول 10 في شعبتك'), 'صفحة الترتيب');
  assert.deepStrictEqual(errs, [], 'أخطاء صفحة: ' + errs.join('|'));
  await p.screenshot({ path: '/tmp/sd-test.png', fullPage: true });
  await b.close(); console.log('student-dashboard: OK');
})().catch(e => { console.error(e); process.exit(1); });
