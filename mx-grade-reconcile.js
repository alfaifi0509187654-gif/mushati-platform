/* مطابقة درجات (المشاركة · البحوث · أوراق العمل) بين التطبيق والخادم: ترسل الناقص أو المختلف الأحدث، وتُظهر إشعار «حُفظت في الخادم».
   وحدة معزولة؛ إيقافها: localStorage.mx_reconcile='off' */
(function(){
if(window.__MX_MODE)return;
try{if(localStorage.getItem('mx_reconcile')==='off')return;}catch(e){}
var CATS={participation:'المشاركة',research:'البحوث',worksheets:'أوراق العمل'},OBK='mx_grade_outbox',running=false;
function load(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')||d;}catch(e){return d;}}
function ready(){return window.state&&window.__mx&&typeof window.__mx.rpc==='function'&&window.__mx.isOn&&window.__mx.isOn()&&window.mxGradeFlushNow;}
function run(manual){
 if(running||!ready()){if(manual&&window.toast)toast('⚠️ اربط الخادم أولاً');return Promise.resolve(0);}
 running=true;
 return window.__mx.rpc('mx_t_grade_items',{}).then(function(r){
  var items=(r&&r.items)||[],srv={};
  items.forEach(function(x){srv[x.student_id+'|'+x.item_key]=x;});
  var ev=[],st=window.state;
  Object.keys(st.classes||{}).forEach(function(ck){
   var cg=(st.studentGrades||{})[ck]||{};
   (st.classes[ck]||[]).forEach(function(s){
    if((s.status||'active')==='archived'||s.archiveStatus==='archived'||s.demo)return;
    Object.keys(CATS).forEach(function(c){
     var g=cg[c]&&cg[c][s.id];if(!g||g.value===''||g.value==null||!isFinite(Number(g.value)))return;
     var v=Number(g.value),sv=srv[s.id+'|'+c];
     if(sv&&Number(sv.value)===v)return;
     if(sv&&g.ts&&sv.updated_at&&Number(g.ts)<Date.parse(sv.updated_at))return;/* الخادم أحدث: لا نكتب فوقه */
     ev.push({student_id:s.id,item:{item_key:c,class_key:ck,category:c,title:CATS[c],value:v,max:10}});
    });
   });
  });
  if(!ev.length){running=false;if(manual&&window.toast)toast('✅ كل الدرجات مطابقة للخادم');return 0;}
  try{localStorage.setItem(OBK,JSON.stringify(load(OBK,[]).concat(ev)));}catch(e){running=false;return 0;}
  window.mxGradeFlushNow();
  var tries=0;(function chk(){tries++;var s=window.mxGradeSyncState?window.mxGradeSyncState():{pending:0};
   if(!s.pending&&!s.quarantined||tries>20){running=false;if(window.toast)toast(s.pending||s.quarantined?'⚠️ بعض الدرجات لم تُرسل بعد — ستُعاد المحاولة تلقائياً':'☁️ حُفظت '+ev.length+' درجة في الخادم');return;}
   setTimeout(chk,3000);})();
  return ev.length;
 }).catch(function(e){running=false;console.warn('reconcile',e);return 0;});
}
window.mxGradeReconcileNow=function(){return run(true);};
setTimeout(function(){run(false);},25000);
setInterval(function(){if(!document.hidden)run(false);},600000);
/* بعد كل حفظ يدوي: إشعار تأكيد عند وصول الدرجات إلى الخادم */
var sv=window.save,t=null;
if(typeof sv==='function'){window.save=function(){var r=sv.apply(this,arguments);clearTimeout(t);t=setTimeout(function(){run(false);},6000);return r;};}
})();
