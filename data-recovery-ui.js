/* Display recovered original records. No network requests and no educational record mutations. */
(function () {
  'use strict';
  if (window.__MX_MODE || typeof state !== 'object') return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function studentMap() { var out = {}; Object.keys(state.classes || {}).forEach(function (ck) { (state.classes[ck] || []).forEach(function (s) { out[s.id] = {name:s.name, ck:ck}; }); }); return out; }
  function day(s) { return String(s || '').slice(0, 10); }
  function show(kind, sid) {
    var ck = typeof CD === 'object' && CD && CD.classKey || (typeof stuOpenClass === 'string' ? stuOpenClass : '');
    var names = studentMap(), rows, title, html = '<p style="font-size:12px;color:#64748b">هذه نسخة من السجلات الأصلية، للعرض فقط؛ لا يعاد إرسال أي رسالة أو إشعار.</p>';
    function belongs(r) { var id = r.student_id || (String(r.conv || '').startsWith('dm:') ? String(r.conv).slice(3) : ''); return sid ? id === sid : !ck || (r.class_key === ck || names[id] && names[id].ck === ck); }
    if (kind === 'grades') {
      rows = (state.recoveredGradeItems || []).filter(belongs); title = 'الدرجات الأصلية المستردة';
      html += '<div style="overflow:auto"><table class="rep-table" style="width:100%"><thead><tr><th>الطالب</th><th>البند</th><th>القيمة الأصلية</th><th>التاريخ</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>'+esc(names[r.student_id] ? names[r.student_id].name : 'معرّف غير موجود في القائمة الحالية')+'</td><td>'+esc(r.title)+'</td><td dir="ltr">'+esc(r.value)+(r.max == null ? '' : ' / '+esc(r.max))+'</td><td>'+esc(day(r.updated_at))+'</td></tr>'; }).join('') + '</tbody></table></div>';
    } else if (kind === 'messages') {
      rows = (state.recoveredMessages || []).filter(belongs); title = 'سجل الرسائل الأصلي';
      html += rows.slice().reverse().map(function (r) { return '<div class="card" style="margin:6px 0"><b>'+esc(r.sender === 'teacher' ? 'المعلم' : r.sender_name || 'الطالب')+'</b> <small>'+esc(day(r.created_at))+'</small><p style="white-space:pre-wrap">'+esc(r.body)+'</p></div>'; }).join('');
    } else if (kind === 'attendance') {
      rows = (state.recoveredAttendanceRecords || []).filter(belongs); title = 'الحضور المحفوظ على الخادم';
      var labels={present:'حاضر',absent:'غائب',late:'متأخر',early_leave:'انصراف مبكر',late_early:'متأخر وانصراف مبكر'};
      html += '<div style="overflow:auto"><table class="rep-table" style="width:100%"><thead><tr><th>الطالب</th><th>الحالة الأصلية</th><th>نوع التحضير</th><th>التاريخ</th></tr></thead><tbody>'+rows.map(function(r){return '<tr><td>'+esc(names[r.student_id]?names[r.student_id].name:'معرّف غير موجود في القائمة الحالية')+'</td><td>'+esc(labels[r.status]||r.status)+'</td><td>'+esc(r.attendance_type==='remote'?'عن بعد':r.attendance_type)+'</td><td>'+esc(day(r.first_seen_at||r.created_at))+'</td></tr>';}).join('')+'</tbody></table></div>';
    } else if (kind === 'attempts') {
      rows=(state.recoveredAttempts||[]).filter(belongs);title='نتائج المحاولات الأصلية';
      html+='<div style="overflow:auto"><table class="rep-table" style="width:100%"><thead><tr><th>الطالب</th><th>الاختبار</th><th>الدرجة الخام الأصلية</th><th>التاريخ</th></tr></thead><tbody>'+rows.map(function(r){return '<tr><td>'+esc(names[r.student_id]?names[r.student_id].name:'معرّف غير موجود في القائمة الحالية')+'</td><td>'+esc(r.title)+'</td><td dir="ltr">'+esc(r.score)+' / '+esc(r.max_score)+'</td><td>'+esc(day(r.submitted_at))+'</td></tr>';}).join('')+'</tbody></table></div>';
    } else {
      rows = (state.recoveredNotifications || []).filter(belongs); title = 'الإشعارات الأصلية المستردة';
      html += rows.slice().reverse().map(function (r) { return '<div class="card" style="margin:6px 0"><b>'+esc(r.title)+'</b> <small>'+esc(day(r.created_at))+'</small><p style="white-space:pre-wrap">'+esc(r.body)+'</p><small>'+esc(r.read_at ? 'مقروء بحسب السجل الأصلي' : 'غير مقروء بحسب السجل الأصلي')+'</small></div>'; }).join('');
    }
    if (!rows.length) html += '<div class="cd-empty">لا توجد سجلات مستردة لهذا الاختيار.</div>';
    if (typeof cdOpenModal === 'function' && typeof CD === 'object' && CD) cdOpenModal(title, html);
    else if (typeof openModal === 'function') openModal(title, html, '<button class="btn btn-ghost" onclick="closeModal()">إغلاق</button>', {large:true});
  }
  window.mxShowRecoveredRecords = show;
  function toolbar(host) {
    if (!host || host.querySelector('.mx-recovered-records')) return;
    if (!(state.recoveredGradeItems || state.recoveredMessages || state.recoveredNotifications)) return;
    var d=document.createElement('div');d.className='mx-recovered-records';d.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:10px 0';
    [['grades','الدرجات الأصلية'],['messages','سجل الرسائل'],['notifications','الإشعارات'],['attendance','الحضور الأصلي'],['attempts','المحاولات الأصلية']].forEach(function(x){var b=document.createElement('button');b.className='btn btn-ghost btn-sm';b.textContent=x[1];b.onclick=function(){show(x[0]);};d.appendChild(b);});
    host.insertBefore(d,host.firstChild);
  }
  if(typeof cdRenderYearWorkTab==='function') {var render=cdRenderYearWorkTab;window.cdRenderYearWorkTab=function(){var r=render.apply(this,arguments);toolbar(document.getElementById('cdYearWorkBody'));return r;};}
  // Match the class assistant: a stored original exam total takes priority over recomputed copies.
  if(typeof calcExamsScore==='function') {var score=calcExamsScore;window.calcExamsScore=function(sid){var ck=typeof stuOpenClass==='string'?stuOpenClass:'';var g=state.studentGrades&&state.studentGrades[ck]&&state.studentGrades[ck].examsTotal&&state.studentGrades[ck].examsTotal[sid];if(g&&g.value!=null){var max=Number(g.max)||15;return {value:Number(g.value),max:max,count:1,percent:Number(g.value)/max*100};}return score.apply(this,arguments);};}
  function paint(){toolbar(document.getElementById('cdYearWorkBody'));}
  document.addEventListener('click',function(){setTimeout(paint,0);});paint();
})();
