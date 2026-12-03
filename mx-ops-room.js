/* غرفة العمليات التعليمية — الصفحة الرئيسية لمنصة المشاطي
 * بيانات حقيقية فقط: الحالة المحلية المتزامنة + دوال المعلم الموجودة (قراءة فقط).
 * لا كتابة في قاعدة البيانات ولا تغيير في الصلاحيات. إن فشل أي جزء تظهر «غير متوفر» بدل رقم مختلق. */
(function () {
  'use strict';
  if (window.__mxOpsRoom) return;
  window.__mxOpsRoom = true;

  var F = { cls: 'all', days: 30 };
  var D = { grades: null, sessions: null, reports: {}, loading: false, err: {}, at: null };
  var CAT = { participation: 'المشاركة', homework: 'الواجبات', research: 'البحوث', worksheets: 'أوراق العمل', activity: 'النشاط', exams: 'الاختبارات' };
  var MAXPT = { participation: 10, homework: 10, research: 10, worksheets: 10, activity: 5, exams: 15 };
  var COLORS = { أ: '#0d9488', ب: '#2563eb', ج: '#7c3aed', د: '#ea580c', ه: '#be185d' };

  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function st() { return window.state || {}; }
  function secOf(ck) { return String(ck).split('_').pop(); }
  function clsKeys() { return Object.keys(st().classes || {}).sort(function (a, b) { return secOf(a).localeCompare(secOf(b), 'ar'); }); }
  function roster(ck) { try { return (window.reportStudentList ? window.reportStudentList(ck) : (st().classes[ck] || [])) || []; } catch (e) { return []; } }
  function selKeys() { var k = clsKeys(); return F.cls === 'all' ? k : k.filter(function (x) { return x === F.cls; }); }
  function round(n, d) { var m = Math.pow(10, d || 0); return Math.round(n * m) / m; }
  function pct(a, b) { return b > 0 ? Math.round(a * 100 / b) : null; }
  function fmt(v, suf) { return v == null || isNaN(v) ? '<span class="ops-na">غير متوفر</span>' : E(v) + (suf || ''); }
  function since() { return F.days > 0 ? Date.now() - F.days * 86400000 : 0; }

  /* ---------- الدرجات ---------- */
  function gradeItems() {
    var out = [];
    if (D.grades) return D.grades;
    var sg = st().studentGrades || {};
    Object.keys(sg).forEach(function (ck) {
      var c = (sg[ck] || {}).cloudGradeItems || {};
      Object.keys(c).forEach(function (sid) { Object.keys(c[sid] || {}).forEach(function (k) { var x = c[sid][k] || {}; out.push({ student_id: sid, class_key: ck, item_key: k, category: x.category, title: x.title, value: x.value, max: x.max, updated_at: x.updated_at }); }); });
    });
    return out;
  }
  function byStudent(items) {
    var m = {};
    items.forEach(function (g) { if (g && g.student_id) (m[g.student_id] = m[g.student_id] || []).push(g); });
    return m;
  }
  function score60(list) {
    var by = {}, s = 0;
    (list || []).forEach(function (g) { var c = g.category === 'exam_average' ? 'exam_average' : g.category; (by[c] = by[c] || []).push(g); });
    function ratio(a) { var v = Number(a.value), m = Number(a.max); return m > 0 && !isNaN(v) ? Math.min(v / m, 1) : 0; }
    ['participation', 'research', 'worksheets'].forEach(function (c) { var mx = 0; (by[c] || []).forEach(function (g) { mx = Math.max(mx, ratio(g)); }); s += mx * 10; });
    var hv = 0, hm = 0; (by.homework || []).forEach(function (g) { hv += Number(g.value) || 0; hm += Number(g.max) || 0; }); if (hm > 0) s += Math.min(hv / hm, 1) * 10;
    var act = 0; (by.activity || []).forEach(function (g) { if (Number(g.max) > 0) act = Math.max(act, Math.min(Number(g.value) || 0, 5)); }); s += act;
    var ex = (by.exam_average || [])[0]; if (ex && Number(ex.max) > 0) s += Math.min(Number(ex.value) / Number(ex.max), 1) * 15;
    else if ((by.exams || []).length) { var ev = 0, em = 0; by.exams.forEach(function (g) { ev += Number(g.value) || 0; em += Number(g.max) || 0; }); if (em > 0) s += Math.min(ev / em, 1) * 15; }
    return round(s, 2);
  }
  /* ---------- الحضور ---------- */
  function attRows() {
    var rows = [], t0 = since(), keys = selKeys(), want = {}; keys.forEach(function (k) { want[k] = 1; });
    (D.sessions || []).forEach(function (s) {
      if (!want[s.class_key]) return; var ts = Date.parse(s.starts_at); if (t0 && ts < t0) return;
      var r = D.reports[s.id]; if (!r || !r.items) return;
      r.items.forEach(function (it) { rows.push({ ck: s.class_key, sid: it.student_id, date: s.starts_at, status: normStatus(it.status), sess: s.id }); });
    });
    var A = st().attendance || {};
    keys.forEach(function (ck) {
      Object.keys(A[ck] || {}).forEach(function (sk) {
        var rec = A[ck][sk]; if (!rec || rec._mode === 'remote' || rec._archived) return;
        Object.keys(rec).forEach(function (sid) { if (sid.charAt(0) === '_') return; var v = rec[sid]; if (!v || !v.status) return; var ts = Date.parse(v.at || ''); if (t0 && ts && ts < t0) return; rows.push({ ck: ck, sid: sid, date: v.at || null, status: normStatus(v.status), sess: ck + sk }); });
      });
    });
    var ok = {}; keys.forEach(function (k) { roster(k).forEach(function (s) { ok[s.id] = 1; }); });
    return rows.filter(function (r) { return ok[r.sid]; });
  }
  function normStatus(s) { s = String(s || ''); if (s === 'absent') return 'absent'; if (s === 'late' || s === 'late_early') return 'late'; return 'present'; }

  /* ---------- المنهج ---------- */
  function curriculum() {
    var s = st(), cur = s.curriculum || {}, ap = s.lessonApproval || {}, out = [], total = 0, done = 0;
    Object.keys(cur).forEach(function (book) { ((cur[book] || {}).chapters || []).forEach(function (ch) { var l = ch.lessons || [], d = l.filter(function (x) { var a = ap[book + '::' + x.code]; return a && a.approved; }).length; total += l.length; done += d; out.push({ name: ch.name, total: l.length, done: d }); }); });
    return { chapters: out, total: total, done: done };
  }

  /* ---------- حساب اللوحة ---------- */
  function compute() {
    var items = gradeItems(), by = byStudent(items), keys = selKeys(), rows = attRows(), stuRows = [], perClass = {};
    var attBy = {}; rows.forEach(function (r) { var a = attBy[r.sid] = attBy[r.sid] || { p: 0, l: 0, a: 0 }; if (r.status === 'absent') a.a++; else if (r.status === 'late') a.l++; else a.p++; });
    keys.forEach(function (ck) {
      var list = roster(ck), pc = perClass[ck] = { n: list.length, sc: 0, scN: 0, p: 0, l: 0, a: 0, part: 0, partN: 0 };
      list.forEach(function (s) {
        var g = by[s.id] || [], has = g.length > 0, sc = has ? score60(g) : null, a = attBy[s.id] || { p: 0, l: 0, a: 0 };
        var pr = null; g.forEach(function (x) { if (x.category === 'participation' && Number(x.max) > 0) pr = Number(x.value) / Number(x.max) * 100; });
        stuRows.push({ id: s.id, name: s.name, code: s.code || s.username || '', ck: ck, sc: sc, pr: pr, a: a, g: g });
        if (has) { pc.sc += sc; pc.scN++; } if (pr != null) { pc.part += pr; pc.partN++; } pc.p += a.p; pc.l += a.l; pc.a += a.a;
      });
    });
    return { items: items, by: by, keys: keys, rows: rows, stu: stuRows, cls: perClass, cur: curriculum() };
  }

  /* ---------- رسوم SVG ---------- */
  function donut(parts, label) {
    var tot = parts.reduce(function (a, p) { return a + p.v; }, 0), R = 52, C = 2 * Math.PI * R, off = 0, h = '';
    if (!tot) return '<div class="ops-empty">لا توجد بيانات كافية</div>';
    parts.forEach(function (p) { var len = p.v / tot * C; h += '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + p.c + '" stroke-width="20" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"/>'; off += len; });
    return '<div class="ops-donut"><svg viewBox="0 0 140 140" role="img" aria-label="' + E(label) + '">' + h + '<text x="70" y="66" text-anchor="middle" class="ops-d-n">' + tot + '</text><text x="70" y="84" text-anchor="middle" class="ops-d-l">طالب</text></svg><ul>' + parts.map(function (p) { return '<li><i style="background:' + p.c + '"></i>' + E(p.l) + '<b>' + p.v + '</b></li>'; }).join('') + '</ul></div>';
  }
  function hbars(rows, max, unit) {
    if (!rows.length) return '<div class="ops-empty">لا توجد بيانات كافية</div>';
    return '<div class="ops-hb">' + rows.map(function (r) { var w = r.v == null ? 0 : Math.max(2, Math.min(100, r.v * 100 / (max || 100))); return '<div class="ops-hbr"' + (r.click ? ' data-k="' + E(r.click) + '"' : '') + '><span class="ops-hbl">' + E(r.l) + '</span><span class="ops-hbt"><i style="width:' + w + '%;background:' + (r.c || '#0d9488') + '"></i></span><b>' + (r.v == null ? '—' : E(r.t != null ? r.t : r.v) + (unit || '')) + '</b></div>'; }).join('') + '</div>';
  }
  function trend(rows) {
    var days = {}; rows.forEach(function (r) { if (!r.date) return; var d = String(r.date).slice(0, 10); var o = days[d] = days[d] || { p: 0, l: 0, a: 0 }; if (r.status === 'absent') o.a++; else if (r.status === 'late') o.l++; else o.p++; });
    var ks = Object.keys(days).sort().slice(-18); if (!ks.length) return '<div class="ops-empty">لا توجد جلسات حضور في هذه الفترة</div>';
    var W = 560, H = 190, pl = 30, pb = 26, bw = Math.min(26, (W - pl) / ks.length - 6), mx = 0; ks.forEach(function (k) { var o = days[k]; mx = Math.max(mx, o.p + o.l + o.a); });
    var h = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ops-svg" role="img" aria-label="الحضور والغياب حسب الأيام">';
    [0, .5, 1].forEach(function (f) { var y = H - pb - f * (H - pb - 14); h += '<line x1="' + pl + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="ops-grid"/><text x="' + (pl - 5) + '" y="' + (y + 3) + '" text-anchor="end" class="ops-ax">' + Math.round(f * mx) + '</text>'; });
    ks.forEach(function (k, i) { var o = days[k], x = pl + 8 + i * ((W - pl - 8) / ks.length), y = H - pb, sc = (H - pb - 14) / (mx || 1); [['a', '#e11d48'], ['l', '#f59e0b'], ['p', '#0d9488']].forEach(function (s) { var hh = o[s[0]] * sc; y -= hh; if (hh > 0) h += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + hh + '" rx="2" fill="' + s[1] + '"><title>' + k + ' — ' + ({ p: 'حضور', l: 'تأخر', a: 'غياب' }[s[0]]) + ': ' + o[s[0]] + '</title></rect>'; }); h += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" class="ops-ax">' + k.slice(5).replace('-', '/') + '</text>'; });
    return h + '</svg><div class="ops-leg"><span><i style="background:#0d9488"></i>حضور</span><span><i style="background:#f59e0b"></i>تأخر</span><span><i style="background:#e11d48"></i>غياب</span></div>';
  }
  function line(points) {
    if (points.length < 2) return '<div class="ops-empty">لا توجد نقاط كافية لرسم التطور</div>';
    var W = 520, H = 150, pl = 28, pb = 22, xs = points.map(function (p, i) { return pl + i * ((W - pl - 10) / (points.length - 1)); }), ys = points.map(function (p) { return 10 + (100 - p.v) / 100 * (H - pb - 14); });
    var d = xs.map(function (x, i) { return (i ? 'L' : 'M') + round(x, 1) + ' ' + round(ys[i], 1); }).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ops-svg" role="img" aria-label="تطور متوسط الدرجات"><line x1="' + pl + '" x2="' + W + '" y1="' + (10 + (H - pb - 14) / 2) + '" y2="' + (10 + (H - pb - 14) / 2) + '" class="ops-grid"/><path d="' + d + '" fill="none" stroke="#0d9488" stroke-width="2.5" stroke-linejoin="round"/>' + points.map(function (p, i) { return '<circle cx="' + xs[i] + '" cy="' + ys[i] + '" r="3.5" fill="#0d9488"><title>' + E(p.l) + ': ' + p.v + '%</title></circle><text x="' + xs[i] + '" y="' + (H - 6) + '" text-anchor="middle" class="ops-ax">' + E(p.l) + '</text>'; }).join('') + '<text x="' + (pl - 5) + '" y="16" text-anchor="end" class="ops-ax">100</text><text x="' + (pl - 5) + '" y="' + (H - pb) + '" text-anchor="end" class="ops-ax">0</text></svg>';
  }

  /* ---------- بناء الصفحة ---------- */
  function kpi(id, ico, label, val, sub, tone) { return '<button class="ops-kpi ' + (tone || '') + '" data-kpi="' + id + '"><small>' + ico + ' ' + label + '</small><strong>' + val + '</strong><em>' + sub + '</em></button>'; }
  function table(head, rows, cls) { if (!rows.length) return '<div class="ops-empty">لا توجد بيانات كافية</div>'; return '<div class="ops-tw"><table class="ops-t ' + (cls || '') + '"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
  function panel(title, body, cls, note) { return '<section class="ops-p ' + (cls || '') + '"><header><h3>' + title + '</h3>' + (note ? '<small>' + note + '</small>' : '') + '</header>' + body + '</section>'; }
  function stuRow(r, extra) { return '<tr data-sid="' + E(r.id) + '" data-ck="' + E(r.ck) + '"><td class="ops-nm">' + E(r.name) + '</td><td>' + E(secOf(r.ck)) + '</td>' + extra + '</tr>'; }

  function build() {
    var c = compute(), stu = c.stu, nStu = stu.length, scored = stu.filter(function (r) { return r.sc != null; });
    var avgSc = scored.length ? round(scored.reduce(function (a, r) { return a + r.sc; }, 0) / scored.length, 1) : null;
    var P = 0, L = 0, A = 0; stu.forEach(function (r) { P += r.a.p; L += r.a.l; A += r.a.a; }); var tot = P + L + A;
    var exams = {}; c.items.forEach(function (g) { if (g.category !== 'exam' || !Number(g.max)) return; if (F.cls !== 'all' && g.class_key !== F.cls && String(g.class_key).indexOf(F.cls) !== 0) return; var o = exams[g.item_key] = exams[g.item_key] || { t: g.title, n: 0, s: 0, ok: 0 }; var r = Number(g.value) / Number(g.max); o.n++; o.s += r; if (r >= .5) o.ok++; });
    var exList = Object.keys(exams).map(function (k) { return exams[k]; }), hwItems = c.items.filter(function (g) { return g.category === 'homework'; });
    var hwDone = hwItems.filter(function (g) { return Number(g.value) > 0; }).length;
    var partRows = stu.filter(function (r) { return r.pr != null; }), partAvg = partRows.length ? Math.round(partRows.reduce(function (a, r) { return a + r.pr; }, 0) / partRows.length) : null;
    var cu = c.cur, cuPct = pct(cu.done, cu.total);

    var h = '<div class="ops-bar"><div><h2>غرفة العمليات التعليمية</h2><p>بيانات حية من قاعدة منصة المشاطي · ' + (D.at ? 'آخر تحديث ' + new Date(D.at).toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : 'تحميل…') + (D.loading ? ' · جارٍ جلب الحضور والدرجات…' : '') + '</p></div><div class="ops-filters">' +
      '<label>الفصل<select id="opsCls"><option value="all">جميع الفصول</option>' + clsKeys().map(function (k) { return '<option value="' + E(k) + '"' + (F.cls === k ? ' selected' : '') + '>شعبة ' + E(secOf(k)) + '</option>'; }).join('') + '</select></label>' +
      '<label>الفترة<select id="opsDays">' + [[7, 'آخر 7 أيام'], [30, 'آخر 30 يومًا'], [90, 'آخر 90 يومًا'], [0, 'كل الفصل']].map(function (o) { return '<option value="' + o[0] + '"' + (F.days === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<button class="ops-btn" id="opsRef">🔄 تحديث</button><button class="ops-btn ops-pri" id="opsExp">⬇️ تصدير CSV</button></div></div>';
    var errs = Object.keys(D.err).filter(function (k) { return D.err[k]; });
    if (errs.length) h += '<div class="ops-warn">⚠️ تعذر تحميل: ' + errs.map(function (k) { return E(k); }).join('، ') + ' — الأرقام المرتبطة بها تظهر «غير متوفر» أو من النسخة المحلية.</div>';

    h += '<div class="ops-kpis">' +
      kpi('students', '👥', 'إجمالي الطلاب', nStu, F.cls === 'all' ? 'في ' + c.keys.length + ' فصول' : 'شعبة ' + E(secOf(F.cls))) +
      kpi('attendance', '📅', 'نسبة الحضور', tot ? pct(P + L, tot) + '%' : '<span class="ops-na">غير متوفر</span>', tot ? 'غياب ' + A + ' · تأخر ' + L : 'لا جلسات في الفترة', 'ok') +
      kpi('avg', '⭐', 'متوسط الدرجات', avgSc == null ? '<span class="ops-na">غير متوفر</span>' : '<bdi dir="ltr">' + avgSc + ' / 60</bdi>', avgSc == null ? 'لا درجات مرصودة' : pct(avgSc, 60) + '% من أعمال السنة') +
      kpi('curriculum', '📚', 'إنجاز المنهج', cuPct == null ? '<span class="ops-na">غير متوفر</span>' : cuPct + '%', cu.done + ' من ' + cu.total + ' درسًا معتمدًا') +
      kpi('exams', '📝', 'الاختبارات المنفذة', exList.length, exList.length ? 'تسليمات: ' + exList.reduce(function (a, e) { return a + e.n; }, 0) : 'لا اختبارات منفذة') +
      kpi('homework', '📋', 'الواجبات المسلمة', hwItems.length ? '<bdi dir="ltr">' + hwDone + ' / ' + hwItems.length + '</bdi>' : '<span class="ops-na">غير متوفر</span>', hwItems.length ? 'من البنود المرصودة' : 'لا واجبات مرصودة') +
      kpi('participation', '🙋', 'مستوى المشاركة', partAvg == null ? '<span class="ops-na">غير متوفر</span>' : partAvg + '%', partAvg == null ? 'لا درجات مشاركة' : 'متوسط درجة المشاركة') + '</div>';

    /* الحضور بالأيام + مقارنة الفصول */
    var clsBars = c.keys.map(function (k) { var o = c.cls[k]; return { l: 'شعبة ' + secOf(k), v: o.scN ? round(o.sc / o.scN / 60 * 100, 1) : null, t: o.scN ? '\u200E' + round(o.sc / o.scN, 1) + '/60' : null, c: COLORS[secOf(k)] || '#0d9488', click: k }; });
    var clsAtt = c.keys.map(function (k) { var o = c.cls[k], t = o.p + o.l + o.a; return { l: 'شعبة ' + secOf(k), v: t ? pct(o.p + o.l, t) : null, t: t ? pct(o.p + o.l, t) + '%' : null, c: COLORS[secOf(k)] || '#0d9488', click: k }; });
    h += '<div class="ops-grid2">' + panel('📅 الحضور والغياب حسب الأيام', trend(c.rows), 'ops-w2', 'كل عمود جلسة · يشمل الحضور عن بُعد والحضوري') +
      panel('🏫 مقارنة أداء الفصول', '<h4>متوسط أعمال السنة (من 60)</h4>' + hbars(clsBars, 100, '') + '<h4>نسبة الحضور</h4>' + hbars(clsAtt, 100, ''), '') + '</div>';

    /* توزيع المستويات + الاختبارات + المنهج */
    var bands = [{ l: 'ممتاز 90%+', c: '#0d9488', v: 0 }, { l: 'جيد جدًا 75–89', c: '#2563eb', v: 0 }, { l: 'جيد 60–74', c: '#f59e0b', v: 0 }, { l: 'يحتاج دعمًا <60', c: '#e11d48', v: 0 }];
    scored.forEach(function (r) { var p = r.sc / 60 * 100; bands[p >= 90 ? 0 : p >= 75 ? 1 : p >= 60 ? 2 : 3].v++; });
    var wk = {}; c.items.forEach(function (g) { if (!g.updated_at || !Number(g.max) || g.category === 'exam_average') return; if (F.cls !== 'all' && g.class_key !== F.cls) return; var d = new Date(g.updated_at); var key = new Date(d.getTime() - d.getUTCDay() * 86400000).toISOString().slice(5, 10).replace('-', '/'); var o = wk[key] = wk[key] || { s: 0, n: 0, k: new Date(d.getTime() - d.getUTCDay() * 86400000).toISOString().slice(0, 10) }; o.s += Math.min(Number(g.value) / Number(g.max), 1); o.n++; });
    var wpts = Object.keys(wk).map(function (k) { return { l: k, v: Math.round(wk[k].s / wk[k].n * 100), k: wk[k].k }; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; }).slice(-8);
    h += '<div class="ops-grid3">' + panel('🎯 توزيع مستويات الطلاب', donut(bands, 'توزيع مستويات الطلاب'), '', 'حسب درجة أعمال السنة') +
      panel('📈 تطور الدرجات', line(wpts), '', 'متوسط نسبة البنود المرصودة أسبوعيًا') +
      panel('📝 تحليل الاختبارات', hbars(exList.map(function (e) { return { l: e.t, v: Math.round(e.s / e.n * 100), t: Math.round(e.s / e.n * 100) + '% · نجاح ' + pct(e.ok, e.n) + '%', c: '#6366f1' }; }), 100, ''), '', 'متوسط النتيجة ونسبة النجاح (≥50%)') + '</div>';

    h += '<div class="ops-grid3">' + panel('📚 إنجاز المنهج والأبواب', hbars(cu.chapters.map(function (x) { return { l: x.name.replace(/^الفصل [^:]+:\s*/, ''), v: pct(x.done, x.total) || 0, t: '\u200E' + x.done + '/' + x.total, c: '#0ea5e9' }; }), 100, ''), '', 'دروس معتمدة من إجمالي كل باب') +
      panel('📋 الواجبات والتسليم', hwItems.length ? hbars(c.keys.map(function (k) { var it = hwItems.filter(function (g) { return g.class_key === k; }), dn = it.filter(function (g) { return Number(g.value) > 0; }).length; return { l: 'شعبة ' + secOf(k), v: it.length ? pct(dn, it.length) : null, t: it.length ? dn + '/' + it.length : null, c: COLORS[secOf(k)] }; }), 100, '') : '<div class="ops-empty">لا توجد واجبات مرصودة بعد، لذلك لا تظهر نسبة تسليم.</div>', '') +
      panel('🙋 المشاركة والتحفيز', hbars(c.keys.map(function (k) { var o = c.cls[k]; return { l: 'شعبة ' + secOf(k), v: o.partN ? Math.round(o.part / o.partN) : null, t: o.partN ? Math.round(o.part / o.partN) + '%' : null, c: COLORS[secOf(k)] }; }), 100, '') + '<p class="ops-note">فتح المايك: لا يوجد مصدر بيانات مسجَّل له حاليًا.</p>', '') + '</div>';

    /* الجداول */
    var rank = scored.slice().sort(function (a, b) { return b.sc - a.sc; }).slice(0, 10).map(function (r, i) { return stuRow(r, '<td>' + (i + 1) + '</td><td><b>' + r.sc + '</b> / 60</td>'); });
    var part = partRows.slice().sort(function (a, b) { return b.pr - a.pr; }).slice(0, 8).map(function (r) { return stuRow(r, '<td>' + Math.round(r.pr) + '%</td>'); });
    var absn = stu.filter(function (r) { return r.a.a > 0; }).sort(function (a, b) { return b.a.a - a.a.a; }).slice(0, 8).map(function (r) { return stuRow(r, '<td class="ops-bad">' + r.a.a + '</td><td>' + r.a.l + '</td>'); });
    var need = stu.filter(function (r) { return (r.sc != null && r.sc / 60 < .5) || r.a.a >= 3; }).sort(function (a, b) { return (a.sc == null ? 99 : a.sc) - (b.sc == null ? 99 : b.sc); }).slice(0, 10).map(function (r) { return stuRow(r, '<td>' + (r.sc == null ? '—' : '<bdi dir="ltr">' + r.sc + '/60</bdi>') + '</td><td>' + (r.a.a >= 3 ? 'غياب ' + r.a.a : '') + (r.sc != null && r.sc / 60 < .5 ? ' درجات منخفضة' : '') + '</td>'); });
    h += '<div class="ops-grid2">' + panel('🏆 ترتيب الطلاب حسب الأداء', table(['الطالب', 'الفصل', '#', 'الدرجة'], rank), '') + panel('🙋 الأكثر مشاركة', table(['الطالب', 'الفصل', 'المشاركة'], part), '') + '</div>';
    h += '<div class="ops-grid2">' + panel('🚪 الأكثر غيابًا', table(['الطالب', 'الفصل', 'غياب', 'تأخر'], absn), '') + panel('🧭 يحتاجون متابعة', table(['الطالب', 'الفصل', 'الدرجة', 'السبب'], need), '') + '</div>';

    /* التنبيهات + الأنشطة */
    var al = [];
    stu.filter(function (r) { return r.a.a >= 3; }).sort(function (a, b) { return b.a.a - a.a.a; }).slice(0, 5).forEach(function (r) { al.push({ t: 'bad', i: '🚨', x: 'غياب متكرر: ' + r.name + ' (' + r.a.a + ' جلسات) — شعبة ' + secOf(r.ck), id: r.id, ck: r.ck }); });
    stu.filter(function (r) { return r.sc != null && r.sc / 60 < .4; }).sort(function (a, b) { return a.sc - b.sc; }).slice(0, 4).forEach(function (r) { al.push({ t: 'warn', i: '📉', x: 'انخفاض الأداء: ' + r.name + ' (' + r.sc + ' من 60) — شعبة ' + secOf(r.ck), id: r.id, ck: r.ck }); });
    if (!hwItems.length) al.push({ t: 'info', i: 'ℹ️', x: 'لا توجد واجبات مرصودة، لذلك لا يمكن تحديد واجبات متأخرة.' });
    var okIds = {}; stu.forEach(function (r) { okIds[r.id] = 1; });
    var ev = (st().operationLog || []).filter(function (o) { return !o.studentId || okIds[o.studentId]; }).slice(0, 6).map(function (o) { return { x: (o.studentName ? E(o.studentName) + ' · ' : '') + E(o.note || o.type || ''), at: o.at }; });
    (st().activity || []).slice(0, 3).forEach(function (a) { ev.push({ x: E(a.text), at: a.ts }); });
    h += '<div class="ops-grid2">' + panel('🔔 التنبيهات الذكية', al.length ? '<ul class="ops-al">' + al.map(function (a) { return '<li class="' + a.t + '"' + (a.id ? ' data-sid="' + E(a.id) + '" data-ck="' + E(a.ck) + '"' : '') + '><i>' + a.i + '</i><span>' + E(a.x) + '</span></li>'; }).join('') + '</ul>' : '<div class="ops-empty">لا تنبيهات حاليًا ✅</div>', '') +
      panel('🕘 أحدث الأنشطة والتغييرات', ev.length ? '<ul class="ops-ev">' + ev.map(function (e) { return '<li>' + e.x + '<small>' + (e.at ? new Date(e.at).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' }) : '') + '</small></li>'; }).join('') + '</ul>' : '<div class="ops-empty">لا أنشطة مسجلة</div>', '') + '</div>';
    return { html: h, c: c, stats: { P: P, L: L, A: A, exList: exList, avgSc: avgSc } };
  }

  /* ---------- النوافذ والتفاصيل ---------- */
  function modal(title, body) {
    var m = document.getElementById('opsModal'); if (m) m.remove();
    m = document.createElement('div'); m.id = 'opsModal'; m.className = 'ops-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div class="ops-mb"><header><h3>' + title + '</h3><button class="ops-x" aria-label="إغلاق">✕</button></header><div class="ops-mc">' + body + '</div></div>';
    m.addEventListener('click', function (e) { if (e.target === m || e.target.className === 'ops-x') m.remove(); });
    document.body.appendChild(m);
  }
  function studentModal(id, ck) {
    var r = (LAST && LAST.c.stu || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var parts = {}; r.g.forEach(function (g) { var c = g.category === 'exam_average' ? 'exams' : g.category; if (!CAT[c] || g.category === 'exam') return; var o = parts[c] = parts[c] || { v: 0, m: 0 }; if (c === 'homework') { o.v += Number(g.value) || 0; o.m += Number(g.max) || 0; } else { o.v = Math.max(o.v, Number(g.value) || 0); o.m = Math.max(o.m, Number(g.max) || 0); } });
    var rows = Object.keys(CAT).map(function (k) { var o = parts[k]; return { l: CAT[k], v: o && o.m ? Math.round(o.v / o.m * 100) : null, t: o && o.m ? '\u200E' + round(o.v, 2) + '/' + o.m : null, c: '#0d9488' }; });
    var a = r.a;
    modal(E(r.name), '<p class="ops-note">شعبة ' + E(secOf(ck)) + ' · الكود ' + E(r.code || '—') + '</p><div class="ops-mk"><div><b>' + (r.sc == null ? '—' : r.sc) + '</b><small>من 60</small></div><div><b>' + a.p + '</b><small>حضور</small></div><div><b>' + a.l + '</b><small>تأخر</small></div><div><b class="' + (a.a ? 'ops-bad' : '') + '">' + a.a + '</b><small>غياب</small></div></div><h4>تفصيل أعمال السنة</h4>' + hbars(rows, 100, '') + '<div class="ops-ma"><button class="ops-btn ops-pri" data-open="' + E(ck) + '">فتح شعبة ' + E(secOf(ck)) + '</button></div>');
  }
  function kpiModal(k) {
    if (!LAST) return; var c = LAST.c, T = { students: 'الطلاب حسب الفصل', attendance: 'الحضور حسب الفصل', avg: 'متوسط الدرجات حسب الفصل', participation: 'المشاركة حسب الفصل' }[k];
    if (['students', 'attendance', 'avg', 'participation'].indexOf(k) < 0) { var map = { curriculum: 'تفصيل الأبواب موجود في بطاقة «إنجاز المنهج» أدناه.', exams: 'تفصيل الاختبارات موجود في بطاقة «تحليل الاختبارات» أدناه.', homework: 'تفصيل الواجبات موجود في بطاقة «الواجبات والتسليم» أدناه.' }; modal('تفاصيل المؤشر', '<p>' + (map[k] || '') + '</p>'); return; }
    var rows = c.keys.map(function (x) { var o = c.cls[x], t = o.p + o.l + o.a; var v = k === 'students' ? o.n + ' طالبًا' : k === 'attendance' ? (t ? pct(o.p + o.l, t) + '% (غياب ' + o.a + ')' : 'غير متوفر') : k === 'avg' ? (o.scN ? round(o.sc / o.scN, 1) + ' / 60' : 'غير متوفر') : (o.partN ? Math.round(o.part / o.partN) + '%' : 'غير متوفر'); return '<tr><td>شعبة ' + E(secOf(x)) + '</td><td>' + v + '</td></tr>'; });
    modal(T, table(['الفصل', 'القيمة'], rows));
  }

  /* ---------- جلب البيانات (قراءة فقط) ---------- */
  function X() { return window.__mx && window.__mx.isOn && window.__mx.isOn() ? window.__mx : null; }
  function load(force) {
    var x = X(); if (!x) { D.err['الاتصال السحابي'] = true; return Promise.resolve(); }
    if (D.loading) return Promise.resolve(); D.loading = true; D.err = {}; paint();
    var p1 = x.rpc('mx_t_grade_items', {}).then(function (r) { if (r && r.items) D.grades = r.items; else D.err['الدرجات'] = true; }, function () { D.err['الدرجات'] = true; });
    var p2 = x.rpc('mx_t_remote_sessions_list', { p_class_key: null }).then(function (r) { D.sessions = (r && r.items) || []; if (!r || !r.items) D.err['جلسات الحضور'] = true; }, function () { D.err['جلسات الحضور'] = true; D.sessions = D.sessions || []; });
    return Promise.all([p1, p2]).then(function () {
      var t0 = since(), need = (D.sessions || []).filter(function (s) { return (!t0 || Date.parse(s.starts_at) >= t0) && (force || !D.reports[s.id]); }), i = 0, bad = 0;
      function worker() { if (i >= need.length) return Promise.resolve(); var s = need[i++]; return x.rpc('mx_t_remote_report', { p_session_id: s.id }).then(function (r) { if (r && r.items) D.reports[s.id] = r; else bad++; }, function () { bad++; }).then(worker); }
      return Promise.all([worker(), worker(), worker(), worker()]).then(function () { if (bad) D.err['بعض تقارير الحضور'] = true; });
    }).then(function () { D.at = Date.now(); D.loading = false; paint(); }, function () { D.loading = false; D.at = Date.now(); paint(); });
  }

  /* ---------- الرسم والربط ---------- */
  var LAST = null;
  function root() {
    var r = document.getElementById('opsRoom'); if (r) return r;
    var anchor = document.getElementById('homeStats'); if (!anchor || !anchor.parentNode) return null;
    r = document.createElement('div'); r.id = 'opsRoom'; anchor.parentNode.insertBefore(r, anchor); return r;
  }
  function paint() {
    var home = document.getElementById('page-home'), r = root(); if (!home || !r) return;
    try { LAST = build(); r.innerHTML = LAST.html; home.classList.add('ops-on'); bind(r); }
    catch (e) { home.classList.remove('ops-on'); r.innerHTML = ''; try { console.warn('ops-room', e); } catch (x) {} }
  }
  function bind(r) {
    var s1 = r.querySelector('#opsCls'), s2 = r.querySelector('#opsDays');
    if (s1) s1.onchange = function () { F.cls = s1.value; paint(); };
    if (s2) s2.onchange = function () { F.days = Number(s2.value); paint(); load(false); };
    var rf = r.querySelector('#opsRef'); if (rf) rf.onclick = function () { D.reports = {}; load(true); };
    var ex = r.querySelector('#opsExp'); if (ex) ex.onclick = exportCsv;
    r.querySelectorAll('[data-kpi]').forEach(function (b) { b.onclick = function () { kpiModal(b.getAttribute('data-kpi')); }; });
    r.querySelectorAll('tr[data-sid],li[data-sid]').forEach(function (n) { n.onclick = function () { studentModal(n.getAttribute('data-sid'), n.getAttribute('data-ck')); }; });
    r.querySelectorAll('.ops-hbr[data-k]').forEach(function (n) { n.onclick = function () { F.cls = n.getAttribute('data-k'); paint(); }; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-open]'); if (!b) return; var ck = b.getAttribute('data-open'), m = document.getElementById('opsModal'); if (m) m.remove(); try { navigate('classes'); setTimeout(function () { if (typeof openStudentSection === 'function') openStudentSection(ck); }, 80); } catch (x) {} });
  function exportCsv() {
    if (!LAST) return; var rows = [['الفصل', 'الطالب', 'الكود', 'درجة أعمال السنة من 60', 'حضور', 'تأخر', 'غياب']];
    LAST.c.stu.forEach(function (r) { rows.push([secOf(r.ck), r.name, r.code, r.sc == null ? '' : r.sc, r.a.p, r.a.l, r.a.a]); });
    var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'ghurfat-al-amaliyat-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  var css = '#page-home.ops-on>.hero,#page-home.ops-on>#homeStats,#page-home.ops-on>#homeAlerts,#page-home.ops-on>#homeRanking,#page-home.ops-on>#homeAnalytics,#page-home.ops-on>.card:last-of-type{display:none!important}' +
    '#opsRoom{display:flex;flex-direction:column;gap:14px;margin-bottom:16px;color:#0f172a}#opsRoom *{box-sizing:border-box}' +
    '.ops-bar{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;background:linear-gradient(120deg,#0f766e,#14b8a6);color:#fff;border-radius:18px;padding:18px 22px}.ops-bar h2{margin:0;font-size:22px}.ops-bar p{margin:4px 0 0;font-size:12.5px;opacity:.92}' +
    '.ops-filters{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.ops-filters label{display:flex;flex-direction:column;font-size:11px;gap:3px;font-weight:700}.ops-filters select{border:0;border-radius:9px;padding:8px 10px;font:inherit;font-size:13px;background:#fff;color:#0f172a;min-width:120px}' +
    '.ops-btn{border:1px solid #e2e8f0;background:#fff;color:#0f766e;border-radius:9px;padding:8px 13px;font:inherit;font-size:13px;font-weight:800;cursor:pointer}.ops-btn.ops-pri{background:#172554;border-color:#172554;color:#fff}.ops-bar .ops-btn{border:0}' +
    '.ops-warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:12px;padding:10px 14px;font-size:13px}' +
    '.ops-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}@media (min-width:1180px){.ops-kpis{grid-template-columns:repeat(7,1fr)}}.ops-kpi{text-align:right;font:inherit;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:13px 14px;cursor:pointer;display:flex;flex-direction:column;gap:3px;border-top:3px solid #0d9488;box-shadow:0 6px 18px rgba(15,23,42,.05)}.ops-kpi:hover{transform:translateY(-1px);box-shadow:0 10px 22px rgba(15,23,42,.09)}.ops-kpi small{color:#64748b;font-weight:700;font-size:12px}.ops-kpi strong{font-size:24px;line-height:1.2;font-variant-numeric:tabular-nums}.ops-kpi em{font-style:normal;color:#64748b;font-size:11.5px}' +
    '.ops-na{font-size:13px;color:#94a3b8;font-weight:700}' +
    '.ops-grid2{display:grid;grid-template-columns:1.2fr 1fr;gap:12px}.ops-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.ops-p{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;min-width:0;box-shadow:0 6px 18px rgba(15,23,42,.04)}.ops-p header{margin-bottom:10px}.ops-p h3{margin:0;font-size:15px}.ops-p header small{display:block;color:#64748b;font-size:11.5px;margin-top:2px}.ops-p h4{margin:10px 0 6px;font-size:12.5px;color:#475569}.ops-p h4:first-of-type{margin-top:0}' +
    '.ops-svg{width:100%;height:auto;display:block}.ops-grid{stroke:#e2e8f0;stroke-width:1}.ops-ax{font-size:10px;fill:#94a3b8}.ops-leg{display:flex;gap:14px;font-size:12px;color:#475569;margin-top:6px}.ops-leg i,.ops-donut i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:5px}' +
    '.ops-donut{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.ops-donut svg{width:140px;flex:none}.ops-d-n{font-size:26px;font-weight:800;fill:#0f172a}.ops-d-l{font-size:11px;fill:#64748b}.ops-donut ul{list-style:none;margin:0;padding:0;font-size:12.5px;display:flex;flex-direction:column;gap:6px;flex:1;min-width:130px}.ops-donut li{display:flex;align-items:center}.ops-donut li b{margin-inline-start:auto}' +
    '.ops-hb{display:flex;flex-direction:column;gap:8px}.ops-hbr{display:grid;grid-template-columns:minmax(70px,34%) 1fr auto;gap:8px;align-items:center;font-size:12.5px}.ops-hbr[data-k]{cursor:pointer}.ops-hbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ops-hbt{height:10px;background:#f1f5f9;border-radius:6px;overflow:hidden;display:block}.ops-hbt i{display:block;height:100%;border-radius:6px}.ops-hbr b{font-variant-numeric:tabular-nums;font-size:12px;white-space:nowrap}' +
    '.ops-tw{overflow-x:auto}.ops-t{width:100%;border-collapse:collapse;font-size:12.5px}.ops-t th{text-align:right;color:#64748b;font-weight:700;padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap}.ops-t td{padding:7px 8px;border-bottom:1px solid #f1f5f9}.ops-t tr[data-sid]{cursor:pointer}.ops-t tr[data-sid]:hover{background:#f0fdfa}.ops-nm{font-weight:700}.ops-bad{color:#e11d48;font-weight:800}' +
    '.ops-al,.ops-ev{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;font-size:13px}.ops-al li{display:flex;gap:9px;align-items:flex-start;padding:9px 11px;border-radius:10px;background:#f8fafc;border-inline-start:4px solid #94a3b8}.ops-al li[data-sid]{cursor:pointer}.ops-al li.bad{background:#fff1f2;border-color:#e11d48}.ops-al li.warn{background:#fffbeb;border-color:#f59e0b}.ops-al li.info{background:#eff6ff;border-color:#3b82f6}.ops-ev li{padding:8px 0;border-bottom:1px dashed #e2e8f0;display:flex;justify-content:space-between;gap:10px}.ops-ev small{color:#94a3b8;white-space:nowrap}' +
    '.ops-empty{color:#94a3b8;font-size:13px;padding:14px;text-align:center;background:#f8fafc;border-radius:10px}.ops-note{font-size:12px;color:#64748b;margin:8px 0 0}' +
    '.ops-modal{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}.ops-mb{background:#fff;border-radius:16px;max-width:520px;width:100%;max-height:88vh;overflow:auto;padding:18px}.ops-mb header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.ops-mb h3{margin:0}.ops-x{border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:14px}.ops-mk{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.ops-mk div{background:#f8fafc;border-radius:10px;padding:10px;text-align:center}.ops-mk b{display:block;font-size:20px}.ops-mk small{color:#64748b;font-size:11px}.ops-ma{margin-top:14px;text-align:center}' +
    '@media (max-width:900px){.ops-grid2,.ops-grid3{grid-template-columns:1fr}.ops-bar{padding:14px}.ops-filters{width:100%}.ops-filters label{flex:1}.ops-filters select{width:100%;min-width:0}.ops-hbr{grid-template-columns:minmax(60px,32%) 1fr auto}}';
  var sty = document.createElement('style'); sty.textContent = css; document.head.appendChild(sty);

  function boot() {
    if (typeof window.renderHome === 'function' && !window.renderHome.__ops) {
      var orig = window.renderHome;
      window.renderHome = function () { var r = orig.apply(this, arguments); try { paint(); if (!D.at && !D.loading) load(false); } catch (e) {} return r; };
      window.renderHome.__ops = true;
    }
    setTimeout(function () { paint(); load(false); }, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.mxOpsRoomRefresh = function () { D.reports = {}; return load(true); };
})();
