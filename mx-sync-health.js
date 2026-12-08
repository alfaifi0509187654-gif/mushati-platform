/* لوحة صحة المزامنة: تعرض حالة حفظ الدرجات والبيانات في السحابة من أرقام حقيقية فقط.
   لا تغيّر أي بيانات. تقرأ mx_t_sync_health وحالة طابور الدرجات على هذا الجهاز. */
(function () {
  'use strict';
  if (window.__MX_MODE || window.__mxSyncHealth) return;
  window.__mxSyncHealth = true;

  var D = { data: null, err: null, at: 0, loading: false };

  function x() { return window.__mx; }
  function on() { try { return !!(x() && x().isOn && x().isOn()); } catch (e) { return false; } }
  function loc() { try { return window.mxGradeSyncState ? window.mxGradeSyncState() : null; } catch (e) { return null; } }

  function ago(iso) {
    if (!iso) return null;
    var t = Date.parse(iso); if (!t) return null;
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'قبل لحظات';
    var m = Math.round(s / 60); if (m < 60) return 'قبل ' + m + ' دقيقة';
    var h = Math.round(m / 60); if (h < 48) return 'قبل ' + h + ' ساعة';
    return 'قبل ' + Math.round(h / 24) + ' يوم';
  }
  function ageHours(iso) { var t = Date.parse(iso || ''); return t ? (Date.now() - t) / 36e5 : null; }
  function num(v) { var n = Number(v); return isFinite(n) ? n.toLocaleString('en-US') : '—'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function load() {
    if (D.loading || !on()) return;
    D.loading = true;
    x().rpc('mx_t_sync_health', {}).then(function (r) {
      if (r && r.error) throw new Error(r.error);
      D.data = r; D.err = null; D.at = Date.now();
    }).catch(function (e) { D.err = String((e && e.message) || e); }).then(function () { D.loading = false; paint(); });
  }

  function model() {
    var d = D.data, l = loc() || { pending: 0, quarantined: 0 }, rows = [], level = 'ok', notes = [];
    function bump(l2) { if (l2 === 'bad' || (l2 === 'warn' && level === 'ok')) level = l2; }
    if (!d) return { level: D.err ? 'bad' : 'wait', rows: [], notes: D.err ? ['تعذر قراءة حالة السحابة: ' + D.err] : [] };

    var g = d.grades || {}, st = d.state || {}, os = d.onsite || {}, s = d.students || {}, w = d.watch || {};

    var pend = l.pending || 0, quar = l.quarantined || 0;
    rows.push({ k: 'درجات بانتظار الإرسال من هذا الجهاز', v: num(pend), s: pend ? 'warn' : 'ok' });
    if (pend) { bump('warn'); notes.push('يوجد ' + pend + ' درجة لم تصل إلى السحابة بعد. اضغط «إعادة الإرسال الآن».'); }
    rows.push({ k: 'درجات محجوزة لوجود خلل فيها', v: num(quar), s: quar ? 'bad' : 'ok' });
    if (quar) { bump('bad'); notes.push(quar + ' درجة حُجزت على الجهاز لأن الخادم رفضها. تُعاد المحاولة تلقائيًا ثلاث مرات.'); }

    rows.push({ k: 'آخر حفظ للدرجات في السحابة', v: ago(g.last_item_update) || 'لا يوجد', s: 'ok' });
    rows.push({ k: 'درجات فشلت معالجتها (24 ساعة)', v: num(g.failed_items_24h), s: Number(g.failed_items_24h) ? 'bad' : 'ok' });
    if (Number(g.failed_items_24h)) { bump('bad'); notes.push('رفض الخادم ' + g.failed_items_24h + ' درجة خلال 24 ساعة.'); }

    var sh = ageHours(st.saved_at);
    rows.push({ k: 'آخر حفظ لبيانات المنصة', v: ago(st.saved_at) || 'لا يوجد', s: sh != null && sh > 72 ? 'warn' : 'ok' });
    if (sh != null && sh > 72) { bump('warn'); notes.push('لم تُحفظ بيانات المنصة في السحابة منذ أكثر من 3 أيام.'); }

    var bk = d.backup || {}, bh = ageHours(bk.last_created);
    rows.push({ k: 'آخر نسخة احتياطية تلقائية', v: (ago(bk.last_created) || 'لا توجد') + (bk.days_kept ? ' · ' + num(bk.days_kept) + ' يوم محفوظ' : ''), s: bh == null || bh > 48 ? 'warn' : 'ok' });
    if (bh == null || bh > 48) { bump('warn'); notes.push('لا توجد نسخة احتياطية تلقائية خلال آخر يومين.'); }
    rows.push({ k: 'آخر تحديث للحضور الحضوري', v: ago(os.last_update) || 'لا يوجد', s: 'ok' });
    rows.push({ k: 'طلاب نشطون / مؤرشفون', v: num(s.active) + ' / ' + num(s.archived), s: 'ok' });
    rows.push({ k: 'طلاب بانتظار التفعيل', v: num(s.waiting_activation), s: 'ok' });
    rows.push({ k: 'إشعارات أُرسلت للطلاب (24 ساعة)', v: num(g.notifications_24h), s: 'ok' });

    rows.push({ k: 'تغييرات حالة الطلاب (24 ساعة)', v: num(w.state_changes_24h), s: Number(w.state_changes_24h) ? 'warn' : 'ok' });
    var kicked = Number(w.sessions_ended_active_students_24h) || 0;
    rows.push({ k: 'جلسات أُنهيت لطلاب نشطين (24 ساعة)', v: num(kicked), s: kicked ? 'warn' : 'ok' });
    if (kicked) { bump('warn'); notes.push('أُنهيت ' + kicked + ' جلسة لطلاب ما زالوا نشطين. التفاصيل في سجل الجلسات.'); }

    return { level: level, rows: rows, notes: notes };
  }

  var LBL = { ok: 'سليم', warn: 'يحتاج انتباه', bad: 'يحتاج تدخل', wait: 'جارٍ الفحص' };

  function build() {
    var m = model();
    var h = '<div class="msh-head"><div><h3>صحة المزامنة</h3><small>حفظ الدرجات والبيانات في السحابة · أرقام حقيقية</small></div>' +
      '<span class="msh-pill msh-' + m.level + '">' + LBL[m.level] + '</span></div>';
    if (m.notes.length) h += '<ul class="msh-notes">' + m.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
    if (m.rows.length) {
      h += '<div class="msh-grid">' + m.rows.map(function (r) {
        return '<div class="msh-cell msh-c-' + r.s + '"><small>' + esc(r.k) + '</small><b>' + esc(r.v) + '</b></div>';
      }).join('') + '</div>';
    } else if (!D.err) h += '<div class="msh-empty">جارٍ قراءة الحالة من السحابة…</div>';
    h += '<div class="msh-act"><button type="button" class="msh-btn" data-a="flush">إعادة الإرسال الآن</button>' +
      '<button type="button" class="msh-btn msh-sec" data-a="refresh">تحديث الحالة</button>' +
      '<button type="button" class="msh-btn msh-sec" data-a="log">سجل الجلسات وحالة الطلاب</button>' +
      '<span class="msh-at">' + (D.at ? 'آخر فحص: ' + ago(new Date(D.at).toISOString()) : '') + '</span></div>';
    return h;
  }

  function root() {
    var r = document.getElementById('mxSyncHealth'); if (r) return r;
    var anchor = document.getElementById('madrasatiSyncContent');
    if (!anchor || !anchor.parentNode) return null;
    r = document.createElement('section'); r.id = 'mxSyncHealth'; r.dir = 'rtl'; r.setAttribute('aria-label', 'صحة المزامنة');
    anchor.parentNode.insertBefore(r, anchor); return r;
  }

  function paint() {
    var pg = document.getElementById('page-madrasatiSync'); if (!pg) return;
    var r = root(); if (!r) return;
    r.innerHTML = build();
    var f = r.querySelector('[data-a="flush"]'), rf = r.querySelector('[data-a="refresh"]');
    if (f) f.onclick = function () { try { if (window.mxGradeFlushNow) window.mxGradeFlushNow(); } catch (e) {} setTimeout(load, 2500); };
    if (rf) rf.onclick = load;
    var lg = r.querySelector('[data-a="log"]'); if (lg) lg.onclick = openLog;
  }

  var HOW = { deleted: 'حُذفت', expired_early: 'أُنهيت' };
  var WHY = { student_inactive: 'الطالب موقوف', student_archived: 'الطالب مؤرشف', student_inactive2: 'الطالب غير نشط', student_missing: 'الطالب غير موجود', student_still_active: 'الطالب نشط (راجع المصدر)' };
  function st2(o) { if (!o) return '—'; return (o.active === false ? 'موقوف' : 'نشط') + ' / ' + (o.archive_status === 'archived' ? 'مؤرشف' : o.archive_status === 'inactive' ? 'غير نشط' : 'عادي'); }
  function tb(head, rows) { return '<div class="msh-tw"><table class="msh-t"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + head.length + '" class="msh-none">لا توجد سجلات بعد. تبدأ التسجيل من الآن.</td></tr>') + '</tbody></table></div>'; }
  function when(iso) { var t = Date.parse(iso || ''); return t ? new Date(t).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' }) : '—'; }
  function openLog() {
    var m = document.getElementById('mxShLog'); if (m) m.remove();
    m = document.createElement('div'); m.id = 'mxShLog'; m.className = 'msh-modal'; m.dir = 'rtl';
    m.innerHTML = '<div class="msh-mb"><header><h3>سجل الجلسات وحالة الطلاب</h3><button type="button" class="msh-x" aria-label="إغلاق">✕</button></header><div id="mxShLogBody">جارٍ التحميل…</div></div>';
    document.body.appendChild(m);
    m.onclick = function (e) { if (e.target === m || (e.target.classList && e.target.classList.contains('msh-x'))) m.remove(); };
    Promise.all([x().rpc('mx_t_student_state_log', { p_limit: 50 }), x().rpc('mx_t_session_end_log', { p_limit: 50 })]).then(function (a) {
      var s1 = (a[0] && a[0].rows) || [], s2 = (a[1] && a[1].rows) || [];
      document.getElementById('mxShLogBody').innerHTML =
        '<h4>تغييرات حالة الطلاب</h4>' + tb(['الوقت', 'الطالب', 'قبل', 'بعد', 'المصدر'], s1.map(function (r) { return [when(r.at), r.name || r.student_id, st2(r.before_data), st2(r.after_data), String(r.source || '').slice(0, 60)]; })) +
        '<h4>جلسات الطلاب التي أُنهيت</h4>' + tb(['الوقت', 'الطالب', 'ما حدث', 'السبب', 'المصدر'], s2.map(function (r) { return [when(r.ended_at), r.name || r.student_id, HOW[r.how] || r.how, WHY[r.reason] || r.reason, String(r.source || '').slice(0, 60)]; }));
    }).catch(function (e) { var b = document.getElementById('mxShLogBody'); if (b) b.textContent = 'تعذر تحميل السجل: ' + ((e && e.message) || e); });
  }

  var css = '.msh-modal{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}.msh-mb{background:#fff;color:#0f172a;border-radius:16px;max-width:760px;width:100%;max-height:88vh;overflow:auto;padding:18px}.msh-mb header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.msh-mb h3{margin:0}.msh-mb h4{margin:14px 0 6px;font-size:13px;color:#475569}.msh-x{border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;cursor:pointer}.msh-tw{overflow-x:auto}.msh-t{width:100%;border-collapse:collapse;font-size:12.5px}.msh-t th{text-align:right;color:#64748b;padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap}.msh-t td{padding:7px 8px;border-bottom:1px solid #f1f5f9;vertical-align:top}.msh-none{text-align:center;color:#94a3b8;padding:14px}' +
    '#mxSyncHealth{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:14px;color:#0f172a;box-shadow:0 6px 18px rgba(15,23,42,.04)}' +
    '#mxSyncHealth *{box-sizing:border-box}.msh-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:10px}.msh-head h3{margin:0;font-size:15px}.msh-head small{display:block;color:#64748b;font-size:11.5px;margin-top:2px}' +
    '.msh-pill{flex:none;font-size:12px;font-weight:800;padding:3px 12px;border-radius:99px;border:1px solid currentColor}.msh-ok{color:#15803d;background:#f0fdf4}.msh-warn{color:#b45309;background:#fffbeb}.msh-bad{color:#be123c;background:#fff1f2}.msh-wait{color:#475569;background:#f1f5f9}' +
    '.msh-notes{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13px}.msh-notes li{background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:10px;padding:8px 12px}' +
    '.msh-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}.msh-cell{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:2px;min-width:0}.msh-cell small{color:#64748b;font-size:11.5px;font-weight:700}.msh-cell b{font-size:16px;font-variant-numeric:tabular-nums}' +
    '.msh-c-warn{border-color:#fde68a;background:#fffbeb}.msh-c-bad{border-color:#fecdd3;background:#fff1f2}.msh-c-bad b{color:#be123c}' +
    '.msh-empty{color:#94a3b8;font-size:13px;padding:12px;text-align:center;background:#f8fafc;border-radius:10px}' +
    '.msh-act{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}.msh-btn{border:0;background:#0f766e;color:#fff;border-radius:9px;padding:8px 14px;font:inherit;font-size:13px;font-weight:800;cursor:pointer}.msh-sec{background:#fff;color:#0f766e;border:1px solid #e2e8f0}.msh-at{margin-inline-start:auto;font-size:11.5px;color:#94a3b8}' +
    '@media (prefers-color-scheme:dark){html[data-theme="dark"] #mxSyncHealth{background:#16222d;border-color:#26364a;color:#e8eef3}html[data-theme="dark"] .msh-cell{background:#0f1820;border-color:#26364a}html[data-theme="dark"] .msh-head small,html[data-theme="dark"] .msh-cell small{color:#93a3b8}}';
  var sty = document.createElement('style'); sty.textContent = css; document.head.appendChild(sty);

  function boot() {
    if (typeof window.navigate === 'function' && !window.navigate.__msh) {
      var orig = window.navigate;
      window.navigate = function (pg) { var r = orig.apply(this, arguments); try { if (pg === 'madrasatiSync') setTimeout(function () { paint(); if (!D.at || Date.now() - D.at > 15000) load(); }, 80); } catch (e) {} return r; };
      window.navigate.__msh = true;
    }
    setTimeout(function () { paint(); load(); }, 3000);
    setInterval(function () {
      var home = document.getElementById('page-madrasatiSync');
      if (!home || !home.offsetParent) return;
      if (!document.getElementById('mxSyncHealth')) paint();
      if (Date.now() - D.at > 60000) load(); else paint();
    }, 20000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.mxSyncHealthRefresh = load;
})();
