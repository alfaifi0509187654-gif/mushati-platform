/* توحيد حساب أعمال السنة: الدالة المشتركة تطابق صيغة الخادم mx_scores60 + مكافأة الاستمرارية فوق 60 (سقف 60) */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = src.indexOf('function mxYearWorkCore('), b = src.indexOf('window.mxYearWorkCore=');
assert(a > 0 && b > a, 'mxYearWorkCore not found');
const window = {}; const core = new Function('window', src.slice(a, b) + ';return mxYearWorkCore;')(window);
const near = (x, y, m) => assert(Math.abs(x - y) < 1e-6, m + ': ' + x + ' vs ' + y);
const ck = 'c';
const S = (g, extra) => Object.assign({ yearWorkWeights: { participation: 10, homework: 10, research: 10, exams: 15, activity: 5, worksheets: 10 }, studentGrades: { [ck]: g } }, extra || {});
// 1) صيغة الخادم: بلا تقريب مبكر. مشاركة 8 + بحث 7 + أوراق 9 + واجب 17/20 + اختبارات 14.63/15 + نشاط يدوي 4
let r = core(S({ participation: { s: { value: 8 } }, research: { s: { value: 7 } }, worksheets: { s: { value: 9 } }, homework: { assignments: [{ maxGrade: 20, grades: { s: { value: 17 } } }] }, examsTotal: { s: { value: 14.63 } }, activity: { s: { value: 4, ts: 1 } } }), ck, 's');
near(r.base, 8 + 7 + 9 + 8.5 + 14.63 + 4, 'base'); near(r.total, r.base, 'no bonus'); assert.strictEqual(r.bonus, 0);
// 2) النشاط: الأحدث يفوز (يدوي ts=5 مقابل سلوك ts=3 → اليدوي؛ سلوك ts=9 → السلوك)
let st = S({ activity: { s: { value: 4, ts: 5 } } }, { behavior: { [ck]: { x: { s: [{ delta: 2, ts: 3 }] } } } });
near(core(st, ck, 's').activityValue, 4, 'manual newer');
st.behavior[ck].x.s[0].ts = 9; near(core(st, ck, 's').activityValue, 2, 'behavior newer');
// قيم خارج المدى تُقصّ 0–5
st = S({ activity: { s: { value: 9, ts: 1 } } }); near(core(st, ck, 's').activityValue, 5, 'clamp5');
// 3) المكافأة: 59.6 + 1 → 60 من 60 والمستخدم منها 0.4 فقط
r = core(S({ participation: { s: { value: 10 } }, research: { s: { value: 10 } }, worksheets: { s: { value: 10 } }, homework: { assignments: [{ maxGrade: 10, grades: { s: { value: 10 } } }] }, examsTotal: { s: { value: 14.6 } }, activity: { s: { value: 5, ts: 1 } } }, { streakBonus: { [ck]: { s: 1 } } }), ck, 's');
near(r.base, 59.6, 'base59.6'); near(r.total, 60, 'cap60'); near(r.bonusUsed, 0.4, 'bonusUsed'); assert.strictEqual(r.bonus, 1);
// 4) لا تتجاوز 60 مهما كانت المكافأة
r = core(S({ participation: { s: { value: 10 } } }, { streakBonus: { [ck]: { s: 99 } } }), ck, 's'); assert(r.total <= 60 + 1e-9); assert(r.total >= 10);
// 5) الاختبارات: الخادم أولاً ثم البديل المحلي؛ بلا شيء = 0
near(core(S({}), ck, 's', 80).parts.exams, 80, 'fallback'); near(core(S({ examsTotal: { s: { value: 15 } } }), ck, 's', 10).parts.exams, 100, 'server wins');
assert.strictEqual(core(S({}), ck, 's').total, 0);
console.log('✅ score-parity');
