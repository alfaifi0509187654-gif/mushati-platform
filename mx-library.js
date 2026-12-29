/* بطاقة «المكتبة» في صفحة المنهج: أوراق عمل + ملخص كيمياء + مراجعة 100 سؤال ثابتة.
   - المصدر الوحيد: بنوك الأسئلة الموجودة في المنصة (من ملف ورقة العمل بالإجابات). لا أسئلة مؤلَّفة.
   - المراجعة: اختيار تلقائي ثابت (بذرة ثابتة) ← يعتمدها المعلم ← ثم ينشرها. لا تظهر للطلاب قبل النشر.
   - المعلم يتحكم بنشر كل ورقة/كل ملخص باب/المراجعة على حدة.
   وحدة معزولة؛ إيقافها: localStorage.mx_library='off' */
(function(root){
var FILES=[['chapter1-question-bank.json','b1'],['chapter2-question-bank.json','b2'],['chapter3-4-source-questions.json','b34'],['tahsili-question-bank.json','tah']];
var CH=['','الباب الأول','الباب الثاني','الباب الثالث','الباب الرابع'],LET=['أ','ب','ج','د','هـ','و'],PER=20,TARGET=100;
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function norm(s){return String(s||'').replace(/[\u064B-\u0652\u0640]/g,'').replace(/[إأآا]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();}
function hash(s){var h=2166136261;s=String(s);for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
/* ---------- تطبيع البنوك ---------- */
function normalize(file,tag,raw){var arr=Array.isArray(raw)?raw:(raw&&raw.questions)||[],out=[];
 arr.forEach(function(q,i){var ch=q.chapter||(q.lesson?Number(String(q.lesson).split('-')[0]):0)||(tag==='b2'?2:0);
  var o={id:tag+'-'+(q.id||q.number||i+1),ch:ch,lesson:q.lesson||'',q:String(q.q||'').trim(),options:(q.options||[]).map(function(x){return String(x==null?'':x).trim();}),answer:q.answer,exp:q.exp||'',bad:!!q.audit_note,tag:tag,ord:i};
  out.push(o);});return out;}
function valid(q){return q.ch>=1&&q.ch<=4&&q.q.length>6&&q.options.length>=2&&q.options.every(function(x){return x;})&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length&&!q.bad;}
function toks(s){var m={};norm(s).replace(/[^\u0600-\u06FFa-zA-Z0-9₀-₉⁺⁻]+/g,' ').split(' ').forEach(function(w){if(w.length>1)m[w]=1;});return m;}
function jac(a,b){var i=0,u=0,k;for(k in a){u++;if(b[k])i++;}for(k in b)if(!a[k])u++;return u?i/u:0;}
function ansKey(q){return norm(q.options[q.answer]||'');}
function sameQ(a,b){if(norm(a.q)===norm(b.q))return true;var j=jac(a._t,b._t);return j>=0.92||(j>=0.78&&ansKey(a)===ansKey(b));}
function dedupe(list){var out=[];list.forEach(function(q){q._t=toks(q.q);for(var i=0;i<out.length;i++){if(out[i].ch===q.ch&&sameQ(out[i],q))return;}out.push(q);});out.forEach(function(q){delete q._t;});return out;}
/* ---------- اختيار المراجعة (ثابت) ---------- */
function pickReview(pool){var by={1:[],2:[],3:[],4:[]};pool.forEach(function(q){by[q.ch].push(q);});
 var total=pool.length,alloc={},rem=[],used=0;[1,2,3,4].forEach(function(c){var x=by[c].length/total*TARGET;alloc[c]=Math.min(Math.floor(x),by[c].length);used+=alloc[c];rem.push([c,x-Math.floor(x)]);});
 rem.sort(function(a,b){return b[1]-a[1]||a[0]-b[0];});var k=0;while(used<TARGET&&k<40){var c=rem[k%4][0];if(alloc[c]<by[c].length){alloc[c]++;used++;}k++;}
 var items=[];[1,2,3,4].forEach(function(c){var arr=by[c].slice().sort(function(a,b){return hash('mx-review-v1|'+a.q)-hash('mx-review-v1|'+b.q);});
  /* توزيع متوازن على الدروس داخل الباب */
  var lessons={},keys=[];arr.forEach(function(q){var l=q.lesson||'-';if(!lessons[l]){lessons[l]=[];keys.push(l);}lessons[l].push(q);});keys.sort();var got=[],i=0;
  while(got.length<alloc[c]){var progressed=false;keys.forEach(function(l){if(got.length<alloc[c]&&lessons[l].length){got.push(lessons[l].shift());progressed=true;}});if(!progressed)break;i++;}
  items=items.concat(got);});
 return items.map(snap);}
function snap(q){return{id:q.id,ch:q.ch,lesson:q.lesson,q:q.q,options:q.options,answer:q.answer,exp:q.exp||''};}
/* ---------- أوراق العمل والملخص ---------- */
function sheets(pool){var out=[];[1,2,3,4].forEach(function(c){var arr=pool.filter(function(q){return q.ch===c;}).sort(function(a,b){return a.tag===b.tag?a.ord-b.ord:(a.tag<b.tag?-1:1);});
 for(var i=0,n=1;i<arr.length;i+=PER,n++){out.push({id:'ws-'+c+'-'+n,ch:c,n:n,qs:arr.slice(i,i+PER).map(snap)});}});return out;}
function fact(q){var a=q.options[q.answer],s=q.q.replace(/\s+$/,'');if(/[:：]$/.test(s))return s.replace(/[:：]$/,':')+' '+a;if(/[؟?]$/.test(s))return s+' — '+a;if(/_{2,}|\.{3,}/.test(s))return s.replace(/_{2,}|\.{3,}/,'«'+a+'»');return s+' ← '+a;}
function summary(pool){var out={};[1,2,3,4].forEach(function(c){var arr=pool.filter(function(q){return q.ch===c;}).sort(function(a,b){return String(a.lesson).localeCompare(String(b.lesson))||(a.tag<b.tag?-1:a.tag>b.tag?1:a.ord-b.ord);});out[c]=arr.map(function(q){return{l:q.lesson||'',t:fact(q),e:q.exp||''};});});return out;}
/* ---------- الحالة ---------- */
var D=null,loading=null;
function load(){if(D)return Promise.resolve(D);if(loading)return loading;
 loading=Promise.all(FILES.map(function(f){return fetch(f[0],{cache:'no-cache'}).then(function(r){return r.json();}).then(function(j){return normalize(f[0],f[1],j);}).catch(function(){return[];});})).then(function(a){
  var all=[].concat.apply([],a),pool=dedupe(all.filter(valid));D={pool:pool,sheets:sheets(pool),summary:summary(pool),total:all.length,skipped:all.length-pool.length};return D;});return loading;}
function S(){var st=root.state;if(!st)return null;if(!st.mxLibrary)st.mxLibrary={pub:{sheets:{},summary:{},review:false},review:null,ver:1};var L=st.mxLibrary;if(!L.pub)L.pub={sheets:{},summary:{},review:false};if(!L.pub.sheets)L.pub.sheets={};if(!L.pub.summary)L.pub.summary={};return L;}
function persist(){try{if(typeof root.save==='function')root.save();}catch(e){}}
function say(m){try{root.toast(m);}catch(e){}}
/* تحديث نصوص المراجعة المعتمدة من البنوك المصحّحة (الإجابة والترتيب وعدد الخيارات ثابتة) */
function refreshText(L){if(!L||!L.review||!Array.isArray(L.review.items)||!D)return 0;var by={},n=0;D.pool.forEach(function(q){by[q.id]=q;});
 L.review.items.forEach(function(it){var q=by[it.id];if(!q||q.answer!==it.answer||q.options.length!==it.options.length)return;if(jac(toks(q.q),toks(it.q))<0.5)return;
  if(q.q!==it.q||q.options.join('|')!==it.options.join('|')){it.q=q.q;it.options=q.options.slice();it.exp=q.exp||it.exp||'';n++;}});
 if(n){L.review.textRefreshed=Date.now();persist();}return n;}
function ensureReview(){var L=S();if(!L||!D)return null;refreshText(L);if(!L.review||!Array.isArray(L.review.items)||!L.review.items.length){L.review={items:pickReview(D.pool),status:'draft',createdAt:Date.now(),approvedAt:null};persist();}return L.review;}
/* ---------- حمولة النشر ---------- */
function payload(){var L=S(),P={v:1,worksheets:[],summary:{},review:null},pub=L.pub;
 D.sheets.forEach(function(s){if(pub.sheets[s.id])P.worksheets.push({id:s.id,ch:s.ch,title:'ورقة عمل — '+CH[s.ch]+' (الجزء '+s.n+')',qs:s.qs});});
 [1,2,3,4].forEach(function(c){if(pub.summary[c])P.summary[c]=D.summary[c];});
 if(L.review&&L.review.status==='approved'&&pub.review)P.review={title:'مراجعة الاختبارات — 100 سؤال',items:L.review.items};
 return P;}
function publish(){var L=S();if(!L)return Promise.resolve();var p=payload();
 var f=root.cdCloudRpc||(typeof cdCloudRpc==='function'?cdCloudRpc:null);if(!f){say('⚠️ اربط الحساب أولاً');return Promise.resolve();}
 return Promise.resolve(f('mx_t_library_publish',{p_payload:p})).then(function(r){if(r&&r.error){say(r.error==='forbidden'?'⚠️ لا صلاحية':'⚠️ تعذّر النشر: '+r.error);return false;}L.lastPublished=Date.now();persist();say('✅ حُدّث ما يراه الطلاب');return true;}).catch(function(e){var m=String((e&&e.message)||e);say(/mx_t_library_publish|does not exist|404|PGRST/i.test(m)?'⚠️ النشر للطلاب يحتاج تفعيل جدول المكتبة في قاعدة البيانات (بانتظار الموافقة)':'⚠️ تعذّر النشر');return false;});}
/* ---------- واجهة ---------- */
var INP='background:#1f2937;color:#e5e7eb;border:1px solid #374151;border-radius:10px;padding:8px 10px;font:inherit';
function overlay(html){var o=document.createElement('div');o.setAttribute('data-mxlib','1');o.style.cssText='position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center';
 o.innerHTML='<div data-box style="background:#111827;color:#e5e7eb;width:100%;max-width:860px;max-height:93vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 24px;direction:rtl;font-size:14px;line-height:1.7">'+html+'</div>';
 o.addEventListener('click',function(e){if(e.target===o||(e.target.hasAttribute&&e.target.hasAttribute('data-x')))o.remove();});o.style.setProperty('display','flex','important');document.body.appendChild(o);return o;}
function tabs(cur){var T=[['ws','📄 أوراق العمل'],['sum','🧪 ملخص الكيمياء'],['rev','✅ مراجعة الاختبارات']];return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px">'+T.map(function(t){return '<button data-tab="'+t[0]+'" class="btn btn-sm '+(t[0]===cur?'btn-primary':'btn-ghost')+'">'+t[1]+'</button>';}).join('')+'</div>';}
function tog(on,attr){return '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;'+(on?'color:#5eead4':'color:#94a3b8')+'"><input type="checkbox" '+attr+(on?' checked':'')+'> '+(on?'منشورة للطلاب':'مخفية عن الطلاب')+'</label>';}
function openLib(tab){load().then(function(){var L=S();if(!L){say('⚠️ البيانات غير جاهزة');return;}ensureReview();
 var o=overlay('');var box=o.querySelector('[data-box]');
 function draw(t){tab=t||tab||'ws';var h='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">📚 المكتبة</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div><div style="font-size:12px;color:#94a3b8">المصدر: بنوك أسئلة المنصة ('+D.pool.length+' سؤالاً صالحاً'+(D.skipped?'، واستُبعد '+D.skipped+' سؤالاً مكرراً أو عليه ملاحظة تدقيق':'')+'). لا يظهر شيء للطلاب إلا بنشرك.</div>'+tabs(tab);
  if(tab==='ws')h+=wsHtml();else if(tab==='sum')h+=sumHtml();else h+=revHtml();
  box.innerHTML=h;wire();}
 function wsHtml(){var h='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button class="btn btn-ghost btn-sm" data-pubsheets="1">نشر كل الأوراق</button><button class="btn btn-ghost btn-sm" data-pubsheets="0">إخفاء الكل</button></div>';
  [1,2,3,4].forEach(function(c){var ss=D.sheets.filter(function(s){return s.ch===c;});if(!ss.length)return;h+='<div style="font-weight:800;margin:12px 0 6px;color:#5eead4">'+CH[c]+'</div>';
   ss.forEach(function(s){h+='<div style="background:#1f2937;border-radius:12px;padding:10px;margin-bottom:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:150px"><b>ورقة عمل '+s.n+'</b> <span style="color:#94a3b8;font-size:12px">· '+s.qs.length+' سؤالاً</span><div style="margin-top:2px">'+tog(!!L.pub.sheets[s.id],'data-psheet="'+s.id+'"')+'</div></div><button class="btn btn-ghost btn-sm" data-wp="'+s.id+'|0">🖨️ للطلاب</button><button class="btn btn-ghost btn-sm" data-wp="'+s.id+'|1">🔑 مع الإجابات</button></div>';});});
  return h+pubBar();}
 function sumHtml(){var h='<div style="font-size:12.5px;color:#94a3b8;margin-bottom:8px">يُبنى الملخص من أسئلة أوراق العمل وإجاباتها الصحيحة كجمل مفيدة، مرتّباً بحسب الباب والدرس.</div>';
  [1,2,3,4].forEach(function(c){var n=(D.summary[c]||[]).length;if(!n)return;h+='<div style="background:#1f2937;border-radius:12px;padding:10px;margin-bottom:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:150px"><b>'+CH[c]+'</b> <span style="color:#94a3b8;font-size:12px">· '+n+' نقطة</span><div style="margin-top:2px">'+tog(!!L.pub.summary[c],'data-psum="'+c+'"')+'</div></div><button class="btn btn-ghost btn-sm" data-sv="'+c+'">👁️ عرض</button><button class="btn btn-ghost btn-sm" data-sp="'+c+'">🖨️ طباعة</button></div>';});
  return h+pubBar();}
 function revHtml(){var R=L.review,ok=R.status==='approved';
  var h='<div style="background:#1f2937;border-radius:12px;padding:12px;margin-bottom:10px"><b>مراجعة ثابتة من '+R.items.length+' سؤالاً</b> — الحالة: <b style="color:'+(ok?'#5eead4':'#fbbf24')+'">'+(ok?'معتمدة':'مسودة بانتظار اعتمادك')+'</b>'+(ok&&R.approvedAt?' <span style="color:#94a3b8;font-size:12px">('+new Date(R.approvedAt).toLocaleDateString('ar-SA-u-nu-latn')+')</span>':'')
  +'<div style="font-size:12px;color:#94a3b8;margin:4px 0 8px">اختيرت تلقائياً بتوزيع على الأبواب بحسب حجم أسئلتها وبترتيب ثابت، فلا تتغير. راجعها ثم اعتمدها. بعد الاعتماد تُقفل ولا يمكن تغيير أي سؤال فيها'+(ok?'.':' (قبل الاعتماد فقط يمكنك استبدال سؤال بزر 🔄).')+'</div><div style="display:flex;gap:6px;flex-wrap:wrap">'
  +(ok?'<span style="color:#5eead4;font-size:13px">🔒 مقفلة وثابتة</span>':'<button class="btn btn-primary btn-sm" data-approve="1">✅ اعتماد المراجعة</button>')+'<button class="btn btn-ghost btn-sm" data-try="1">▶️ جرّبها كطالب</button><button class="btn btn-ghost btn-sm" data-rp="0">🖨️ طباعة</button><button class="btn btn-ghost btn-sm" data-rp="1">🔑 مع الإجابات</button></div>'
  +'<div style="margin-top:8px">'+(ok?(L.pub.review&&L.lastPublished?'<div style="color:#5eead4;font-size:13px;margin-bottom:6px">📣 منشورة للطلاب</div>':'<button class="btn btn-primary" data-pubnow="1" style="margin-bottom:8px">📣 انشر المراجعة للطلاب الآن</button><div style="color:#fbbf24;font-size:12.5px;margin-bottom:6px">⚠️ معتمدة لكنها غير منشورة للطلاب بعد</div>')+tog(!!L.pub.review,'data-prev="1"'):'<span style="color:#94a3b8;font-size:12.5px">🔒 النشر للطلاب يُفعَّل بعد الاعتماد</span>')+'</div></div>';
  var cnt={};R.items.forEach(function(q){cnt[q.ch]=(cnt[q.ch]||0)+1;});h+='<div style="font-size:12.5px;color:#94a3b8;margin-bottom:8px">التوزيع: '+[1,2,3,4].map(function(c){return CH[c]+' '+(cnt[c]||0);}).join(' · ')+'</div>';
  R.items.forEach(function(q,i){h+='<div style="border-bottom:1px solid #1f2937;padding:8px 2px"><div style="display:flex;justify-content:space-between;gap:8px"><b>'+(i+1)+'. '+esc(q.q)+'</b>'+(ok?'':'<button class="btn btn-ghost btn-sm" data-swap="'+i+'" title="استبدال بسؤال آخر من نفس الباب">🔄</button>')+'</div><div style="color:#94a3b8;font-size:12.5px">'+q.options.map(function(x,j){return '<span style="'+(j===q.answer?'color:#5eead4;font-weight:800':'')+'">'+LET[j]+') '+esc(x)+'</span>';}).join(' &nbsp;·&nbsp; ')+'</div></div>';});
  return h+pubBar();}
 function pubBar(){var n=Object.keys(L.pub.sheets).filter(function(k){return L.pub.sheets[k];}).length+Object.keys(L.pub.summary).filter(function(k){return L.pub.summary[k];}).length+(L.pub.review&&L.review.status==='approved'?1:0);
  return '<div style="position:sticky;bottom:-24px;background:#111827;padding:12px 0 4px;margin-top:12px;border-top:1px solid #1f2937"><button class="btn btn-primary" data-publish="1">☁️ حفظ ونشر ما اخترته للطلاب</button> <span style="color:#94a3b8;font-size:12px">('+n+' عنصراً منشوراً)'+(L.lastPublished?' · آخر نشر '+new Date(L.lastPublished).toLocaleString('ar-SA-u-nu-latn'):'')+'</span></div>';}
 function wire(){var $=function(s){return[].slice.call(box.querySelectorAll(s));};
  $('[data-tab]').forEach(function(b){b.onclick=function(){draw(b.getAttribute('data-tab'));};});
  $('[data-psheet]').forEach(function(i){i.onchange=function(){L.pub.sheets[i.getAttribute('data-psheet')]=i.checked;persist();draw();};});
  $('[data-psum]').forEach(function(i){i.onchange=function(){L.pub.summary[i.getAttribute('data-psum')]=i.checked;persist();draw();};});
  $('[data-prev]').forEach(function(i){i.onchange=function(){L.pub.review=i.checked;persist();draw();};});
  $('[data-pubsheets]').forEach(function(b){b.onclick=function(){var v=b.getAttribute('data-pubsheets')==='1';D.sheets.forEach(function(s){L.pub.sheets[s.id]=v;});persist();draw();};});
  $('[data-wp]').forEach(function(b){b.onclick=function(){var a=b.getAttribute('data-wp').split('|');printSheet(D.sheets.filter(function(s){return s.id===a[0];})[0],a[1]==='1');};});
  $('[data-sv]').forEach(function(b){b.onclick=function(){var c=b.getAttribute('data-sv');var oo=overlay('<div style="display:flex;justify-content:space-between"><b>'+CH[c]+' — ملخص</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div>'+sumBody(c));oo.style.zIndex=99999;};});
  $('[data-sp]').forEach(function(b){b.onclick=function(){printSummary(b.getAttribute('data-sp'));};});
  $('[data-approve]').forEach(function(b){b.onclick=function(){if(!confirm('اعتماد المراجعة بالأسئلة الحالية؟ لن تتغير بعد ذلك إلا باستبدال يدوي.'))return;L.review.status='approved';L.review.approvedAt=Date.now();persist();draw();};});
  $('[data-try]').forEach(function(b){b.onclick=function(){runQuiz(L.review.items);};});
  $('[data-rp]').forEach(function(b){b.onclick=function(){printReview(L.review.items,b.getAttribute('data-rp')==='1');};});
  $('[data-swap]').forEach(function(b){b.onclick=function(){var i=+b.getAttribute('data-swap'),cur=L.review.items[i],have={};L.review.items.forEach(function(q){have[norm(q.q)]=1;});
   var cand=D.pool.filter(function(q){return q.ch===cur.ch&&!have[norm(q.q)];}).sort(function(a,b){return hash('swap|'+cur.id+'|'+a.q)-hash('swap|'+cur.id+'|'+b.q);})[0];
   if(!cand){say('لا يوجد سؤال بديل في هذا الباب');return;}L.review.items[i]=snap(cand);if(L.review.status==='approved'){L.review.status='draft';L.review.approvedAt=null;L.pub.review=false;say('أُعيدت المراجعة إلى مسودة — اعتمدها من جديد');}persist();draw();};});
  $('[data-pubnow]').forEach(function(b){b.onclick=function(){L.pub.review=true;persist();publish().then(function(){draw();});};});
  $('[data-publish]').forEach(function(b){b.onclick=function(){publish().then(function(){draw();});};});}
 draw(tab);});}
function sumBody(c){var arr=D.summary[c]||[],h='',last=null;arr.forEach(function(x){if(x.l!==last){last=x.l;h+='<div style="font-weight:800;color:#5eead4;margin:10px 0 4px">'+(x.l?'الدرس '+esc(x.l):'عام')+'</div>';}h+='<div style="padding:4px 0;border-bottom:1px solid #1f2937">• '+esc(x.t)+(x.e?' <span style="color:#94a3b8;font-size:12.5px">('+esc(x.e)+')</span>':'')+'</div>';});return h;}
/* ---------- الطباعة (تمر عبر القالب الموحّد) ---------- */
var PCSS='.cover{text-align:center;padding-top:30mm}.cover .sub{font-size:16px;margin:8px 0}.toc{margin:22px auto;border-collapse:collapse;width:80%;font-size:14px}.toc td,.toc th{border:1px solid #94a3b8;padding:7px 10px}.toc th{background:#e6f4f1}.brk{page-break-after:always}h2.ch{font-size:17px;color:#fff;background:#0f766e;padding:6px 12px;border-radius:6px;margin:16px 0 10px;page-break-after:avoid}h2.ch small{font-weight:400;font-size:12px}h3{color:#0f766e;margin:14px 0 6px;font-size:14px}.kg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px}.kg span{min-width:64px}body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#0f172a;direction:rtl}.pg{padding:12mm 14mm}h1{font-size:19px;color:#0f766e;text-align:center;margin:6px 0 12px}.q{margin:0 0 11px;page-break-inside:avoid;font-size:13.5px;line-height:1.8}.o{display:inline-block;min-width:46%;margin:0 0 0 8px;font-size:13px}.ok{font-weight:800;color:#047857}.f{padding:4px 0;border-bottom:1px dashed #cbd5e1;font-size:13px;line-height:1.8}.l{font-weight:800;color:#0f766e;margin:12px 0 4px}.nm{display:flex;gap:24px;font-size:12.5px;margin-bottom:10px;color:#475569}';
function doPrint(title,body){var w=typeof root.printWin==='function'?root.printWin():null;if(!w){say('⚠️ تعذّر فتح نافذة الطباعة');return;}w.document.open();w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>'+PCSS+'</style></head><body><div class="pg">'+body+'</div></body></html>');w.document.close();setTimeout(function(){try{w.print();}catch(e){}},400);}
function qHtml(q,i,key){return '<div class="q"><b>'+(i+1)+'. '+esc(q.q)+'</b><br>'+q.options.map(function(x,j){return '<span class="o'+(key&&j===q.answer?' ok':'')+'">'+LET[j]+') '+esc(x)+(key&&j===q.answer?' ✔':'')+'</span>';}).join('')+'</div>';}
function printSheet(s,key){doPrint('ورقة عمل '+CH[s.ch],'<h1>ورقة عمل — '+CH[s.ch]+' (الجزء '+s.n+')'+(key?' — نموذج الإجابة':'')+'</h1>'+(key?'':'<div class="nm"><span>اسم الطالب: ................................</span><span>الشعبة: ........</span></div>')+s.qs.map(function(q,i){return qHtml(q,i,key);}).join(''));}
function printSummary(c){var arr=D.summary[c]||[],h='<h1>ملخص الكيمياء — '+CH[c]+'</h1>',last=null;arr.forEach(function(x){if(x.l!==last){last=x.l;h+='<div class="l">'+(x.l?'الدرس '+esc(x.l):'عام')+'</div>';}h+='<div class="f">• '+esc(x.t)+'</div>';});doPrint('ملخص '+CH[c],h);}
function printReview(items,key){doPrint('مراجعة الاختبارات','<h1>مراجعة الاختبارات — '+items.length+' سؤال'+(key?' — نموذج الإجابة':'')+'</h1>'+(key?'':'<div class="nm"><span>اسم الطالب: ................................</span><span>الشعبة: ........</span></div>')+items.map(function(q,i){return qHtml(q,i,key);}).join(''));}
/* ---------- تشغيل المراجعة (تدريب / اختبار) — يُستخدم لمعاينة المعلم وللطالب لاحقاً ---------- */
function runQuiz(items,opt){opt=opt||{};var o=overlay('');o.style.zIndex=100000;var box=o.querySelector('[data-box]'),i=0,score=0,ans=[],mode=null;
 function start(){box.innerHTML='<div style="display:flex;justify-content:space-between"><b>مراجعة الاختبارات</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div><p>اختر طريقة المراجعة:</p><button class="btn btn-primary" data-m="practice">📘 تدريب (تصحيح فوري)</button> <button class="btn btn-ghost" data-m="test">⏱️ اختبار تجريبي (النتيجة في النهاية)</button>';[].slice.call(box.querySelectorAll('[data-m]')).forEach(function(b){b.onclick=function(){mode=b.getAttribute('data-m');i=0;score=0;ans=[];show();};});}
 function show(){if(i>=items.length)return end();var q=items[i],a=ans[i];var h='<div style="display:flex;justify-content:space-between"><b>سؤال '+(i+1)+' / '+items.length+'</b><button class="btn btn-ghost btn-sm" data-x>✕</button></div><div style="height:6px;background:#1f2937;border-radius:6px;margin:8px 0"><div style="height:6px;border-radius:6px;background:#14b8a6;width:'+Math.round(i/items.length*100)+'%"></div></div><p style="font-weight:800">'+esc(q.q)+'</p>';
  q.options.forEach(function(x,j){var st='background:#1f2937;border:1px solid #374151';if(a!=null&&mode==='practice'){if(j===q.answer)st='background:#064e3b;border:1px solid #10b981';else if(j===a)st='background:#7f1d1d;border:1px solid #ef4444';}h+='<button data-o="'+j+'" style="display:block;width:100%;text-align:right;color:#e5e7eb;border-radius:10px;padding:10px;margin:6px 0;font:inherit;cursor:pointer;'+st+'" '+(a!=null&&mode==='practice'?'disabled':'')+'>'+LET[j]+') '+esc(x)+'</button>';});
  if(a!=null&&mode==='practice'&&q.exp)h+='<div style="color:#94a3b8;font-size:13px;margin:6px 0">💡 '+esc(q.exp)+'</div>';
  if(a!=null||mode==='test')h+='<button class="btn btn-primary" data-next="1" style="margin-top:8px">'+(i===items.length-1?'إنهاء':'التالي ←')+'</button>';box.innerHTML=h;
  [].slice.call(box.querySelectorAll('[data-o]')).forEach(function(b){b.onclick=function(){ans[i]=+b.getAttribute('data-o');if(mode==='test'){[].slice.call(box.querySelectorAll('[data-o]')).forEach(function(x){x.style.outline='';});b.style.outline='2px solid #14b8a6';}else show();};});
  var nx=box.querySelector('[data-next]');if(nx)nx.onclick=function(){if(mode==='test'&&ans[i]==null){say('اختر إجابة أولاً');return;}i++;show();};
  if(mode==='test'&&a!=null){var bb=box.querySelector('[data-o="'+a+'"]');if(bb)bb.style.outline='2px solid #14b8a6';}}
 function end(){score=items.filter(function(q,k){return ans[k]===q.answer;}).length;var pct=Math.round(score/items.length*100);var wrong=items.map(function(q,k){return{q:q,k:k};}).filter(function(x){return ans[x.k]!==x.q.answer;});
  box.innerHTML='<div style="text-align:center"><div style="font-size:38px">'+(pct>=85?'🏆':pct>=60?'👍':'📚')+'</div><h2>'+score+' / '+items.length+' ('+pct+'%)</h2></div>'+(wrong.length?'<b>أسئلة تحتاج مراجعة:</b>'+wrong.map(function(x){return '<div style="border-bottom:1px solid #1f2937;padding:6px 0;font-size:13px"><b>'+(x.k+1)+'. '+esc(x.q.q)+'</b><div style="color:#5eead4">الصحيح: '+esc(x.q.options[x.q.answer])+'</div></div>';}).join(''):'<p style="text-align:center">ممتاز! كل إجاباتك صحيحة.</p>')+'<div style="text-align:center;margin-top:12px"><button class="btn btn-primary" data-again="1">إعادة المحاولة</button> <button class="btn btn-ghost" data-x>إغلاق</button></div>';box.querySelector('[data-again]').onclick=start;}
 start();}
/* ---------- البطاقة داخل صفحة المنهج ---------- */
function printReviewPdf(){var L=S();if(!L||!L.review||!L.review.items){say('⚠️ المراجعة غير جاهزة');return;}var items=L.review.items,ok=L.review.status==='approved';
 var by={};items.forEach(function(q,i){(by[q.ch]=by[q.ch]||[]).push({q:q,n:i+1});});
 var toc='',body='',keyRows='';
 [1,2,3,4].forEach(function(c){var arr=by[c]||[];if(!arr.length)return;
  var ls={};arr.forEach(function(x){var k=x.q.lesson||'عام';ls[k]=(ls[k]||0)+1;});
  toc+='<tr><td><b>'+esc(CH[c])+'</b></td><td>'+arr.length+' سؤال</td><td>'+arr[0].n+' – '+arr[arr.length-1].n+'</td></tr>';
  body+='<h2 class="ch">'+esc(CH[c])+' <small>('+arr.length+' سؤال)</small></h2>'+arr.map(function(x){return qHtml(x.q,x.n-1,false);}).join('');
  keyRows+='<h3>'+esc(CH[c])+'</h3><div class="kg">'+arr.map(function(x){return '<span><b>'+x.n+'</b> '+LET[x.q.answer]+'</span>';}).join('')+'</div>';});
 var cover='<div class="cover"><div style="font-size:54px">⚗️</div><h1 style="border:0;font-size:30px">مراجعة الاختبارات</h1><div class="sub">'+items.length+' سؤال منظّمة بحسب الفصول</div><div class="sub">'+esc((root.state&&root.state.labProfile&&root.state.labProfile.school)||'')+'</div><div class="sub">'+esc((root.state&&root.state.labProfile&&root.state.labProfile.teacher)||'')+'</div>'+(ok?'':'<div class="sub" style="color:#b42318">مسودة — لم تُعتمد بعد</div>')+'<table class="toc"><tr><th>الفصل</th><th>عدد الأسئلة</th><th>الأرقام</th></tr>'+toc+'</table><div class="nm"><span>اسم الطالب: ................................</span><span>الشعبة: ........</span></div></div>';
 doPrint('مراجعة الاختبارات — '+items.length+' سؤال',cover+'<div class="brk"></div>'+body+'<div class="brk"></div><h1>نموذج الإجابة</h1>'+keyRows);}
function renderPage(){var h=document.getElementById('mxLibPage');if(!h||h.getAttribute('data-r'))return;h.setAttribute('data-r','1');
 h.innerHTML='<div class="grid grid-3" style="gap:14px">'+
 '<div class="card"><div class="card-title">📄 أوراق العمل</div><div class="card-sub">أوراق من 20 سؤالاً لكل فصل، للطالب ونموذج الإجابة، مع التحكم بالنشر.</div><button class="btn btn-primary" data-lb="ws" style="margin-top:10px">فتح أوراق العمل</button></div>'+
 '<div class="card"><div class="card-title">🧪 ملخص الكيمياء</div><div class="card-sub">يُبنى من أسئلة أوراق العمل المتوفرة، فصلاً فصلاً.</div><button class="btn btn-primary" data-lb="sum" style="margin-top:10px">فتح الملخص</button></div>'+
 '<div class="card"><div class="card-title">✅ مراجعة الاختبارات (100 سؤال)</div><div class="card-sub">ثابتة وبلا تكرار؛ تُعتمد منك قبل النشر للطلاب.</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-primary" data-lb="rev">فتح المراجعة</button><button class="btn btn-ghost" data-pdf="1">🖨️ PDF منظّم</button></div></div></div>';
 [].slice.call(h.querySelectorAll('[data-lb]')).forEach(function(b){b.onclick=function(){openLib(b.getAttribute('data-lb'));};});
 var p=h.querySelector('[data-pdf]');if(p)p.onclick=function(){load().then(function(){ensureReview();printReviewPdf();});};}
function addCard(){var pg=document.getElementById('page-library');if(!pg||!pg.classList.contains('active')){var h=document.getElementById('mxLibPage');if(h)h.removeAttribute('data-r');return;}renderPage();}
/* ---------- عرض الطالب (يقرأ ما نشره المعلم فقط) ---------- */
function studentHtml(P){P=P||{};var ws=P.worksheets||[],sm=P.summary||{},rv=P.review,h='',has=ws.length||Object.keys(sm).length||rv;
 if(!has)return '<div class="cx-empty">📚 لم ينشر المعلم محتوى المكتبة بعد.</div>';
 var btn='style="border:0;border-radius:10px;padding:8px 14px;font-weight:800;cursor:pointer;font-family:inherit;margin:4px 4px 0 0;';
 if(rv&&rv.items&&rv.items.length)h+='<article class="cxs-gcat"><b>✅ '+esc(rv.title||'مراجعة الاختبارات')+'</b><small style="display:block;margin:4px 0 8px">'+rv.items.length+' سؤال ثابت · تدريب بتصحيح فوري أو اختبار تجريبي</small><button '+btn+'background:#0f766e;color:#fff" data-sl="rv" onclick="mxLibrary.studentAct(\'rv\')">▶ ابدأ المراجعة</button><button '+btn+'background:#e2e8f0;color:#0f172a" data-sl="rvp" onclick="mxLibrary.studentAct(\'rvp\')">🖨️ طباعة</button></article>';
 if(ws.length)h+='<article class="cxs-gcat"><b>📄 أوراق العمل</b>'+ws.map(function(s,i){return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px dashed #cbd5e1"><span>'+esc(s.title)+' <small>('+s.qs.length+' سؤال)</small></span><span><button '+btn+'background:#0f766e;color:#fff" data-sl="ws" data-i="'+i+'" onclick="mxLibrary.studentAct(\'ws\','+i+')">حل</button><button '+btn+'background:#e2e8f0;color:#0f172a" data-sl="wsp" data-i="'+i+'" onclick="mxLibrary.studentAct(\'wsp\','+i+')">🖨️</button></span></div>';}).join('')+'</article>';
 var ks=Object.keys(sm);if(ks.length)h+='<article class="cxs-gcat"><b>🧪 ملخص الكيمياء</b>'+ks.map(function(c){var last=null,b='';(sm[c]||[]).forEach(function(x){if(x.l!==last){last=x.l;b+='<div style="font-weight:800;color:#0f766e;margin:10px 0 3px">'+(x.l?'الدرس '+esc(x.l):'عام')+'</div>';}b+='<div style="padding:3px 0;line-height:1.9">• '+esc(x.t)+'</div>';});return '<details style="margin:6px 0"><summary style="cursor:pointer;font-weight:800">'+esc(CH[c]||('الباب '+c))+'</summary>'+b+'</details>';}).join('')+'</article>';
 return h;}
var __sp=null;
function studentAct(k,i){var P=__sp;if(!P)return;var w=(P.worksheets||[])[+i];
 try{if(k==='rv'&&P.review)runQuiz(P.review.items);else if(k==='rvp'&&P.review)printReview(P.review.items,false);else if(k==='ws'&&w)runQuiz(w.qs);else if(k==='wsp'&&w)printSheet({ch:w.ch,n:(w.title.match(/الجزء (\d+)/)||[0,1])[1],qs:w.qs},false);}catch(e){say('⚠️ تعذّر فتح المراجعة، حدّث الصفحة وحاول مجدداً');}}
function studentWire(host,P){if(P)__sp=P;}
var api={refreshText:function(){return refreshText(S());},studentAct:studentAct,studentHtml:studentHtml,studentWire:studentWire,printReviewPdf:printReviewPdf,pickReview:pickReview,normalize:normalize,valid:valid,dedupe:dedupe,fact:fact,sheets:sheets,summary:summary,payload:payload,open:openLib,runQuiz:runQuiz,load:load,_D:function(){return D;}};
root.mxLibrary=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document==='undefined')return;
try{if(localStorage.getItem('mx_library')==='off')return;}catch(e){}
if(root.__MX_MODE)return;
try{new MutationObserver(addCard).observe(document.body,{childList:true,subtree:true});}catch(e){}
setInterval(addCard,2000);
})(typeof window!=='undefined'?window:globalThis);
