/* اختبار: مكتبة الشواهد + اختيار من المكتبة + قالب التقارير الموحد (ترويسة واسم المعلم والمدير والتوقيع) ببيانات تجريبية */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const STATE = { classes: { c1: [{ id: 's1', name: 'طالب تجريبي', code: '1001' }] }, studentGrades: {},
  labProfile: { school: 'مدرسة تجريبية', admin: 'إدارة تجريبية', ministry: 'وزارة', year: '1447 هـ', semester: 'الفصل الدراسي الأول', grade: 'الثالث', subject: 'كيمياء', teacher: 'معلم تجريبي', principal: 'مدير تجريبي' },
  portfolioPro: { evidence: [], cv: {}, profile: {}, log: [] } };
(async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const f1 = path.join(os.tmpdir(), 'evidence-test.png'); fs.writeFileSync(f1, png);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((s) => { try { sessionStorage.setItem('mashati_auth', 't'); localStorage.setItem('mashati_v1', JSON.stringify(s)); } catch (e) {} }, STATE);
  await p.goto(URL); await p.waitForTimeout(1500);
  // 1) المكتبة
  await p.evaluate(() => window.mxEvidenceLibrary());
  await p.setInputFiles('[data-evlib] [data-up]', f1); await p.waitForTimeout(3000); 
  const n = await p.evaluate(() => state.portfolioPro.library.length);
  assert.strictEqual(n, 1, 'لم تُضف الصورة للمكتبة');
  assert(await p.$('[data-evlib] img'), 'لم تظهر المعاينة المصغرة');
  assert.strictEqual(await p.evaluate(() => state.portfolioPro.library[0].title), 'evidence-test');
  await p.evaluate(() => document.querySelector('[data-evlib]').remove());
  // 2) الاختيار من المكتبة داخل نموذج الشاهد
  await p.evaluate(() => { pfEdit(2, ''); }); await p.waitForTimeout(2500);
  await p.click('text=اختر من المكتبة'); await p.waitForTimeout(800); await p.click('[data-evlib] [data-pick]'); await p.waitForTimeout(800);
  assert.strictEqual(await p.evaluate(() => document.getElementById('pfF').files.length), 1, 'لم يُرفق الملف في النموذج');
  assert.strictEqual(await p.inputValue('#pfT'), 'evidence-test');
  await p.click('#pfSaveB'); await p.waitForTimeout(1500); const ev = await p.evaluate(() => ({ e: state.portfolioPro.evidence[0], lib: state.portfolioPro.library[0].fileId }));
  assert(ev.e && ev.e.fileId && ev.e.fileId !== ev.lib, 'الشاهد لم يحصل على نسخة مرفقة خاصة به');
  // 3) التوقيع والقالب الموحد
  await p.evaluate(() => { state.labProfile.sigTeacher = 'data:image/png;base64,' + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='; });
  const out = await p.evaluate(() => { const w = printWin(); w.document.open(); w.document.write('<html><head><title>تقرير</title></head><body><div class="pg"><h1>عنوان</h1></div><div class="pg"><h1>ثان</h1></div></body></html>'); w.document.close(); w.print = w.print; const d = w.document; let called = 0; try { w.print(); } catch (e) {} return { hd: d.querySelectorAll('.mxrt-hd').length, sig: d.querySelectorAll('.mxrt-sig').length, txt: d.body.textContent, img: d.querySelectorAll('.mxrt-sig img').length }; });
  assert.strictEqual(out.hd, 2, 'الترويسة يجب أن تظهر في كل صفحة'); assert.strictEqual(out.sig, 2);
  assert(out.txt.includes('معلم تجريبي') && out.txt.includes('مدير تجريبي') && out.txt.includes('مدرسة تجريبية'), 'الأسماء ناقصة');
  assert.strictEqual(out.img, 2, 'توقيع المعلم لم يظهر');
  // شهادات لا تُغلَّف
  const cert = await p.evaluate(() => { const w = printWin(); w.document.open(); w.document.write('<html><head><title>شهادات الدرجة الكاملة</title></head><body><div class="pg">x</div></body></html>'); w.document.close(); try { w.print(); } catch (e) {} return w.document.querySelectorAll('.mxrt-hd').length; });
  assert.strictEqual(cert, 0, 'الشهادات يجب ألا تحمل الترويسة');
  assert.deepStrictEqual(errs.filter(e => !/fonts|net::|ERR_/.test(e)), [], 'أخطاء جافاسكربت: ' + errs.join(' | '));
  console.log('✅ report-library'); await b.close();
})().catch(e => { console.error('❌', e.message); process.exit(1); });
