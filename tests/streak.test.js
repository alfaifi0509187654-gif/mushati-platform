/* الاستمرارية: واجهة المعلم، تطبيق الدرجة/الإعفاء المقبولين، حسابات الواجبات وبونص أعمال السنة. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto(URL); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const host = document.createElement('div'); host.appendChild(document.getElementById('mushatiAssistantTemplate').content.cloneNode(true)); document.body.appendChild(host);
    const out = {}, calls = [];
    CD.classKey = 'g12_s1_أ'; CD.section = 'أ'; CD.students = [{ id: 'a', name: 'طالب أ' }, { id: 'b', name: 'طالب ب' }];
    CD.state = { classes: { 'g12_s1_أ': CD.students }, sections: { g12_s1: ['أ'] }, studentGrades: { 'g12_s1_أ': { homework: { assignments: [
      { maxGrade: 10, grades: { a: { value: 10 } } }, { maxGrade: 10, grades: { a: { value: 2 } } }, { maxGrade: 10, grades: { a: { value: 5 } } }, { maxGrade: 10, grades: {} }] } } } };
    window.cdSaveState = () => { calls.push('save'); };
    const ov = { today: '2026-12-12', cfg: { daily_xp: 100, hide_board: false }, items: [
      { id: 'grade', icon: '🎓', name: 'درجة', price: 1500, kind: 'grade', active: true }, { id: 'homework-waiver', icon: '💡', name: 'إعفاء من واجب', price: 1000, kind: 'waiver', active: true }],
      students: [{ sid: 'a', cls: 'g12_s1_أ', name: 'طالب أ', xp: 300, bal: 200, streak: 3, shields: 1, today_in: true }, { sid: 'b', cls: 'g12_s1_أ', name: 'طالب ب', xp: 0, bal: 0, streak: 0, shields: 0, today_in: false }],
      orders: [{ id: 'o1', cls: 'g12_s1_أ', sid: 'a', name: 'طالب أ', item: 'درجة', item_id: 'grade', price: 1500, status: 'pending', at: new Date().toISOString() },
        { id: 'o2', cls: 'g12_s1_أ', sid: 'a', name: 'طالب أ', item: 'إعفاء من واجب', item_id: 'homework-waiver', price: 1000, status: 'approved', applied: false, at: new Date().toISOString() },
        { id: 'o3', cls: 'g12_s1_أ', sid: 'b', name: 'طالب ب', item: 'درجة', item_id: 'grade', price: 1500, status: 'approved', applied: false, at: new Date().toISOString() }] };
    window.cdCloudRpc = (fn, a) => { calls.push(fn); return Promise.resolve(fn === 'mx_t_streak_overview' ? JSON.parse(JSON.stringify(ov)) : { ok: true }); };
    out.hwBefore = cdCalcHomeworkScore('a').percent; // 10,2,5,0 → يُسقط 0 → 17/30=57
    cdGameStreak(); await new Promise(r => setTimeout(r, 300));
    const body = document.getElementById('cdStBody').textContent;
    out.rows = /طالب أ/.test(body) && /طالب ب/.test(body); out.tab = CD_ST.tab;
    out.applied = calls.filter(c => c === 'mx_t_streak_applied').length;
    out.waiver = CD.state.streakWaivers['g12_s1_أ'].a; out.bonusB = CD.state.streakBonus['g12_s1_أ'].b;
    out.hwAfter = cdCalcHomeworkScore('a').percent; // أضعف واجب (الفارغ) يُستثنى: يُستثنى 0 ثم يُسقط 2 → 15/20=75
    out.scopeBtn = /كل طلاب المنصة/.test(document.getElementById('cdStBody').textContent); CD_ST.all = true; cdStreakRender(); out.allLabel = /شعبة أ/.test(document.getElementById('cdStBody').textContent); CD_ST.all = false;
    cdStreakTab('orders'); out.pendingShown = /بانتظار موافقتك/.test(document.getElementById('cdStBody').textContent) && !!document.querySelector('#cdStBody button.cd-btn.primary');
    cdStreakTab('settings'); out.settings = !!document.getElementById('cdStDaily') && /حفظ الإعدادات/.test(document.getElementById('cdStBody').textContent);
    // بونص أعمال السنة: لا يتجاوز الحد الأعلى ولا يغيّر من لا بونص له
    const base = cdCalcStudentYearWork('a').ywScore; CD.state.streakBonus['g12_s1_أ'].a = 1; const withB = cdCalcStudentYearWork('a');
    out.bonusAdds = Math.abs((withB.ywScore - base) - Math.min(1, withB.ywMax - base)) < 1e-9; out.noBonusOther = cdCalcStudentYearWork('b').bonus === 1;
    return out;
  });
  assert.strictEqual(r.hwBefore, 57); assert.ok(r.rows && r.tab === 'students'); assert.strictEqual(r.applied, 2, 'تطبيق الطلبين المقبولين فقط');
  assert.strictEqual(r.waiver, 1); assert.strictEqual(r.bonusB, 1); assert.strictEqual(r.hwAfter, 75, 'استثناء أضعف واجب');
  assert.ok(r.pendingShown, 'الطلبات المعلقة وأزرارها'); assert.ok(r.settings); assert.ok(r.scopeBtn && r.allLabel, 'عرض كل طلاب المنصة'); assert.ok(r.bonusAdds);
  assert.deepStrictEqual(errs, [], errs.join('\n'));
  await b.close(); console.log('streak: ok');
})().catch(e => { console.error(e); process.exit(1); });
