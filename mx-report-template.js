/* قالب التقارير الموحّد: ترويسة رسمية واحدة + اسم المعلم والمدير + التوقيع، تُضاف تلقائياً لكل تقرير يُطبع عبر printWin.
   لا تلمس بيانات الدرجات. الإيقاف: localStorage.mx_rpt_tpl='off' */
(function(){
if(window.__MX_MODE)return;
try{if(localStorage.getItem('mx_rpt_tpl')==='off')return;}catch(e){}
var SKIP=/شهادة|شهادات|بيانات دخول|بطاقة/;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function abs(p){try{return new URL(p,location.href).href;}catch(e){return p;}}
function LP(){return (window.state&&state.labProfile)||{};}
function names(){var L=LP(),pr=(window.state&&state.profile)||{};return {teacher:L.teacher||pr.teacherName||'',principal:L.principal||'',school:L.school||pr.school||'',ministry:L.ministry||'المملكة العربية السعودية · وزارة التعليم',admin:L.admin||'',year:L.year||'',semester:L.semester||'',grade:L.grade||'',subject:L.subject||''};}
var CSS='.mxrt-hd{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:3px solid #0f766e;padding-bottom:8px;margin:0 0 12px;font-family:Tahoma,Arial,sans-serif;direction:rtl;color:#0f172a;font-size:11px;line-height:1.7}.mxrt-hd .c{text-align:center}.mxrt-hd img{height:48px;max-width:90px;object-fit:contain}.mxrt-hd b{color:#0f766e}.mxrt-sig{display:flex;justify-content:space-around;gap:20px;margin:26px 0 6px;page-break-inside:avoid;font-family:Tahoma,Arial,sans-serif;direction:rtl;font-size:12px}.mxrt-sig>div{flex:1;text-align:center}.mxrt-sig .r{color:#64748b;font-size:11px;font-weight:700;margin-bottom:4px}.mxrt-sig .n{font-weight:800}.mxrt-sig .s{height:56px;display:flex;align-items:flex-end;justify-content:center;border-bottom:1.5px solid #94a3b8;margin:4px 14px 6px}.mxrt-sig .s img{max-height:54px;max-width:160px}.mxrt-ft{text-align:center;color:#94a3b8;font-size:10px;margin:6px 0 0;font-family:Tahoma,Arial,sans-serif}.report-mast,.hd:not(.mxrt-hd){display:none!important}';
window.mxReportBrandHtml=function(){var n=names();
 return '<div class="mxrt-hd"><div><div>'+esc(n.ministry)+'</div><div>'+esc(n.admin)+'</div><b>'+esc(n.school)+'</b></div><div class="c"><img src="'+abs('assets/certificates/razi-logo.png')+'" alt=""></div><div style="text-align:left"><div>'+esc(n.subject)+(n.grade?' · '+esc(n.grade):'')+'</div><div>'+esc(n.semester)+(n.year?' · '+esc(n.year):'')+'</div><div>التاريخ: '+new Date().toLocaleDateString('ar-SA-u-nu-latn-ca-gregory')+'</div></div></div>';};
window.mxReportSignHtml=function(){var n=names(),L=LP();
 function box(role,name,img){return '<div><div class="r">'+role+'</div><div class="n">'+esc(name||'')+'</div><div class="s">'+(img?'<img src="'+img+'" alt="">':'')+'</div><div class="r">التوقيع</div></div>';}
 return '<div class="mxrt-sig">'+box('معلم المادة',n.teacher,L.sigTeacher)+box('مدير المدرسة',n.principal,L.sigPrincipal)+'</div>';};
function brand(d,title){try{if(!d||!d.body||d.body.getAttribute('data-mxrt'))return;if(SKIP.test(title||d.title||''))return;
 d.body.setAttribute('data-mxrt','1');var st=d.createElement('style');st.textContent=CSS;(d.head||d.body).appendChild(st);
 var hs=window.mxReportBrandHtml(),fs=window.mxReportSignHtml();
 var pages=[].slice.call(d.querySelectorAll('.pg'));if(!pages.length)pages=[d.querySelector('.report-page')||d.body];
 pages.forEach(function(host){var h=d.createElement('div');h.innerHTML=hs;var f=d.createElement('div');f.innerHTML=fs;host.insertBefore(h.firstChild,host.firstChild);host.appendChild(f.firstChild);});}catch(e){}}
var _pw=window.printWin;
if(typeof _pw==='function'){
 window.printWin=printWin=function(){var o=_pw.apply(this,arguments);if(!o||typeof o.print!=='function')return o;var p=o.print;o.print=function(){brand(o.document);return p.apply(this,arguments);};return o;};}
})();
