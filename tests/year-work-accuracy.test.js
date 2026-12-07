/* دقة أعمال السنة: من لم يختبر لا يأخذ صفرًا، ولا تقريب وسيط، والنسبة المعروضة من 60 حتى يُرصد النهائي. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto(URL); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    CD.classKey = 'k'; CD.students = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    CD.state = { yearWorkWeights: { participation: 10, homework: 10, research: 10, exams: 15, activity: 5, worksheets: 10, finalExam: 40 }, finalExams: {},
      studentGrades: { k: { participation: { a: { value: 8 }, b: { value: 8 }, c: { value: 8 } }, research: { a: { value: 5 } }, worksheets: { a: { value: 10 } },
        examsTotal: { a: { value: 14.44 }, b: { value: 14.25 } },
        homework: { assignments: [{ id: 'h', maxGrade: 10, due: '2000-01-01', grades: { a: { value: 10 }, b: { value: 8 } } }] } } } };
    return ['a', 'b', 'c'].map(id => cdCalcStudentYearWork(id));
  });
  const [a, bb, c] = r;
  assert.strictEqual(c.examTaken, false, 'لم يختبر: لا درجة اختبار'); assert.strictEqual(c.ywPoints, 8, 'من لم يختبر لا يُحسب له صفر مخفيّ ولا يُخصم منه شيء غير المرصود');
  assert.strictEqual(a.ywPoints, 8 + 5 + 10 + 10 + 14.44, 'مجموع دقيق بلا تقريب وسيط'); assert.strictEqual(a.ywPoints, 47.44);
  assert.strictEqual(bb.ywPoints, 8 + 8 + 14.25, 'واجب 8 من 10 ودرجة اختبار 14.25');
  assert.strictEqual(a.shownPercent, a.yearWorkPercent, 'قبل رصد النهائي تُعرض نسبة أعمال السنة من 60');
  assert.strictEqual(a.yearWorkPercent, Math.round(47.44 / 60 * 100));
  // الاختبار الذي لم يُؤدَّ لا يدخل المتوسط في التبويب القديم
  const t = await p.evaluate(() => {
    stuOpenClass = 'c1';
    state.exams = { c1: { chapters: [
      { id: 'e1', chapterIndex: 0, maxGrade: 15, online: { examId: 'x1', startsAt: '2000-01-01', yearworkMax: 15 }, grades: { s1: { value: 15 } } },
      { id: 'e2', chapterIndex: 1, maxGrade: 15, online: { examId: 'x2', startsAt: '2000-01-01', yearworkMax: 15 }, grades: {} }], quizzes: [] } };
    return [getStudentTop3Average('s1'), getStudentTop3Average('s2')];
  });
  assert.strictEqual(t[0].avg, 100, 'يُحسب على الاختبار المؤدّى فقط'); assert.strictEqual(t[0].submittedCount, 1);
  assert.strictEqual(t[1].avg, null, 'لم يختبر أي اختبار: لا متوسط');
  assert.deepStrictEqual(errs, [], 'أخطاء: ' + errs.join('|'));
  await b.close(); console.log('year-work accuracy: OK');
})().catch(e => { console.error(e); process.exit(1); });
