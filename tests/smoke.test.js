/* اختبار دخان بالمتصفح ببيانات تجريبية مفتعلة (لا بيانات حقيقية):
   1) تحميل المنصة بلا أخطاء جافاسكربت  2) ظهور بطاقة صحة المزامنة وغرفة العمليات
   3) عزل الدرجة التالفة وإرسال الباقي  4) إعادة المحاولة التلقائية للمحجوز */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const STATE = { classes: { c1: [{ id: 's1', name: 'طالب تجريبي أ', code: '1001' }, { id: 's2', name: 'طالب تجريبي ب', code: '1002' }] },
  studentGrades: { c1: { participation: { s1: { value: 8, ts: 1 } } } } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((s) => {
    try { sessionStorage.setItem('mashati_auth', 't'); localStorage.setItem('mashati_v1', JSON.stringify(s)); } catch (e) {}
    window.__sent = []; window.__calls = []; window.__acceptPoison = false;
    var real; Object.defineProperty(window, '__mx', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { isOn: () => true, sess: () => ({ uid: 'u-test' }), syncRoster: () => Promise.resolve(), rpc: function (fn, a) {
        window.__calls.push(fn);
        if (fn === 'mx_t_grade_events') {
          var ev = a.p_events || [];
          if (!window.__acceptPoison && ev.some(function (e) { return e.item && e.item.item_key === 'poison'; })) return Promise.reject(new Error('invalid input syntax for type json'));
          window.__sent = window.__sent.concat(ev.map(function (e) { return e.item && e.item.item_key; })); return Promise.resolve({ ok: true });
        }
        if (fn === 'mx_t_sync_health') return Promise.resolve({ ok: true, grades: { items: 1, last_item_update: new Date().toISOString(), failed_items_24h: 0, notifications_24h: 0 }, state: { saved_at: new Date().toISOString() }, onsite: {}, students: { active: 2, archived: 0, waiting_activation: 0 }, backup: { last_created: new Date().toISOString(), days_kept: 1 }, watch: {} });
        if (fn === 'mx_t_grade_items') return Promise.resolve({ items: [] });
        if (fn === 'mx_t_remote_sessions_list') return Promise.resolve({ items: [] });
        return Promise.resolve({}); } }); } });
  }, STATE);
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.evaluate(() => navigate('home')); await p.waitForTimeout(4500);

  // 2) البطاقات
  assert(!(await p.$('#page-home #mxSyncHealth')), 'بطاقة صحة المزامنة يجب ألا تظهر في الرئيسية');
  await p.evaluate(() => navigate('madrasatiSync')); await p.waitForTimeout(2500);
  assert(await p.$('#page-madrasatiSync #mxSyncHealth'), 'بطاقة صحة المزامنة لم تظهر داخل مزامنة مدرستي');
  await p.evaluate(() => navigate('home')); await p.waitForTimeout(1500);
  assert(await p.$('#opsRoom'), 'غرفة العمليات لم تظهر');

  // 3) درجة تالفة بين درجتين سليمتين
  await p.evaluate(() => {
    var ob = JSON.parse(localStorage.getItem('mx_grade_outbox') || '[]');
    function ev(k) { return { student_id: 's1', item: { item_key: k, class_key: 'c1', category: 'participation', title: 't', value: 1, max: 10 } }; }
    localStorage.setItem('mx_grade_outbox', JSON.stringify(ob.concat([ev('good1'), ev('poison'), ev('good2')])));
    window.mxGradeFlushNow();
  });
  await p.waitForTimeout(2500);
  let s = await p.evaluate(() => ({ sent: window.__sent, st: window.mxGradeSyncState() }));
  assert(s.sent.includes('good1') && s.sent.includes('good2'), 'الدرجات السليمة لم تصل: ' + JSON.stringify(s));
  assert(!s.sent.includes('poison'), 'الدرجة التالفة يجب ألا تصل');
  assert.strictEqual(s.st.pending, 0, 'الطابور لم يفرغ');
  assert.strictEqual(s.st.quarantined, 1, 'الدرجة التالفة لم تُحجز');

  // 4) بعد زوال الخلل تُعاد المحاولة وتصل
  await p.evaluate(() => { window.__acceptPoison = true; window.mxGradeFlushNow(); });
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => ({ sent: window.__sent, st: window.mxGradeSyncState() }));
  assert(s.sent.includes('poison'), 'المحجوزة لم تُعد');
  assert.strictEqual(s.st.quarantined, 0, 'المحجوز لم يُفرغ بعد النجاح');

  const real = errs.filter(e => !/Fetch API/.test(e));
  assert.strictEqual(real.length, 0, 'أخطاء جافاسكربت: ' + real.join(' | '));
  await b.close(); console.log('smoke: OK');
})().catch(e => { console.error('smoke: FAIL', e.message); process.exit(1); });
