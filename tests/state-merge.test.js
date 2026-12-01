const test = require('node:test'), assert = require('node:assert');
const merge = require('../state-merge.js');
test('attendance sessions from both sides are kept', () => {
  const l = { attendance: { k: { s_1: { _mode: 'remote', _cloudId: 'a' } } } };
  const c = { attendance: { k: { s_2: { _mode: 'onsite', st1: { status: 'present', at: '2026-11-02T08:00:00Z' } } } } };
  const m = merge(l, c);
  assert.deepStrictEqual(Object.keys(m.attendance.k).sort(), ['s_1', 's_2']);
});
test('student record: newer timestamp wins across sides', () => {
  const l = { attendance: { k: { s_1: { st1: { status: 'absent', at: '2026-11-02T08:00:00Z' } } } } };
  const c = { attendance: { k: { s_1: { st1: { status: 'present', at: '2026-11-02T09:00:00Z' } } } } };
  assert.strictEqual(merge(l, c).attendance.k.s_1.st1.status, 'present');
  assert.strictEqual(merge(c, l).attendance.k.s_1.st1.status, 'present');
});
test('arrays with ids merge by id, nothing dropped', () => {
  const l = { classes: { a: [{ id: '1', name: 'x' }, { id: '2', name: 'y' }] } };
  const c = { classes: { a: [{ id: '2', name: 'y', archived: true }, { id: '3', name: 'z' }] } };
  const m = merge(l, c).classes.a;
  assert.deepStrictEqual(m.map(s => s.id), ['1', '2', '3']);
  assert.strictEqual(m[1].archived, true);
});
test('plain arrays are unioned without duplicates', () => {
  const m = merge({ t: ['a', 'b'] }, { t: ['b', 'c'] });
  assert.deepStrictEqual(m.t, ['a', 'b', 'c']);
});
test('scalar conflicts prefer local; page is local only; inputs untouched', () => {
  const l = { settings: { theme: 'dark' }, page: 'home' }, c = { settings: { theme: 'light', lang: 'ar' }, page: 'grades' };
  const l0 = JSON.stringify(l), c0 = JSON.stringify(c);
  const m = merge(l, c);
  assert.deepStrictEqual(m.settings, { theme: 'dark', lang: 'ar' });
  assert.strictEqual(m.page, 'home');
  assert.strictEqual(JSON.stringify(l), l0); assert.strictEqual(JSON.stringify(c), c0);
});
test('keys only on one side survive', () => {
  const m = merge({ a: 1 }, { b: { c: [1] } });
  assert.deepStrictEqual(m, { a: 1, b: { c: [1] } });
});

test('الأرشفة لها الأولوية: طالب مؤرشف في نسخة يبقى مؤرشفًا بعد الدمج', () => {
  const local = { classes: { c1: [{ id: 's1', name: 'أ', status: 'active', archiveStatus: 'active', updatedAt: 200 }] } };
  const cloud = { classes: { c1: [{ id: 's1', name: 'أ', status: 'archived', archiveStatus: 'archived', statusReason: 'مكرر', updatedAt: 100 }] } };
  for (const [l, c] of [[local, cloud], [cloud, local]]) {
    const m = merge(l, c).classes.c1;
    assert.strictEqual(m.length, 1);
    assert.strictEqual(m[0].archiveStatus, 'archived');
    assert.strictEqual(m[0].status, 'archived');
  }
});
test('حصة حضور مؤرشفة تبقى مؤرشفة بعد الدمج', () => {
  const a = { attendance: { c1: { s_1: { _archived: true, _archivedAt: 5, x: { status: 'present', ts: 1 } } } } };
  const b = { attendance: { c1: { s_1: { x: { status: 'present', ts: 1 } } } } };
  assert.strictEqual(merge(b, a).attendance.c1.s_1._archived, true);
  assert.strictEqual(merge(a, b).attendance.c1.s_1._archived, true);
});
