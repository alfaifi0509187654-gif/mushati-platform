/* Read-only-source recovery merge. No credentials, student data, requests or auto-save. */
(function (root) {
  'use strict';
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var safe = function (k) { return !['__proto__', 'constructor', 'prototype'].includes(k); };
  var object = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  function identity(x) {
    if (object(x) && x.id != null) return 'id:' + x.id;
    if (object(x) && x.seq != null) return 'seq:' + x.seq;
    return JSON.stringify(x);
  }
  function missing(target, source) {
    if (!object(target) || !object(source)) return;
    Object.keys(source).filter(safe).forEach(function (k) {
      if (!own(target, k) || target[k] == null) target[k] = clone(source[k]);
      else if (object(target[k]) && object(source[k])) missing(target[k], source[k]);
      else if (Array.isArray(target[k]) && Array.isArray(source[k])) {
        var ids = new Set(target[k].map(identity));
        source[k].forEach(function (row) { var id = identity(row); if (!ids.has(id)) { target[k].push(clone(row)); ids.add(id); } });
      }
    });
  }
  function archive(state, field, rows, key) {
    if (!Array.isArray(state[field])) state[field] = [];
    var ids = new Set(state[field].map(key));
    (rows || []).forEach(function (r) { var id = key(r); if (!ids.has(id)) { state[field].push(clone(r)); ids.add(id); } });
  }
  var fields = ['attendance','attHistory','behavior','studentGrades','homework','exams','research','worksheets','finalExams',
    'sessionModes','chapterAttempts','groups','groupScores','lastLogin','studentPoints','lessonProgress','lessonStats',
    'lessonConfig','lessonFormative','notes','followups','followupDone','followupCleared','followupLevels','learningStyles',
    'classDashboard','classStreak','messages','notifications','portfolio','activity','schedule','operationLog','curriculum',
    'lessonContents','lessonApproval','importedLessons','contentSources','lessonPresentations','questionBank','curriculumImports'];
  function recover(current, sources, deleteIds) {
    if (!object(current) || !object(current.classes)) throw new Error('Invalid current state');
    sources = sources || {};
    var next = clone(current), stats = { removed: 0, gradesInserted: 0, gradesUnresolved: 0, duplicateExamCopies: 0 };
    var deleted = new Set((next.deletedStudentIds || []).concat(deleteIds || []).map(String));
    next.deletedStudentIds = Array.from(deleted);
    Object.keys(next.classes).filter(safe).forEach(function (ck) {
      next.classes[ck] = next.classes[ck].filter(function (s) { if (deleted.has(String(s.id))) { stats.removed++; return false; } return true; });
    });
    var roster = new Map();
    Object.keys(next.classes).filter(safe).forEach(function (ck) { next.classes[ck].forEach(function (s) { roster.set(String(s.id), ck); }); });
    var old = sources.oldState || {};
    fields.forEach(function (k) { if (old[k] != null) { var one = {}; one[k] = old[k]; missing(next, one); } });
    // A removed roster is never re-created. Preserve orphan history, not orphan accounts.
    archive(next, 'recoveredGradeItems', sources.grades, function (r) { return r.student_id + '|' + r.item_key; });
    archive(next, 'recoveredMessages', sources.messages, function (r) { return String(r.seq); });
    archive(next, 'recoveredNotifications', sources.notifications, function (r) { return String(r.id); });
    archive(next, 'recoveredAttendanceRecords', sources.attendanceRecords, function (r) { return r.student_id + '|' + r.session_id; });
    archive(next, 'recoveredAttempts', sources.attempts, function (r) { return String(r.id); });
    next.studentGrades = next.studentGrades || {};
    next.exams = next.exams || {};
    function insertGrade(map, id, record) { if (!own(map, id) || map[id] == null) { map[id] = record; stats.gradesInserted++; } }
    // Process canonical remote exam rows before rounded local copies; keep both original records in the archive.
    var rows = (sources.grades || []).slice().sort(function (a, b) { return (a.category === 'quiz' ? 1 : 0) - (b.category === 'quiz' ? 1 : 0); });
    rows.forEach(function (r) {
      var sid = String(r.student_id), ck = roster.get(sid);
      if (!ck) { stats.gradesUnresolved++; return; }
      if (!safe(sid) || !safe(ck) || r.value === null || r.value === '') return;
      var value = Number(r.value), max = r.max == null ? null : Number(r.max);
      if (!Number.isFinite(value) || (max !== null && !Number.isFinite(max))) return;
      var cg = next.studentGrades[ck] = next.studentGrades[ck] || {};
      var rec = { value: value, max: max, at: r.updated_at, ts: Date.parse(r.updated_at) || 0, sourceItemKey: r.item_key };
      if (['participation','research','worksheets','activity','exam_average'].includes(r.category)) {
        var type = r.category === 'exam_average' ? 'examsTotal' : r.category;
        if (!object(cg[type])) cg[type] = {};
        insertGrade(cg[type], sid, rec);
      } else if (r.category === 'final') {
        next.finalExams = next.finalExams || {}; next.finalExams[ck] = next.finalExams[ck] || {};
        insertGrade(next.finalExams[ck], sid, rec);
      } else if (r.category === 'exam' || r.category === 'quiz') {
        var ex = next.exams[ck] = next.exams[ck] || { chapters: [], quizzes: [] };
        if (!Array.isArray(ex.quizzes)) ex.quizzes = [];
        var id = String(r.item_key).replace(/^(exam|quiz):/, '');
        if (!safe(id) || !(max > 0)) return;
        var q = ex.quizzes.find(function (x) { return String(x.id) === id || String(x.sourceExamId || '') === id; });
        if (!q && r.category === 'quiz' && ex.quizzes.some(function (x) { return x.recoveredCanonical && x.title === r.title && x.grades && x.grades[sid] != null; })) {
          stats.duplicateExamCopies++; return;
        }
        if (!q) { q = { id: id, title: r.title, maxGrade: max, date: (r.updated_at || '').slice(0, 10), grades: {}, recoveredCanonical: r.category === 'exam' }; ex.quizzes.push(q); }
        if (!object(q.grades)) q.grades = {};
        insertGrade(q.grades, sid, rec);
      }
    });
    // Derive historical attendance only from timestamped source records, never from today's date.
    next.attHistory = next.attHistory || {};
    Object.keys(next.attendance || {}).filter(safe).forEach(function (ck) {
      Object.keys(next.attendance[ck] || {}).filter(safe).forEach(function (session) {
        Object.keys(next.attendance[ck][session] || {}).filter(safe).forEach(function (sid) {
          var r = next.attendance[ck][session][sid]; if (!r || !r.ts || !roster.has(sid)) return;
          var d = new Date(r.ts); if (!Number.isFinite(d.getTime())) return;
          var day = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
          var key = day + '|' + session;
          next.attHistory[ck] = next.attHistory[ck] || {};
          next.attHistory[ck][key] = next.attHistory[ck][key] || {};
          if (!own(next.attHistory[ck][key], sid)) next.attHistory[ck][key][sid] = clone(r);
        });
      });
    });
    // Grade recovery does not fabricate behavior events, resend messages, or mark notifications read.
    return { state: next, stats: stats, changed: JSON.stringify(next) !== JSON.stringify(current) };
  }
  var api = { recover: recover, fillMissing: missing };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MxDataRecovery = api;
})(typeof window === 'object' ? window : globalThis);
