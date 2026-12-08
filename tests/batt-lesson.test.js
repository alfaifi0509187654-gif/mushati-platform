/* درس البطاريات والتحليل الكهربائي المدمج: يُبنى، تعمل شرائحه وتفاعلاته، وأسئلته تطابق مفتاح الورقة. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'curriculum-lessons-source.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    showPage('batt');
    const sr = document.getElementById('battEmbedHost').shadowRoot, q = s => sr.querySelector(s), qa = s => Array.from(sr.querySelectorAll(s));
    const out = {};
    out.slides = qa('#slides-holder .slide').length; out.count = q('#slideCount').textContent;
    for (let i = 0; i < out.slides - 1; i++) q('#nextBtn').click();
    out.last = q('#slideCount').textContent; out.nextDisabled = q('#nextBtn').disabled;
    // بطاقات الاختيار
    q('.pick-row[data-group="sec"] .pick[data-k="pb"]').click();
    out.pb = q('#secCard').textContent;
    q('.pick-row[data-group="prim"] .pick[data-k="ag"]').click();
    out.ag = q('#primCard').textContent;
    // المركم
    q('.mode[data-mode="chg"]').click(); out.chg = q('#pbCaption').textContent + '|' + q('#devChg').style.display + '|' + q('#devDis').style.display;
    q('.mode[data-mode="dis"]').click(); out.dis = q('#devDis').style.display;
    // تطبيقات + داون
    qa('#appGrid .app-btn')[4].click(); out.app = q('#appCaption').textContent; out.apps = qa('#appGrid .app-btn').length;
    q('#slides-holder .hot[data-k="cat"]').dispatchEvent(new Event('click')); out.cat = q('#dnCaption').textContent;
    // صنّف: أجب بالصحيح للجميع
    q('.tab-btn[data-tab="sort"]').click();
    out.sortItems = qa('.sort-card').length;
    // الإجابة الخاطئة والصحيحة
    qa('.sort-card')[0].querySelectorAll('button')[1].click();
    out.wrongMarked = qa('.sort-card')[0].querySelectorAll('button.wrong').length + '/' + qa('.sort-card')[0].querySelectorAll('button.correct').length;
    out.score = q('#sortScore').textContent;
    // سؤال الساعات صُحّح إلى الفضة
    const sec = SECTIONS.find(s => s.id === 'batt');
    const w = sec.quiz.find(x => x[0].indexOf('تُستخدم في الساعات') > -1);
    out.watch = w[1][w[2]];
    out.quizN = sec.quiz.length;
    return out;
  });
  assert.strictEqual(r.slides, 10); assert.strictEqual(r.count, '1 / 10'); assert.strictEqual(r.last, '10 / 10'); assert.ok(r.nextDisabled);
  assert.ok(/H₂SO₄/.test(r.pb) && /أكسيد الرصاص IV/.test(r.pb), 'المركم الرصاصي من الكتاب');
  assert.ok(/أكسيد الفضة/.test(r.ag), 'بطارية الفضة');
  assert.ok(/شحن/.test(r.chg) && r.chg.endsWith('|') === false && r.dis === '', 'وضع الشحن/التفريغ');
  assert.strictEqual(r.apps, 5); assert.ok(/الألومنيوم/.test(r.app)); assert.ok(/الكاثود/.test(r.cat));
  assert.strictEqual(r.sortItems, 11); assert.strictEqual(r.wrongMarked, '1/1'); assert.strictEqual(r.score, '0 / 11');
  assert.strictEqual(r.watch, 'بطارية الفضة', 'الساعات: بطارية الفضة حسب مفتاح الورقة');
  assert.strictEqual(r.quizN, 27);
  assert.deepStrictEqual(errs.filter(e => !/html2canvas|jspdf|Failed to load/i.test(e)), [], 'لا أخطاء جافاسكربت');
  await b.close(); console.log('✓ batt-lesson');
})().catch(e => { console.error(e); process.exit(1); });
