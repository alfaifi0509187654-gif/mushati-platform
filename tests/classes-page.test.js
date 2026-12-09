/* صفحة الفصول والطلاب: قاعدة حضور واحدة، مصدر السحابة، عدّاد الطلاب، تفصيل المستوى، شريط المتابعة. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto(URL); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const host = document.createElement('div'); host.id = 'cdTestHost';
    host.appendChild(document.getElementById('mushatiAssistantTemplate').content.cloneNode(true)); document.body.appendChild(host);
    const out = {};
    out.tiles = host.querySelectorAll('.cd-icon-tile').length;
    out.hasSelfTestTile = /selfTest/.test(host.querySelector('.cd-icons-grid').innerHTML);
    CD.classKey = 'g12_s1_أ'; CD.section = 'أ';
    CD.students = [{ id: 'a', name: 'طالب أ' }, { id: 'b', name: 'طالب ب' }];
    CD.state = { classes: { 'g12_s1_أ': CD.students }, sections: { g12_s1: ['أ'] }, attendance: { 'g12_s1_أ': {
      s1: { a: { status: 'present' }, b: { status: 'absent' } }, s2: { a: { status: 'late' }, b: { status: 'early_leave' } },
      s3: { _mode: 'remote', a: { status: 'late' }, b: { status: 'absent' } } } } };
    // قاعدة واحدة: (1+0.5+0+1)/4 = 62.5% -> 63
    out.local = cdCalcAttendance(); out.localA = cdCalcStudentAttendance('a'); out.localB = cdCalcStudentAttendance('b');
    // بلا سحابة: يعرض محلي
    CD.cloudFor = 'g12_s1_أ'; CD.cloud = null; cdRenderStats();
    out.noCloudSub = host.querySelector('#cdStatAttSub').textContent;
    // مع سحابة: النسبة منها + تنبيه الاختلاف + شريط المتابعة
    CD.cloud = { students: 3, sessions: 13, rate: 44, by_status: { present: 78, absent: 263 }, at: new Date().toISOString(),
      needs_follow_up: [{ student_id: 'x', name: 'طالب أ', rate: 0, absent: 13 }, { student_id: 'y', name: 'مجهول', rate: 10, absent: 12 }] };
    cdRenderStats();
    out.cloudAtt = host.querySelector('#cdStatAtt').textContent; out.cloudCls = host.querySelector('#cdStatAtt').className; out.cloudSub = host.querySelector('#cdStatAttSub').textContent;
    out.notice = host.querySelector('#cdNotice').style.display + '|' + host.querySelector('#cdNotice').textContent;
    out.follow = host.querySelector('#cdFollowStrip').querySelectorAll('.cd-follow-row').length + '|' + host.querySelector('#cdFollowStrip').style.display;
    out.sync = host.querySelector('#cdSyncText').textContent;
    out.beh = host.querySelector('#cdStatBehavior').textContent;
    out.ywSub = host.querySelector('#cdYWSub').textContent;
    // لا اختلاف عدد: يختفي التنبيه
    CD.cloud.students = 2; cdRenderStats(); out.noticeHidden = host.querySelector('#cdNotice').style.display;
    // مبدّل الفصول: عدد الطلاب
    cdRenderClassSwitcher(); out.sw = host.querySelector('.cd-class-option').textContent;
    // تفصيل المستوى
    let modal = null; window.cdOpenModal = (t, h) => { modal = { t, h }; };
    cdOpenStatsDetail('level'); out.levelModal = modal.t + '|' + /المشاركة/.test(modal.h) + '|' + /الواجبات/.test(modal.h);
    cdOpenStatsDetail('attendance'); out.attModal = modal.t + '|' + /السحابة/.test(modal.h);
    return out;
  });
  assert.strictEqual(r.tiles, 8, 'ثمانية أيقونات متوازنة'); assert.ok(!r.hasSelfTestTile, 'فحص الأزرار ليس في الشبكة');
  assert.strictEqual(r.local, 63); assert.strictEqual(r.localA, 75); assert.strictEqual(r.localB, 50);
  assert.strictEqual(r.noCloudSub, 'محلي · حضوري · عن بعد 50%'); assert.strictEqual(r.cloudAtt, '44%'); assert.ok(/red/.test(r.cloudCls)); assert.ok(/13 جلسة/.test(r.cloudSub));
  assert.ok(r.notice.startsWith('|') && r.notice.includes('3') && r.notice.includes('2'), r.notice);
  assert.strictEqual(r.follow, '2|'); assert.ok(/آخر تحديث/.test(r.sync)); assert.strictEqual(r.beh, 'لا توجد بيانات');
  assert.ok(/0 من 2 طالباً لهم درجات/.test(r.ywSub), r.ywSub); assert.strictEqual(r.noticeHidden, 'none');
  assert.ok(/2 طالباً/.test(r.sw), r.sw); assert.strictEqual(r.levelModal, 'المستوى العام|true|true'); assert.strictEqual(r.attModal, 'الحضور والغياب|true');
  assert.deepStrictEqual(errs, [], errs.join('\n'));
  await b.close(); console.log('classes-page: ok');
})().catch(e => { console.error(e); process.exit(1); });
