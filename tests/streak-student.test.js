/* الاستمرارية (الطالب): الشريط على اللوحة، الدخول مرة واحدة، المتجر والطلبات والمتصدرون. */
const assert = require('assert'), path = require('path'), { chromium } = require('playwright');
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
        window.__calls = window.__calls || []; window.__calls.push(fn);
        var st = { today: '2026-12-12', streak: 3, best: 3, xp: 1600, tree_xp: 1700, shields: 1, last_day: '2026-12-12', box_open: true, daily_xp: 100, week: ['2026-12-10', '2026-12-11', '2026-12-12'], hide_board: false, rank: 2, total: 35,
          items: [{ id: 'protection-shield', icon: '🛡️', name: 'درع حماية', price: 500, kind: 'shield' }, { id: 'grade', icon: '🎓', name: 'درجة', price: 1500, kind: 'grade', needs_approval: true }],
          orders: [{ id: 'o1', item: 'درجة', price: 1500, status: 'pending' }], board: [{ name: 'زميل', xp: 2000 }, { name: 'أحمد محمد علي', xp: 1700, me: true }] };
        if (fn === 'mx_s_streak_enter') return Promise.resolve(Object.assign({}, st, { awarded: true, gained: 100 }));
        if (fn === 'mx_s_streak_state') return Promise.resolve(st);
        if (fn === 'mx_s_streak_buy') return Promise.resolve(Object.assign({}, st, { xp: 100, pending: true }));
        if (fn === 'mx_s_inbox') return Promise.resolve({ name: 'أحمد محمد علي', open: true, convs: [] });
        return Promise.resolve({ items: [], ok: true }); } }); } });
  });
  await p.goto(URL); await p.waitForTimeout(1800);
  await p.locator('input[type=text]:visible, input:not([type]):visible').first().fill('C26');
  await p.locator('input[type=password]:visible').first().fill('1234');
  await p.locator('button:visible', { hasText: /^\s*دخول\s*$/ }).first().click(); await p.waitForTimeout(3000);
  const sh = () => p.evaluate(() => { const h = document.getElementById('ndHost'); return h && h.shadowRoot ? h.shadowRoot.querySelector('.nd').innerText : null; });
  let t = await p.evaluate(() => { const b = document.getElementById('ndHost').shadowRoot.querySelector('.ic.fire'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
  assert(t.includes('🔥') && t.includes('3'), 'شعلة الاستمرارية بجانب الرسائل والتنبيهات: ' + t);
  assert.strictEqual(await p.evaluate(() => document.getElementById('cxStreakStrip')), null, 'لا شريط أعلى الصفحة');
  assert.strictEqual(await p.evaluate(() => document.getElementById('ndHost').shadowRoot.querySelectorAll('.ics .ic').length), 3, 'ثلاث أيقونات');
  await p.evaluate(() => document.getElementById('ndHost').shadowRoot.querySelector('.ic.fire').click()); await p.waitForTimeout(400);
  assert(await p.evaluate(() => document.querySelector('.cxs-body').innerText.includes('آخر 7 أيام')), 'الضغط على الشعلة يفتح الصفحة');
  assert(await p.evaluate(() => !!document.getElementById('cxsFire')), 'الشعلة في الشريط العلوي للصفحات الداخلية');
  await p.evaluate(() => cxsTab('home')); await p.waitForTimeout(600);
  assert.strictEqual(await p.evaluate(() => window.__calls.filter(c => c === 'mx_s_streak_enter').length), 1, 'تسجيل الدخول مرة واحدة');
  await p.evaluate(() => cxsTab('streak')); await p.waitForTimeout(400);
  t = await p.evaluate(() => document.querySelector('.cxs-body').innerText);
  ['شجرة العلم', 'آخر 7 أيام', 'صندوق المفاجآت', 'درع حماية', 'تحتاج موافقة المعلم', 'بانتظار المعلم', 'ترتيبك: 2 من 35', 'زميل'].forEach(x => assert(t.includes(x), 'ينقص: ' + x));
  p.on('dialog', d => d.accept());
  await p.locator('.stk-shop button:not([disabled])').first().click(); await p.waitForTimeout(400);
  assert.strictEqual(await p.evaluate(() => window.__calls.filter(c => c === 'mx_s_streak_buy').length), 1, 'الشراء يستدعي الخادم');
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.stk-shop button[disabled]').length), 2, 'الرصيد 100: الشراء معطّل');
  await p.screenshot({ path: '/tmp/stk-student.png', fullPage: true });
  assert.deepStrictEqual(errs, [], 'أخطاء صفحة: ' + errs.join('|'));
  await b.close(); console.log('streak-student: ok');
})().catch(e => { console.error(e); process.exit(1); });
