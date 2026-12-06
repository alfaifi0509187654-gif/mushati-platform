/* واجهة الطالب لواجبات الدروس: عرض الأسئلة بلا إجابات، تسليم، وإظهار الإجابات بعد الموعد.
   تسجيل دخول تجريبي بقاعدة محاكاة (لا اتصال بالقاعدة الحقيقية). */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const hash = Buffer.from(unescape(encodeURIComponent(JSON.stringify({ u: 'https://x.supabase.co', k: 'sb_publishable_test', o: '00000000-0000-0000-0000-0000000000aa' }))), 'binary').toString('base64');
const URL = 'file://' + path.join(__dirname, '..', 'index.html') + '?chat=1#' + hash;
const open1 = { id: 'h1', title: 'واجب الأحماض', lesson: '2-1', max_grade: 10, due: '2999-01-01', open: true, key: null, mine: null,
  questions: [{ id: 'a', q: 'ما لون ورقة تباع الشمس؟', options: ['أحمر', 'أزرق', 'أخضر'] }, { id: 'b', q: 'سؤال ثان', options: ['١', '٢'] }] };
const closed = { id: 'h2', title: 'واجب منتهٍ', lesson: '2-2', max_grade: 10, due: '2000-01-01', open: false, key: { a: 1 }, mine: { answers: { a: 0 }, score: 0, max: 10, correct: 0, total: 1, attempts: 1 },
  questions: [{ id: 'a', q: 'سؤال منتهٍ', options: ['خطأ', 'صحيح'] }] };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 420, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((data) => {
    window.__submits = [];
    var real; Object.defineProperty(window, '__mx', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { isOn: () => true, rpc: function (fn, a) {
        if (fn === 'mx_s_login') return Promise.resolve({ ok: true, token: '00000000-0000-0000-0000-000000000001', name: 'طالب تجريبي', class_key: 'g12_s1_أ' });
        if (fn === 'mx_s_hw_list') return Promise.resolve({ items: data.items });
        if (fn === 'mx_s_hw_submit') { window.__submits.push(a); return Promise.resolve({ ok: true, score: 5, max: 10, correct: 1, total: 2, attempts: 1 }); }
        if (fn === 'mx_s_inbox') return Promise.resolve({ name: 'طالب تجريبي', open: true, convs: [] });
        return Promise.resolve({ items: [], ok: true }); } }); } });
  }, { items: [open1, closed] });
  await p.goto(URL); await p.waitForTimeout(1800);
  await p.locator('input[type=text]:visible, input:not([type]):visible').first().fill('C01');
  await p.locator('input[type=password]:visible').first().fill('1234');
  await p.locator('button:visible', { hasText: /^\s*دخول\s*$/ }).first().click(); await p.waitForTimeout(2500);
  await p.evaluate(() => cxsTab('assignments')); await p.waitForTimeout(1500);
  let txt = await p.evaluate(() => document.body.innerText);
  assert(txt.includes('واجب الأحماض') && txt.includes('ما لون ورقة تباع الشمس'), 'الواجب المفتوح لا يظهر');
  assert(txt.includes('تسليم الواجب'), 'زر التسليم غير موجود');
  assert(txt.includes('انتهى الموعد') && txt.includes('✅'), 'الواجب المنتهي يجب أن يُظهر الإجابة الصحيحة');
  assert(!(await p.$('#cxHwOnline input[name^="hw_h2_"]:not([disabled])')), 'خيارات الواجب المنتهي يجب أن تكون معطلة');
  // تسليم بلا اختيار: لا يُرسَل
  await p.locator('button', { hasText: 'تسليم الواجب' }).first().click(); await p.waitForTimeout(500);
  assert.strictEqual(await p.evaluate(() => window.__submits.length), 0, 'يجب ألا يُرسل تسليم فارغ');
  // اختيار وتسليم
  // تحسينات الطالب: لا إشعار «وضع العرض فقط»، المتبقي للموعد، شريط التقدم، خلط ثابت للخيارات
  assert(txt.includes('عندك 1 واجب لم تسلّمه'), 'تذكير الواجبات غير المسلّمة داخل المنصة');
  assert(!txt.includes('وضع العرض فقط'), 'إشعار العرض فقط يجب ألا يظهر في الواجبات');
  assert(txt.includes('أجبت على 0 من 2'), 'شريط التقدم الابتدائي');
  const ord1 = await p.evaluate(() => Array.from(document.querySelectorAll('#cxHwOnline input[name="hw_h1_a"]')).map(i => i.value).join(','));
  assert.deepStrictEqual(ord1.split(',').sort(), ['0', '1', '2'], 'كل الخيارات موجودة بقيمها الأصلية');
  // اختيار بالقيمة الأصلية (لا بالموضع) ثم تقدم 1 من 2، والتسليم الناقص يمرّ بعد التأكيد
  p.on('dialog', d => d.accept());
  await p.evaluate(() => { document.querySelector('#cxHwOnline input[name="hw_h1_a"][value="1"]').click(); });
  assert((await p.evaluate(() => document.body.innerText)).includes('أجبت على 1 من 2'), 'شريط التقدم لا يتحدث');
  await p.evaluate(() => { document.querySelector('#cxHwOnline input[name="hw_h1_b"][value="1"]').click(); });
  assert((await p.evaluate(() => document.body.innerText)).includes('أجبت على 2 من 2'));
  await p.locator('button', { hasText: 'تسليم الواجب' }).first().click(); await p.waitForTimeout(1000);
  const sub = await p.evaluate(() => window.__submits);
  assert.strictEqual(sub.length, 1); assert.strictEqual(sub[0].p_id, 'h1'); assert.deepStrictEqual(sub[0].p_answers, { a: 1, b: 1 });
  assert(!JSON.stringify(sub).includes('answer"'), 'لا يجب إرسال حقل answer');
  const real = errs.filter(e => !/Fetch API/.test(e));
  assert.strictEqual(real.length, 0, 'أخطاء جافاسكربت: ' + real.join(' | '));
  await b.close(); console.log('homework student: OK');
})().catch(e => { console.error('homework student: FAIL', e.message); process.exit(1); });
