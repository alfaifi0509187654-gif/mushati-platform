/* منصة المشاطي — دمج نسختين من بيانات المعلم دون حذف أي عنصر.
 * mxMergeStates(local, cloud) تُرجع نسخة جديدة تجمع محتوى الطرفين:
 *  - المفاتيح والعناصر الموجودة في طرف واحد تُحفظ كما هي.
 *  - المصفوفات تُدمج بالمعرّف (id) إن وُجد، وإلا بالاتحاد دون تكرار.
 *  - السجلات البسيطة التي تحمل وقتًا (at / updatedAt ...) يفوز الأحدث منها في الطرفين.
 *  - القيم المفردة المتعارضة تأخذ قيمة الجهاز الحالي (local).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.mxMergeStates = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TS_KEYS = ['updatedAt', 'updated_at', 'modifiedAt', 'savedAt', 'at', 'ts', 'time', 'createdAt'];
  var ID_KEYS = ['id', '_id', 'studentId', 'student_id', 'key'];
  var LOCAL_ONLY = { page: 1, lastLogin: 1, labActiveCourse: 1 };
  var LOG_KEYS = { operationLog: 2000, activity: 2000, notifications: 2000 };

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function clone(x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); }
  function tsOf(o) {
    for (var i = 0; i < TS_KEYS.length; i++) {
      var v = o[TS_KEYS[i]];
      if (typeof v === 'number' && isFinite(v)) return v;
      if (typeof v === 'string') { var t = Date.parse(v); if (!isNaN(t)) return t; }
    }
    return NaN;
  }
  function isLeaf(o) { return Object.keys(o).every(function (k) { return o[k] === null || typeof o[k] !== 'object'; }); }
  function idOf(item) {
    if (!isObj(item)) return undefined;
    for (var i = 0; i < ID_KEYS.length; i++) {
      var v = item[ID_KEYS[i]];
      if (typeof v === 'string' || typeof v === 'number') return ID_KEYS[i] + ':' + v;
    }
    return undefined;
  }
  // الأرشفة لها الأولوية دائمًا: إذا كان الطالب/السجل مؤرشفًا في أي من النسختين يبقى مؤرشفًا بعد الدمج، فلا يعيده دمجٌ إلى القوائم.
  var ARCH_KEYS = ['status', 'archiveStatus', 'archive_status', 'statusReason', 'archivedAt', 'archiveReason', '_archived', '_archivedAt', '_archiveReason'];
  function isArch(o) { return isObj(o) && (o.archiveStatus === 'archived' || o.archive_status === 'archived' || o.status === 'archived' || o._archived === true); }
  function archivedWins(res, a, b) {
    var src = isArch(a) ? a : (isArch(b) ? b : null);
    if (!src || !isObj(res)) return res;
    ARCH_KEYS.forEach(function (k) { if (k in src) res[k] = clone(src[k]); });
    return res;
  }
  function mergeArrays(a, b, key) {
    var withIds = a.concat(b).every(function (x) { return idOf(x) !== undefined; });
    var out = [];
    if (withIds && (a.length || b.length)) {
      var map = {};
      a.forEach(function (x) { var id = idOf(x); if (map[id] === undefined) { map[id] = out.length; out.push(clone(x)); } else out[map[id]] = merge(out[map[id]], x, key); });
      b.forEach(function (x) { var id = idOf(x); if (map[id] === undefined) { map[id] = out.length; out.push(clone(x)); } else out[map[id]] = merge(out[map[id]], x, key); });
    } else {
      var seen = {};
      a.concat(b).forEach(function (x) { var s = JSON.stringify(x); if (!seen[s]) { seen[s] = 1; out.push(clone(x)); } });
    }
    if (LOG_KEYS[key] && out.length > LOG_KEYS[key]) out = out.slice(out.length - LOG_KEYS[key]);
    return out;
  }
  function merge(a, b, key) {
    if (a === undefined) return clone(b);
    if (b === undefined) return clone(a);
    if (Array.isArray(a) && Array.isArray(b)) return mergeArrays(a, b, key);
    if (isObj(a) && isObj(b)) {
      if (isLeaf(a) && isLeaf(b)) {
        var ta = tsOf(a), tb = tsOf(b);
        if (!isNaN(ta) && !isNaN(tb) && tb > ta) return archivedWins(clone(b), a, b);
        if (!isNaN(ta) && !isNaN(tb)) return archivedWins(clone(a), a, b);
      }
      var out = {};
      Object.keys(a).forEach(function (k) { out[k] = merge(a[k], b[k], k); });
      Object.keys(b).forEach(function (k) { if (!(k in out)) out[k] = clone(b[k]); });
      return archivedWins(out, a, b);
    }
    return clone(a); // قيمة مفردة أو اختلاف نوع: نفضّل بيانات الجهاز الحالي
  }
  return function mxMergeStates(local, cloud) {
    if (!isObj(local)) return clone(cloud);
    if (!isObj(cloud)) return clone(local);
    var out = {};
    Object.keys(local).forEach(function (k) { out[k] = LOCAL_ONLY[k] ? clone(local[k]) : merge(local[k], cloud[k], k); });
    Object.keys(cloud).forEach(function (k) { if (!(k in out)) out[k] = clone(cloud[k]); });
    return out;
  };
});
