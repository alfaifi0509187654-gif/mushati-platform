/* مكتبة الشواهد داخل ملف الإنجاز + إعدادات التوقيع والاعتماد.
   - الصور والملفات تُحفظ في مخزن الوسائط الحالي (mediaPut) وتُنسخ مع النسخ الاحتياطي كباقي المرفقات.
   - عند إضافة شاهد: زر «اختر من المكتبة» يضع الملف في خانة المرفق دون تغيير منطق الحفظ.
   وحدة معزولة؛ إيقافها: localStorage.mx_evlib='off' */
(function(){
if(window.__MX_MODE)return;
try{if(localStorage.getItem('mx_evlib')==='off')return;}catch(e){}
var STD=['عام (بلا معيار)','1 · أداء الواجبات الوظيفية','2 · التفاعل مع المجتمع المهني','3 · التفاعل مع أولياء الأمور','4 · التنويع في استراتيجيات التدريس','5 · تحسين نتائج المتعلمين','6 · إعداد وتنفيذ خطة التعلم','7 · توظيف تقنيات ووسائل التعلم','8 · تهيئة بيئة التعلم','9 · الإدارة الصفية','10 · تحليل نتائج المتعلمين','11 · تنويع أساليب التقويم'];
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function PP(){return (window.state&&state.portfolioPro)||null;}
function LIB(){var p=PP();if(!p)return null;if(!Array.isArray(p.library))p.library=[];return p.library;}
function persist(){try{if(typeof window.save==='function')window.save();}catch(e){}}
function say(m){try{window.toast(m);}catch(e){}}
function getBlob(id){try{var f=window.mediaGet||(typeof mediaGet==='function'?mediaGet:null);return f?f(id).then(function(r){return r&&r.blob?r.blob:null;}):Promise.resolve(null);}catch(e){return Promise.resolve(null);}}
function putBlob(id,b,meta){var f=window.mediaPut||(typeof mediaPut==='function'?mediaPut:null);return f?f(id,b,meta):Promise.resolve(false);}
function shrink(file){return new Promise(function(res){if(!/^image\//.test(file.type)||file.size<600000){res(file);return;}
 try{var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var m=1800,w=im.naturalWidth,h=im.naturalHeight,s=Math.min(1,m/Math.max(w,h));if(s===1&&file.size<1500000){URL.revokeObjectURL(u);res(file);return;}var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){res(b?new File([b],file.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file);},'image/jpeg',0.86);};im.onerror=function(){URL.revokeObjectURL(u);res(file);};im.src=u;}catch(e){res(file);}});}
function niceTitle(n){return String(n||'').replace(/\.\w+$/,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim()||'شاهد';}
var urls=[];
function overlay(html){var o=document.createElement('div');o.setAttribute('data-evlib','1');o.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center';
 o.innerHTML='<div style="background:#111827;color:#e5e7eb;width:100%;max-width:820px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 22px;direction:rtl">'+html+'</div>';
 o.addEventListener('click',function(e){if(e.target===o||(e.target.hasAttribute&&e.target.hasAttribute('data-x'))){close(o);}});document.body.appendChild(o);return o;}
function close(o){urls.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});urls=[];if(o&&o.parentNode)o.remove();}
var INP='background:#1f2937;color:#e5e7eb;border:1px solid #374151;border-radius:10px;padding:8px 10px;font:inherit';
/* ---------- المكتبة ---------- */
function openLib(pick){
 var L=LIB();if(!L){say('⚠️ ملف الإنجاز غير جاهز بعد');return;}
 var o=overlay('<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:16px">🖼️ مكتبة الشواهد'+(pick?' — اختر ملفاً':'')+'</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div>'
 +'<div style="font-size:12px;color:#94a3b8;margin:6px 0 10px">كل صور وملفات الشواهد السابقة في مكان واحد داخل المنصة. أضف ما تشاء، وعند إضافة شاهد جديد اختر منها.</div>'
 +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><select data-tag style="'+INP+'">'+STD.map(function(s,i){return '<option value="'+i+'">'+esc(s)+'</option>';}).join('')+'</select>'
 +'<label class="btn btn-primary btn-sm" style="cursor:pointer">➕ إضافة صور / ملفات<input data-up type="file" multiple accept="image/*,application/pdf" style="display:none"></label>'
 +'<input data-q placeholder="بحث بالعنوان…" style="'+INP+';flex:1;min-width:120px"><select data-f style="'+INP+'"><option value="-1">كل المعايير</option>'+STD.map(function(s,i){return '<option value="'+i+'">'+esc(s)+'</option>';}).join('')+'</select></div>'
 +'<div data-st style="font-size:12px;color:#5eead4;min-height:16px;margin-bottom:6px"></div><div data-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px"></div>');
 var grid=o.querySelector('[data-grid]'),st=o.querySelector('[data-st]');
 function draw(){urls.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});urls=[];var q=o.querySelector('[data-q]').value.trim(),f=+o.querySelector('[data-f]').value;
  var rows=L.filter(function(x){return (f<0||x.std===f)&&(!q||String(x.title).indexOf(q)>=0);}).sort(function(a,b){return b.addedAt-a.addedAt;});
  if(!rows.length){grid.innerHTML='<div style="grid-column:1/-1;color:#94a3b8;text-align:center;padding:26px 0">'+(L.length?'لا نتائج':'المكتبة فارغة — أضف صور الشواهد السابقة من زر «إضافة صور / ملفات»')+'</div>';return;}
  grid.innerHTML=rows.map(function(x){return '<div data-id="'+esc(x.id)+'" style="background:#1f2937;border-radius:12px;overflow:hidden;display:flex;flex-direction:column"><div data-th style="height:90px;background:#0b1220;display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer">'+(/pdf/i.test(x.type||'')?'📄':'🖼️')+'</div><div style="padding:6px 8px;font-size:11.5px;line-height:1.5"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(x.title)+'</b><span style="color:#94a3b8">'+esc(STD[x.std]||STD[0])+'</span></div><div style="display:flex;gap:4px;padding:0 6px 6px">'+(pick?'<button class="btn btn-primary btn-sm" data-pick style="flex:1">اختيار</button>':'<button class="btn btn-ghost btn-sm" data-ren style="flex:1">✏️</button><button class="btn btn-ghost btn-sm" data-del style="flex:1;color:#f87171">🗑️</button>')+'</div></div>';}).join('');
  [].slice.call(grid.querySelectorAll('[data-id]')).forEach(function(c){var it=L.filter(function(x){return x.id===c.getAttribute('data-id');})[0];if(!it)return;
   if(/^image\//.test(it.type||'')){getBlob(it.fileId).then(function(b){if(!b||!c.parentNode)return;var u=URL.createObjectURL(b);urls.push(u);var t=c.querySelector('[data-th]');t.innerHTML='<img src="'+u+'" style="width:100%;height:100%;object-fit:cover">';});}
   c.querySelector('[data-th]').onclick=function(){getBlob(it.fileId).then(function(b){if(!b){say('⚠️ تعذّر فتح الملف');return;}window.open(URL.createObjectURL(b),'_blank');});};
   var pk=c.querySelector('[data-pick]');if(pk)pk.onclick=function(){getBlob(it.fileId).then(function(b){if(!b){say('⚠️ الملف غير متاح على هذا الجهاز');return;}close(o);pick(it,b);});};
   var rn=c.querySelector('[data-ren]');if(rn)rn.onclick=function(){var t=prompt('عنوان الملف',it.title);if(t&&t.trim()){it.title=t.trim();persist();draw();}};
   var dl=c.querySelector('[data-del]');if(dl)dl.onclick=function(){if(!confirm('حذف «'+it.title+'» من المكتبة؟\nالشواهد التي استخدمته سابقاً تحتفظ بنسختها.'))return;var i=L.indexOf(it);if(i>=0)L.splice(i,1);persist();draw();};});}
 o.querySelector('[data-q]').oninput=draw;o.querySelector('[data-f]').onchange=draw;
 o.querySelector('[data-up]').onchange=function(){var files=[].slice.call(this.files||[]),tag=+o.querySelector('[data-tag]').value,n=0,bad=0;if(!files.length)return;this.value='';
  files.reduce(function(p,f,i){return p.then(function(){st.textContent='⏳ جارٍ الإضافة '+(i+1)+' / '+files.length;return shrink(f).then(function(b){var id='lib_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6);return putBlob(id,b,{name:b.name||f.name,section:'ملف الإنجاز'}).then(function(ok){if(ok===false){bad++;return;}L.push({id:id,title:niceTitle(f.name),std:tag,fileId:id,fileName:b.name||f.name,type:b.type||f.type||'',addedAt:Date.now()+i});n++;});});});},Promise.resolve())
  .then(function(){persist();st.textContent=n?'✅ أُضيف '+n+' ملف'+(bad?' — تعذّر '+bad:''):'⚠️ لم يُضَف شيء';draw();});};
 draw();}
window.mxEvidenceLibrary=function(){openLib(null);};
/* ---------- اختيار من المكتبة داخل نموذج إضافة الشاهد ---------- */
function enhanceForm(){var inp=document.getElementById('pfF');if(!inp||inp.getAttribute('data-evlib'))return;inp.setAttribute('data-evlib','1');
 var b=document.createElement('button');b.type='button';b.className='btn btn-ghost btn-sm';b.style.marginTop='6px';b.textContent='🖼️ اختر من المكتبة';
 var note=document.createElement('small');note.style.cssText='display:block;margin-top:4px;color:#0f766e';
 b.onclick=function(){openLib(function(it,blob){try{var f=new File([blob],it.fileName||it.title,{type:it.type||blob.type});var dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;var t=document.getElementById('pfT');if(t&&!t.value.trim())t.value=it.title;note.textContent='✔ مرفق من المكتبة: '+it.title;}catch(e){say('⚠️ متصفحك لا يدعم هذه الإضافة — اختر الملف يدوياً');}});};
 inp.insertAdjacentElement('afterend',b);b.insertAdjacentElement('afterend',note);}
/* ---------- التوقيع والاعتماد ---------- */
function openSig(){var L=(window.state&&state.labProfile)||null;if(!L){say('⚠️ البيانات غير جاهزة');return;}
 function img(k,l){return '<div style="background:#1f2937;border-radius:12px;padding:10px;margin-bottom:8px"><b style="font-size:13px">'+l+'</b><div data-prev="'+k+'" style="height:60px;margin:6px 0;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:8px">'+(L[k]?'<img src="'+L[k]+'" style="max-height:56px;max-width:100%">':'<span style="color:#94a3b8;font-size:12px">لا يوجد توقيع</span>')+'</div><div style="display:flex;gap:6px"><label class="btn btn-ghost btn-sm" style="cursor:pointer">📷 رفع صورة التوقيع<input type="file" accept="image/*" data-sig="'+k+'" style="display:none"></label><button class="btn btn-ghost btn-sm" data-clr="'+k+'" style="color:#f87171">إزالة</button></div></div>';}
 var o=overlay('<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">✍️ الاعتماد والتوقيع في التقارير</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div>'
 +'<div style="font-size:12px;color:#94a3b8;margin:6px 0 10px">تظهر هذه البيانات في ترويسة وتذييل كل تقرير مطبوع. التوقيع صورة بخلفية بيضاء أو شفافة.</div>'
 +'<label style="display:block;font-size:12.5px;color:#94a3b8;margin:6px 0">اسم المعلم<input data-n="teacher" value="'+esc(L.teacher||'')+'" style="width:100%;'+INP+'"></label>'
 +'<label style="display:block;font-size:12.5px;color:#94a3b8;margin:6px 0 10px">اسم مدير المدرسة<input data-n="principal" value="'+esc(L.principal||'')+'" style="width:100%;'+INP+'"></label>'
 +img('sigTeacher','توقيع المعلم')+img('sigPrincipal','توقيع المدير (اختياري — يُترك سطر فارغ للتوقيع اليدوي)')
 +'<button class="btn btn-primary" data-save style="margin-top:6px">💾 حفظ</button>');
 [].slice.call(o.querySelectorAll('[data-sig]')).forEach(function(i){i.onchange=function(){var f=this.files[0],k=this.getAttribute('data-sig');if(!f)return;var u=URL.createObjectURL(f),im=new Image();im.onload=function(){var s=Math.min(1,500/im.naturalWidth),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);L[k]=c.toDataURL('image/png');URL.revokeObjectURL(u);o.querySelector('[data-prev="'+k+'"]').innerHTML='<img src="'+L[k]+'" style="max-height:56px;max-width:100%">';};im.src=u;};});
 [].slice.call(o.querySelectorAll('[data-clr]')).forEach(function(b){b.onclick=function(){var k=b.getAttribute('data-clr');delete L[k];o.querySelector('[data-prev="'+k+'"]').innerHTML='<span style="color:#94a3b8;font-size:12px">لا يوجد توقيع</span>';};});
 o.querySelector('[data-save]').onclick=function(){[].slice.call(o.querySelectorAll('[data-n]')).forEach(function(i){L[i.getAttribute('data-n')]=i.value.trim();});persist();close(o);say('✅ حُفظت بيانات الاعتماد والتوقيع');};}
window.mxReportSignSettings=openSig;
/* ---------- أزرار داخل ملف الإنجاز ---------- */
function addButtons(){var host=document.getElementById('pfProHost');if(!host)return;var head=host.querySelector('.pf-head');if(!head||head.querySelector('[data-evlibbtn]'))return;
 var a=document.createElement('button');a.className='btn btn-ghost btn-sm';a.setAttribute('data-evlibbtn','1');a.textContent='🖼️ مكتبة الشواهد';a.onclick=function(){openLib(null);};
 var b=document.createElement('button');b.className='btn btn-ghost btn-sm';b.textContent='✍️ الاعتماد والتوقيع';b.onclick=openSig;
 var box=document.createElement('div');box.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';box.appendChild(a);box.appendChild(b);head.appendChild(box);}
function tick(){try{addButtons();enhanceForm();}catch(e){}}
try{new MutationObserver(tick).observe(document.body,{childList:true,subtree:true});}catch(e){}
setInterval(tick,2000);
})();
