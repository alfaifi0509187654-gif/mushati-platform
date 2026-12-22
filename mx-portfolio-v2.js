/* ملف الإنجاز — تحسينات معزولة (نسبة لكل معيار + قوالب شواهد).
   يعمل كطبقة فوق ملف الإنجاز الحالي فقط: لا يغيّر أي منطق في المنصة، وأي خطأ فيه يُبتلع فتبقى الواجهة السابقة كما هي.
   للتعطيل فورًا: localStorage.setItem('mx_pf_v2','off') أو زر «تعطيل التحسينات» داخل ملف الإنجاز. */
(function(){
  try{
    var OFF=false;try{OFF=localStorage.getItem('mx_pf_v2')==='off';}catch(e){}
    if(OFF||window.__MX_MODE||/[?&](mx|chat)=/.test(location.search))return;
    var DEFAULT_TARGET=3;
    var TPL={
      1:['تقرير الأداء العام','تقرير الإنجاز اليومي','جرد أدوات المختبر'],
      2:['اجتماع معلمي المادة','سجل مجتمعات التعلّم المهنية','استمارة الزيارة التبادلية','بيان زيارة معلم','تنفيذ درس مصغّر لتحسين التدريس','درس تطبيقي','تأسيس أو انضمام لنادي العلوم','شهادة دورة تدريبية'],
      3:['تقرير الاجتماع الأول لأولياء الأمور','استدعاء ولي أمر','التواصل مع أولياء الأمور','نموذج مقابلة ولي الأمر','تكريم الطلاب المتفوقين'],
      4:['استراتيجية التعلّم بالاستقصاء','استراتيجية العصف الذهني','التعلّم النشط','درس تعاوني','مناقشة استراتيجية التدريس','استمارة تنفيذ استراتيجية التعلّم','تقرير استراتيجيات منوّعة'],
      5:['خطة علاجية','خطة إثرائية','مقارنة الأداء وتحسّنه','نماذج من الاختبارات القبلية والبعدية','تكريم الطلاب المتفوقين'],
      6:['توزيع المنهج','الخطة التعليمية للأسبوع','تحضير الدروس','اختبار شهري','نماذج واجبات'],
      7:['استخدام وسائل تعليمية','توظيف منصة تعليمية رقمية','تجربة مخبرية موثّقة بالصور','تطبيق لإدارة الفصل'],
      8:['تجربة مخبرية موثّقة (صور وتقرير)','جرد أدوات المختبر','مبادرة المدرسة الخضراء','التنظيم الصفي'],
      9:['إشعار مراسلة ولي أمر','كشف متابعة الطلاب','متابعة الطلاب اليومية','انضباط الطلاب','التنظيم الصفي'],
      10:['تحليل نتائج الفصل','تحليل نتائج الشعبة','تحليل مهارات الطلاب','تحديد أنماط التعلّم','مقارنة الأداء بين الشعب'],
      11:['نماذج أوراق عمل','نماذج اختبارات','اختبار قبلي وبعدي','ملف الطالب','اختبار شهري']
    };
    function PP(){return (window.state&&state.portfolioPro)||null;}
    function evCount(k){var p=PP();return p&&p.evidence?p.evidence.filter(function(e){return e.std===+k;}).length:0;}
    function target(k){var p=PP();var t=p&&p.targets&&Number(p.targets[k]);return t>0?t:DEFAULT_TARGET;}
    function pct(k){return Math.min(100,Math.round(evCount(k)*100/target(k)));}
    function avg(){var s=0;for(var k=1;k<=11;k++)s+=pct(k);return Math.round(s/11);}
    function bar(p,c){return '<div style="height:6px;border-radius:99px;background:#374151;overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:'+p+'%;background:'+(c||'#22c55e')+'"></i></div>';}
    function stdKey(btn){var m=/pfStd\((\d+)\)/.exec(btn.getAttribute('onclick')||'');return m?+m[1]:0;}
    function colorOf(btn){var i=btn.querySelector('i');return i?i.style.background:'';}

    function enhanceStds(host){
      var list=host.querySelector('.pf-list');if(!list)return false;
      [].slice.call(list.querySelectorAll('button.pf-std')).forEach(function(b){
        if(b.getAttribute('data-v2'))return;var k=stdKey(b);if(!k)return;
        var sm=b.querySelector('small');if(sm)sm.textContent=evCount(k)+' / '+target(k)+' · '+pct(k)+'%';
        b.insertAdjacentHTML('beforeend',bar(pct(k),colorOf(b)));b.setAttribute('data-v2','1');
        b.style.flexWrap='wrap';
      });
      var sub=host.querySelector('.pf-head small');if(sub&&!sub.getAttribute('data-v2')){sub.textContent=avg()+'% متوسط إنجاز المعايير (الهدف '+DEFAULT_TARGET+' شواهد لكل معيار)';sub.setAttribute('data-v2','1');}
      return true;
    }
    function enhanceMain(host){
      var cards=[].slice.call(host.querySelectorAll('button.pf-card'));
      var c=cards.filter(function(x){return /pfGo\('stds'\)/.test(x.getAttribute('onclick')||'');})[0];
      if(c&&!c.getAttribute('data-v2')){var pc=c.querySelector('.pf-pct');if(pc)pc.textContent=avg()+'%';c.setAttribute('data-v2','1');}
      var head=host.querySelector('.pf-head');
      if(head&&cards.length&&!head.querySelector('[data-v2off]')){var b=document.createElement('button');b.className='btn btn-ghost btn-sm';b.setAttribute('data-v2off','1');b.textContent='↩️ تعطيل التحسينات';b.title='العودة لملف الإنجاز السابق';b.onclick=function(){try{localStorage.setItem('mx_pf_v2','off');}catch(e){}location.reload();};head.appendChild(b);}
      return true;
    }
    function currentStd(host){
      var back=host.querySelector('.pf-back');if(!back||!/pfGo\('stds'\)/.test(back.getAttribute('onclick')||''))return 0;
      var add=host.querySelector('button[onclick^="pfEdit("]');var m=add&&/pfEdit\((\d+)\)/.exec(add.getAttribute('onclick')||'');return m?+m[1]:0;
    }
    function enhanceStd(host){
      var k=currentStd(host);if(!k||host.querySelector('[data-v2tpl]'))return false;
      var t=target(k),n=evCount(k);
      var box=document.createElement('div');box.setAttribute('data-v2tpl','1');
      box.style.cssText='background:#1f2937;border-radius:14px;padding:12px 14px;margin:10px 0;font-size:13px;color:#cbd5e1';
      box.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>الإنجاز: '+n+' / '+t+' شواهد ('+pct(k)+'%)</b><span>الهدف: <select data-v2tg style="background:#111827;color:#fff;border:1px solid #374151;border-radius:8px;padding:2px 6px">'+[1,2,3,4,5,6,8,10].map(function(v){return '<option'+(v===t?' selected':'')+'>'+v+'</option>';}).join('')+'</select></span></div>'+bar(pct(k),'#22c55e')+
        '<div style="margin-top:10px;font-weight:700">قوالب سريعة (تُعبّئ العنوان فقط، وتكتب التفاصيل بنفسك):</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+(TPL[k]||[]).map(function(x,i){return '<button class="btn btn-ghost btn-sm" data-v2t="'+i+'">＋ '+x+'</button>';}).join('')+'</div>';
      var head=host.querySelector('.pf-head');if(head&&head.nextSibling)head.parentNode.insertBefore(box,head.nextSibling);else host.appendChild(box);
      box.querySelector('[data-v2tg]').onchange=function(){var p=PP();if(!p)return;p.targets=p.targets||{};p.targets[k]=Number(this.value)||DEFAULT_TARGET;try{if(typeof save==='function')save();}catch(e){}rerender();};
      [].slice.call(box.querySelectorAll('[data-v2t]')).forEach(function(b){b.onclick=function(){
        var title=(TPL[k]||[])[+b.getAttribute('data-v2t')]||'';
        try{if(typeof window.pfEdit==='function')window.pfEdit(k);}catch(e){return;}
        setTimeout(function(){var ti=document.getElementById('pfT');if(ti&&!ti.value){ti.value=title;try{ti.focus();}catch(e){}}},60);
      };});
      return true;
    }
    function rerender(){try{if(typeof window.pfGo==='function'){var h=document.getElementById('pfProHost');var inStd=h&&currentStd(h);if(inStd&&typeof window.pfStd==='function')window.pfStd(inStd);else window.pfGo(h&&h.querySelector('.pf-list')?'stds':'main');}}catch(e){}}


    /* ===== التعبئة الذكية: مقترحات شواهد من سجلات المنصة الفعلية بتواريخها (لا تُضاف قبل اعتمادك) ===== */
    var MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    function ym(ts){var d=new Date(ts);if(isNaN(d))return null;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
    function ymLabel(k){var a=k.split('-');return MON[+a[1]-1]+' '+a[0];}
    function proposals(){
      var S=window.state||{},out=[],grp={};
      function add(std,src,ts,label){var k=ym(ts);if(!k)return;var g=(grp[std+'|'+src+'|'+k]=grp[std+'|'+src+'|'+k]||{std:std,src:src,ym:k,label:label,n:0,first:ts});g.n++;if(ts<g.first)g.first=ts;}
      try{Object.keys(S.lessonApproval||{}).forEach(function(k){var a=S.lessonApproval[k];if(a&&a.approved&&a.approvedAt){add(6,'lessons',a.approvedAt,'دروس معتمدة ومحضّرة');var l=S.lessonContents&&S.lessonContents[k];if(l&&l.slides&&l.slides.length)add(7,'slides',a.approvedAt,'دروس بعروض تفاعلية (شرائح رقمية)');}});}catch(e){}
      try{Object.keys(S.parentReportLog||{}).forEach(function(k){(S.parentReportLog[k]||[]).forEach(function(x){add(3,'parents',x.ts,'تقارير مُرسلة لأولياء الأمور');});});}catch(e){}
      try{Object.keys(S.behavior||{}).forEach(function(ck){var b=S.behavior[ck]||{};Object.keys(b).forEach(function(sid){Object.keys(b[sid]||{}).forEach(function(st){(b[sid][st]||[]).forEach(function(x){add(9,'behavior',x.ts,'متابعة السلوك والمشاركة في الحصص');});});});});}catch(e){}
      try{Object.keys(S.attendance||{}).forEach(function(ck){var seen={};Object.keys(S.attendance[ck]||{}).forEach(function(sid){var rs=S.attendance[ck][sid]||{};var f=Object.keys(rs).map(function(i){return rs[i]&&rs[i].ts;}).filter(Boolean).sort()[0];if(f&&!seen[sid]){seen[sid]=1;add(9,'attendance',f,'حصص مسجّل فيها الحضور والغياب');}});});}catch(e){}
      try{Object.keys(S.exams||{}).forEach(function(ck){var e=S.exams[ck]||{};(e.quizzes||[]).concat(e.chapters||[]).forEach(function(q){var t=q&&q.date?Date.parse(q.date):0;if(t)add(11,'quiz',t,'اختبارات قصيرة وفصلية منفّذة');});});}catch(e){}
      try{Object.keys(S.studentGrades||{}).forEach(function(ck){var as=(S.studentGrades[ck].homework&&S.studentGrades[ck].homework.assignments)||[];as.forEach(function(a){var t=a&&a.at?Date.parse(a.at):0;if(t)add(11,'homework',t,'واجبات منزلية مُسندة ومصحَّحة');});});}catch(e){}
      var ev=(PP()&&PP().evidence)||[];
      Object.keys(grp).forEach(function(key){var g=grp[key];var ak='ai:'+key;var has=ev.some(function(x){return x.autoKey===ak;});out.push({key:ak,std:g.std,title:g.label+' — '+ymLabel(g.ym)+' ('+g.n+')',desc:'شاهد مبني على سجلات منصة المشاطي الفعلية خلال '+ymLabel(g.ym)+'. عدد السجلات: '+g.n+'.',date:new Date(g.first).toISOString().slice(0,10),n:g.n,has:has});});
      out.sort(function(a,b){return a.std-b.std||(a.date<b.date?-1:1);});return out;
    }
    var STDN={1:'أداء الواجبات الوظيفية',2:'التفاعل مع المجتمع المهني',3:'التفاعل مع أولياء الأمور',4:'التنويع في استراتيجيات التدريس',5:'تحسين نتائج المتعلمين',6:'إعداد وتنفيذ خطة التعلم',7:'توظيف تقنيات ووسائل التعلم',8:'تهيئة البيئة التعليمية',9:'الإدارة الصفية',10:'تحليل نتائج المتعلمين',11:'تنويع أساليب التقويم'};
    function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
    function openFill(){
      var P_=proposals(),fresh=P_.filter(function(x){return !x.has;});
      var ov=document.createElement('div');ov.setAttribute('data-v2fill','1');ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;direction:rtl';
      var h='<div style="background:#111827;color:#e5e7eb;width:100%;max-width:640px;max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 20px;font-family:inherit"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">✨ مقترحات شواهد من سجلاتك الفعلية</b><button data-v2x class="btn btn-ghost btn-sm">إغلاق</button></div><p style="font-size:12.5px;color:#94a3b8;margin:6px 0 10px">كل مقترح مبني على سجلات حقيقية بتاريخها. راجعها وعدّل التاريخ، ولا يُضاف شيء إلا بعد ضغط «إضافة المحدد». لا شواهد مخترعة.</p>';
      if(!fresh.length)h+='<div style="padding:18px;text-align:center;color:#94a3b8">لا توجد مقترحات جديدة (إما أنها أُضيفت كلها، أو لا توجد سجلات مؤرَّخة بعد).</div>';
      else{var cur=0;fresh.forEach(function(x,i){if(x.std!==cur){cur=x.std;h+='<div style="margin:12px 0 4px;font-weight:800;color:#93c5fd">'+cur+'. '+STDN[cur]+'</div>';}
        h+='<label style="display:flex;gap:8px;align-items:flex-start;background:#1f2937;border-radius:12px;padding:8px 10px;margin-bottom:6px"><input type="checkbox" data-v2c="'+i+'" checked style="margin-top:4px"><span style="flex:1;font-size:13px">'+esc(x.title)+'<br><small style="color:#94a3b8">التاريخ: </small><input type="date" data-v2d="'+i+'" value="'+x.date+'" style="background:#111827;color:#fff;border:1px solid #374151;border-radius:8px;padding:1px 6px;font-size:12px"></span></label>';});
        h+='<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn btn-primary" data-v2add>➕ إضافة المحدد ('+fresh.length+')</button></div>';}
      h+='</div>';ov.innerHTML=h;document.body.appendChild(ov);
      ov.addEventListener('click',function(e){if(e.target===ov||(e.target.hasAttribute&&e.target.hasAttribute('data-v2x')))ov.remove();});
      var ab=ov.querySelector('[data-v2add]');if(ab)ab.onclick=function(){
        var p=PP();if(!p)return;var n=0;p.evidence=p.evidence||[];
        fresh.forEach(function(x,i){var c=ov.querySelector('[data-v2c="'+i+'"]');if(!c||!c.checked)return;var d=ov.querySelector('[data-v2d="'+i+'"]').value||x.date;
          p.evidence.push({id:'ev'+Date.now().toString(36)+i,std:x.std,kind:'auto',autoKey:x.key,title:x.title,desc:x.desc,date:d,createdAt:Date.now(),updatedAt:Date.now()});n++;});
        if(n){try{p.log=p.log||[];p.log.unshift({ts:Date.now(),kind:'auto',std:0,title:'إضافة '+n+' شاهدًا من التعبئة الذكية'});if(typeof save==='function')save();}catch(e){}}
        ov.remove();try{if(typeof toast==='function')toast('✅ أُضيف '+n+' شاهد');}catch(e){}rerender();};
    }
    function addFillButton(host){
      var head=host.querySelector('.pf-head');if(!head||head.querySelector('[data-v2fillbtn]'))return;
      var inMain=host.querySelectorAll('button.pf-card').length>0,inStds=!!host.querySelector('.pf-list');if(!inMain&&!inStds)return;
      var b=document.createElement('button');b.className='btn btn-primary btn-sm';b.setAttribute('data-v2fillbtn','1');b.textContent='✨ جهّز الشواهد من سجلاتي';b.onclick=function(){try{openFill();}catch(e){}};head.appendChild(b);
    }

    /* ===== القالب المتجدد كل سنة: بيانات المعلم/المدرسة/المادة/العام + أرشفة العام الحالي وبدء عام جديد (لا حذف: الأرشيف قابل للاسترجاع) ===== */
    function prof(){var p=PP();if(!p)return {};p.profile=p.profile||{};return p.profile;}
    var A1446={"1": ["تقارير عامة"], "2": ["اجتماع المختبر", "اجتماع معلمي الكيمياء", "استمارة الزيارة التبادلية", "بيان زيارة معلم", "تأسيس نادي العلوم", "تنفيذ درس مصغر لتحسين التدريس", "درس تطبيقي", "سجل مجتمعات التعلم", "شهادة دورة التدريس القائم على معايير الاختبارات الدولية", "نموذج زيارة معلم"], "3": ["تقرير الاجتماع الأول لأولياء الأمور", "استدعاء ولي أمر", "التواصل مع أولياء الأمور", "نموذج مقابلة ولي الأمر", "تكريم الطلاب المتفوقين", "تكريم طلاب نادي العلوم", "تحويل طالب", "واجب النشاط الشمسي", "تقارير أسابيع"], "4": ["استراتيجية التعلم بالاستقصاء", "العصف الذهني", "التعلم النشط", "تقرير استراتيجيات منوعة", "تنوع الاستراتيجيات", "درس تعاوني", "مناقشة استراتيجية التدريس", "ملف الطالب"], "5": ["خطة علاجية", "خطة إثرائية", "مقارنة الأداء وتحسن", "نماذج من الاختبارات القبلية والبعدية"], "6": ["اختبار الجدول الدوري", "اختبار شهري", "استخدام وسائل تعليمية", "الخطة التعليمية للأسبوع", "تحليل نتائج الفصل", "تقرير الإنجاز اليومي", "نماذج واجب"], "7": ["تقرير برامج"], "8": ["تجربة احتراق اللهب", "تجربة الريحان", "تجربة الكرة والعصا", "تحضير مركب أيوني", "تحليل العلك", "تحنيط الجرادة", "قانون بويل", "تفاعل الكلور مع اليود", "حمض الكبريتيك مع الحديد والنحاس والسكر", "مبادرة المدرسة الخضراء"], "9": ["إشعار مراسلة ولي أمر", "التنظيم الصفي", "تطبيق إدارة الفصل", "كشف متابعة", "متابعة الطلاب يومي"], "10": ["تكريم الطلاب", "تحليل مهارات الطلاب", "تحليل نتائج الشعب", "خطة إثرائية", "خطة علاجية", "مقارنة الأداء وتحسن", "كشف الطلاب الملخص"], "11": ["ملف الطالب"]};
    function addArchive1446(){
      var p=PP();if(!p)return;p.archive=p.archive||[];
      if(p.archive.some(function(a){return a&&a.label==='1446هـ (من ملف العام الماضي)';})){alert('أرشيف 1446 مضاف مسبقًا');return;}
      var ev=[],n=0,now=Date.now();
      Object.keys(A1446).forEach(function(k){A1446[k].forEach(function(t){ev.push({id:'ar1446_'+(++n),std:+k,title:t,desc:'',date:'',link:'',kind:'archive',createdAt:now,updatedAt:now});});});
      p.archive.push({label:'1446هـ (من ملف العام الماضي)',savedAt:now,evidence:ev,log:[],targets:{}});
      try{if(typeof save==='function')save();}catch(e){}
    }
    function openYear(){
      var p=PP();if(!p)return;var pr=prof(),cv=p.cv||{};
      var arch=p.archive||[];
      var ov=document.createElement('div');ov.setAttribute('data-v2year','1');ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;direction:rtl';
      function fld(k,l,v,ph){return '<label style="display:block;margin:8px 0;font-size:12.5px;color:#94a3b8">'+l+'<input data-v2f="'+k+'" value="'+esc(v||'')+'" placeholder="'+(ph||'')+'" style="display:block;width:100%;box-sizing:border-box;margin-top:3px;background:#1f2937;color:#fff;border:1px solid #374151;border-radius:10px;padding:8px 10px;font:inherit"></label>';}
      var h='<div style="background:#111827;color:#e5e7eb;width:100%;max-width:640px;max-height:90vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 22px;font-family:inherit"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">📅 القالب والعام الدراسي</b><button data-v2x class="btn btn-ghost btn-sm">إغلاق</button></div>'+
       '<p style="font-size:12.5px;color:#94a3b8;margin:6px 0">هذه البيانات تُستخدم في غلاف التقرير وملف كل عام. غيّرها كل سنة بدل إعادة الإعداد.</p>'+
       fld('teacher','اسم المعلم',pr.teacher||cv.name,'أ. ...')+fld('school','المدرسة',pr.school,'')+fld('subject','المادة',pr.subject,'الكيمياء')+fld('year','العام الدراسي',pr.year,'مثال: 1448هـ / 2026-2027')+fld('vision','الرؤية',pr.vision,'اختياري — تظهر في التقرير')+fld('mission','الرسالة',pr.mission,'')+fld('values','القيم',pr.values,'')+fld('goals','أهداف المعلم',pr.goals,'')+
       '<button class="btn btn-primary" data-v2save style="margin-top:6px">💾 حفظ البيانات</button>'+
       '<hr style="border:0;border-top:1px solid #374151;margin:16px 0"><b>🆕 بدء عام جديد</b><p style="font-size:12.5px;color:#94a3b8;margin:6px 0">يُحفظ ملف العام الحالي كاملًا في الأرشيف (يمكن استرجاعه)، ثم يبدأ ملف نظيف بالمعايير والقوالب نفسها. السيرة الذاتية تبقى كما هي.</p>'+
       fld('newyear','اسم العام الجديد','','مثال: 1449هـ / 2027-2028')+
       '<button class="btn btn-ghost" data-v2new>أرشفة العام الحالي وبدء عام جديد</button>';
      if(arch.length){h+='<hr style="border:0;border-top:1px solid #374151;margin:16px 0"><b>🗂️ الأرشيف</b>'+arch.map(function(a,i){return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#1f2937;border-radius:12px;padding:8px 10px;margin-top:6px"><span style="font-size:13px">'+esc(a.label||'عام سابق')+' <small style="color:#94a3b8">· '+((a.evidence||[]).length)+' شاهد</small></span><button class="btn btn-ghost btn-sm" data-v2res="'+i+'">استرجاع</button></div>';}).join('');}
      h+='<hr style="border:0;border-top:1px solid #374151;margin:16px 0"><button class="btn btn-ghost btn-sm" data-v2a1446>📥 إضافة أرشيف 1446 (عناوين شواهد ملفك السابق، بلا تواريخ ولا مرفقات)</button></div>';ov.innerHTML=h;document.body.appendChild(ov);
      function val(k){var e=ov.querySelector('[data-v2f="'+k+'"]');return e?e.value.trim():'';}
      function persist(){try{if(typeof save==='function')save();}catch(e){}}
      ov.addEventListener('click',function(e){if(e.target===ov||(e.target.hasAttribute&&e.target.hasAttribute('data-v2x')))ov.remove();});
      ov.querySelector('[data-v2a1446]').onclick=function(){addArchive1446();try{toast('✅ أُضيف أرشيف 1446 — استرجعه من قائمة الأرشيف');}catch(e){}ov.remove();};
      ov.querySelector('[data-v2save]').onclick=function(){pr.teacher=val('teacher');pr.school=val('school');pr.subject=val('subject');pr.year=val('year');pr.vision=val('vision');pr.mission=val('mission');pr.values=val('values');pr.goals=val('goals');persist();try{toast('✅ حُفظت البيانات');}catch(e){}ov.remove();};
      ov.querySelector('[data-v2new]').onclick=function(){
        var ny=val('newyear');if(!ny){alert('اكتب اسم العام الجديد أولًا');return;}
        if(!confirm('سيُؤرشف ملف «'+(pr.year||'العام الحالي')+'» بكل شواهده ثم يبدأ ملف عام «'+ny+'». يمكنك استرجاعه لاحقًا. متابعة؟'))return;
        p.archive=p.archive||[];p.archive.unshift({label:pr.year||'عام سابق',savedAt:Date.now(),evidence:p.evidence||[],log:p.log||[],targets:p.targets||{}});
        p.evidence=[];p.log=[];p.targets={};pr.teacher=val('teacher')||pr.teacher;pr.school=val('school')||pr.school;pr.subject=val('subject')||pr.subject;pr.year=ny;persist();
        try{toast('✅ بدأ ملف عام '+ny);}catch(e){}ov.remove();rerender();};
      [].slice.call(ov.querySelectorAll('[data-v2res]')).forEach(function(b){b.onclick=function(){
        var i=+b.getAttribute('data-v2res'),a=p.archive[i];if(!a)return;
        if(!confirm('سيُؤرشف الملف الحالي ويُسترجع «'+(a.label||'عام سابق')+'». متابعة؟'))return;
        var cur={label:pr.year||'عام سابق',savedAt:Date.now(),evidence:p.evidence||[],log:p.log||[],targets:p.targets||{}};
        p.archive.splice(i,1);p.archive.unshift(cur);p.evidence=a.evidence||[];p.log=a.log||[];p.targets=a.targets||{};pr.year=a.label;persist();
        try{toast('✅ استُرجع ملف '+(a.label||''));}catch(e){}ov.remove();rerender();};});
    }
    function addYearButton(host){
      var head=host.querySelector('.pf-head');if(!head||head.querySelector('[data-v2yearbtn]'))return;
      if(!host.querySelectorAll('button.pf-card').length)return;
      var b=document.createElement('button');b.className='btn btn-ghost btn-sm';b.setAttribute('data-v2yearbtn','1');b.textContent='📅 العام الدراسي';b.onclick=function(){try{openYear();}catch(e){}};head.appendChild(b);
    }

    /* ===== تقرير السنة: غلاف + فهرس + صفحة لكل معيار بشواهده وصوره، بهوية موحدة (طباعة / حفظ PDF) ===== */
    function blobData(b){return new Promise(function(res){try{var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){res(null);};r.readAsDataURL(b);}catch(e){res(null);}});}
    function getMedia(id){try{var f=window.mediaGet||(typeof mediaGet==='function'?mediaGet:null);return f?f(id):Promise.resolve(null);}catch(e){return Promise.resolve(null);}}
    function absUrl(p){try{return new URL(p,location.href).href;}catch(e){return p;}}
    function buildReport(){
      var p=PP();if(!p)return;var pr=p.profile||{},cv=p.cv||{};
      var w=window.open('','_blank');if(!w){try{toast('⚠️ اسمح بالنوافذ المنبثقة لعرض التقرير');}catch(e){}return;}
      w.document.write('<html dir="rtl"><body style="font-family:Tahoma,Arial;padding:40px;text-align:center;color:#0f766e">⏳ جارٍ تجهيز تقرير الإنجاز…</body></html>');
      var ev=(p.evidence||[]).slice().sort(function(a,b){return String(a.date||'')<String(b.date||'')?-1:1;});
      var jobs=[];var imgs={};
      ev.forEach(function(e){if(e.fileId&&/\.(png|jpe?g|webp|gif)$/i.test(e.fileName||'')||(e.fileId&&/image/.test(e.fileType||''))){jobs.push(getMedia(e.fileId).then(function(r){if(r&&r.blob&&/^image\//.test(r.blob.type||'image/'))return blobData(r.blob).then(function(d){if(d)imgs[e.id]=d;});}));}});
      var labImgs=[];
      try{var LP=(window.state&&state.labPlans)||{};Object.keys(LP).forEach(function(c){(LP[c]||[]).forEach(function(x){(x.images||[]).slice(0,2).forEach(function(im){if(labImgs.length<8)labImgs.push({t:x.title||'تجربة',mid:im.mediaId});});});});}catch(e){}
      var labData=[];labImgs.forEach(function(L){jobs.push(getMedia(L.mid).then(function(r){if(r&&r.blob)return blobData(r.blob).then(function(d){if(d)labData.push({t:L.t,d:d});});}));});
      Promise.all(jobs).then(function(){
        var c='#0d9488';var logoR=absUrl('assets/certificates/razi-logo.png'),logoM=absUrl('assets/certificates/ministry-logo.png');
        var teacher=pr.teacher||cv.name||'',school=pr.school||'ثانوية الرازي',subj=pr.subject||'الكيمياء',year=pr.year||'';
        var css='@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Tahoma,Arial,sans-serif;color:#0f172a;background:#fff}.pg{width:210mm;min-height:297mm;padding:16mm 16mm 14mm;page-break-after:always;position:relative}.pg:last-child{page-break-after:auto}.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid '+c+';padding-bottom:8px;margin-bottom:14px}.hd img{height:46px}.hd b{color:'+c+';font-size:14px}.cover{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:265mm;border:6px double '+c+';border-radius:14px}.cover img{height:90px;margin:6px 14px}.cover h1{font-size:40px;color:'+c+';margin:26px 0 8px}.cover h2{font-size:20px;margin:6px 0;color:#334155}.cover .m{margin-top:26px;font-size:16px;line-height:2}.std h2{font-size:20px;margin:0 0 4px;border-right:8px solid var(--c);padding-right:10px}.std .sub{color:#64748b;font-size:12.5px;margin:0 0 12px}.ev{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:10px;page-break-inside:avoid}.ev h4{margin:0 0 3px;font-size:14px}.ev small{color:#64748b}.ev p{margin:6px 0 0;font-size:13px;line-height:1.7}.ev img{max-width:100%;max-height:70mm;border-radius:8px;margin-top:8px;display:block}table{width:100%;border-collapse:collapse}td,th{border:1px solid #cbd5e1;padding:7px 9px;text-align:right;font-size:13.5px}th{background:#f0fdfa}.gal{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gal figure{margin:0}.gal img{width:100%;height:55mm;object-fit:cover;border-radius:8px}.gal figcaption{font-size:11.5px;color:#64748b;margin-top:2px}.ft{position:absolute;bottom:8mm;left:16mm;right:16mm;text-align:center;font-size:10.5px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:4px}';
        function head(){return '<div class="hd"><img src="'+logoM+'" alt=""><b>ملف الإنجاز المهني'+(year?' — '+esc(year):'')+'</b><img src="'+logoR+'" alt=""></div>';}
        function foot(){return '<div class="ft">'+esc(teacher)+' · '+esc(school)+' · '+esc(subj)+'</div>';}
        var html='<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير ملف الإنجاز</title><style>'+css+'</style></head><body>';
        html+='<div class="pg"><div class="cover"><div><img src="'+logoM+'" alt=""><img src="'+logoR+'" alt=""></div><h1>ملف الإنجاز المهني</h1><h2>شواهد الأداء الوظيفي</h2>'+(year?'<h2>العام الدراسي '+esc(year)+'</h2>':'')+'<div class="m">'+(teacher?'<div><b>المعلم:</b> '+esc(teacher)+'</div>':'')+'<div><b>المدرسة:</b> '+esc(school)+'</div><div><b>المادة:</b> '+esc(subj)+'</div><div><b>تاريخ الإصدار:</b> '+new Date().toLocaleDateString('ar-SA')+'</div></div></div></div>';
        html+='<div class="pg">'+head()+'<h2 style="color:'+c+'">الفهرس</h2><table><tr><th>#</th><th>المعيار</th><th>الشواهد</th><th>الإنجاز</th></tr>'+Object.keys(STDN).map(function(k){return '<tr><td>'+k+'</td><td>'+esc(STDN[k])+'</td><td>'+evCount(k)+'</td><td>'+pct(k)+'%</td></tr>';}).join('')+'<tr><th colspan="3">المتوسط العام</th><th>'+avg()+'%</th></tr></table>'+foot()+'</div>';
        (function(){
          var hasIntro=pr.vision||pr.mission||pr.values||pr.goals;
          if(hasIntro){html+='<div class="pg">'+head()+'<h2 style="color:'+c+'">الرؤية والرسالة والقيم والأهداف</h2>'+[['الرؤية',pr.vision],['الرسالة',pr.mission],['القيم',pr.values],['أهداف المعلم',pr.goals]].filter(function(x){return x[1];}).map(function(x){return '<div class="ev"><h4>'+x[0]+'</h4><p>'+esc(x[1]).replace(/\n/g,'<br>')+'</p></div>';}).join('')+foot()+'</div>';}
          var SS=(window.state&&state.schedule)||{},DA=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'],rows='',any=false;
          for(var pdx=1;pdx<=7;pdx++){var tr='<tr><th>الحصة '+pdx+'</th>';for(var d=0;d<5;d++){var v=SS[d+'-'+pdx];var ck=v&&(typeof v==='string'?v:v.classKey);if(ck){any=true;var pa=String(ck).split('_');tr+='<td>'+esc('ثالث ثانوي — '+pa[pa.length-1])+'</td>';}else tr+='<td></td>';}rows+=tr+'</tr>';}
          if(any)html+='<div class="pg">'+head()+'<h2 style="color:'+c+'">جدول الحصص</h2><table><tr><th></th>'+DA.map(function(x){return '<th>'+x+'</th>';}).join('')+'</tr>'+rows+'</table>'+foot()+'</div>';
          var S2=window.state||{},nStu=0,nL=0,nP=0,nQ=0;
          try{Object.keys(S2.classes||{}).forEach(function(k){nStu+=(S2.classes[k]||[]).filter(function(x){return (x.status||'active')!=='archived'&&x.status!=='inactive';}).length;});}catch(e){}
          try{Object.keys(S2.lessonApproval||{}).forEach(function(k){if(S2.lessonApproval[k]&&S2.lessonApproval[k].approved)nL++;});}catch(e){}
          try{Object.keys(S2.parentReportLog||{}).forEach(function(k){nP+=(S2.parentReportLog[k]||[]).length;});}catch(e){}
          try{Object.keys(S2.exams||{}).forEach(function(k){nQ+=((S2.exams[k]||{}).quizzes||[]).length;});}catch(e){}
          html+='<div class="pg">'+head()+'<h2 style="color:'+c+'">الإحصائيات</h2><table><tr><th>عدد الطلاب في الشعب</th><td>'+nStu+'</td></tr><tr><th>الدروس المعتمدة في المنصة</th><td>'+nL+'</td></tr><tr><th>تقارير أولياء الأمور المُرسلة</th><td>'+nP+'</td></tr><tr><th>الاختبارات القصيرة المنفّذة</th><td>'+nQ+'</td></tr><tr><th>إجمالي الشواهد المسجّلة</th><td>'+ev.length+'</td></tr></table><p style="color:#94a3b8;font-size:12px">الأرقام من سجلات منصة المشاطي الفعلية وقت إصدار التقرير.</p>'+foot()+'</div>';
        })();
        var COL={1:'#3b82f6',2:'#22c55e',3:'#f43f5e',4:'#c084fc',5:'#f59e0b',6:'#2563eb',7:'#22d3ee',8:'#6366f1',9:'#ef4444',10:'#b08968',11:'#2dd4bf'};
        Object.keys(STDN).forEach(function(k){
          var list=ev.filter(function(e){return +e.std===+k;});
          html+='<div class="pg std" style="--c:'+COL[k]+'">'+head()+'<h2>'+k+'. '+esc(STDN[k])+'</h2><p class="sub">'+list.length+' شاهد · الإنجاز '+pct(k)+'% من الهدف ('+target(k)+')</p>';
          if(!list.length)html+='<p style="color:#94a3b8">لا توجد شواهد مسجّلة لهذا المعيار بعد.</p>';
          list.forEach(function(e){html+='<div class="ev"><h4>'+esc(e.title)+'</h4><small>'+(e.date?'📅 '+esc(e.date):'')+(e.kind==='auto'?' · من سجلات المنصة':'')+'</small>'+(e.desc?'<p>'+esc(e.desc)+'</p>':'')+(e.link?'<p dir="ltr" style="text-align:right">'+esc(e.link)+'</p>':'')+(imgs[e.id]?'<img src="'+imgs[e.id]+'" alt="">':(e.fileName?'<p><small>📎 المرفق: '+esc(e.fileName)+'</small></p>':''))+'</div>';});
          if(+k===7&&labData.length){html+='<h4 style="margin:14px 0 6px">صور من تجارب المختبر الموثّقة</h4><div class="gal">'+labData.map(function(L){return '<figure><img src="'+L.d+'" alt=""><figcaption>'+esc(L.t)+'</figcaption></figure>';}).join('')+'</div>';}
          html+=foot()+'</div>';
        });
        html+='<script>window.onload=function(){setTimeout(function(){window.print();},600);}<\/script></body></html>';
        w.document.open();w.document.write(html);w.document.close();
      }).catch(function(){try{w.close();toast('⚠️ تعذّر تجهيز التقرير');}catch(e){}});
    }
    function addReportButton(host){
      var head=host.querySelector('.pf-head');if(!head||head.querySelector('[data-v2repbtn]'))return;
      if(!host.querySelectorAll('button.pf-card').length)return;
      var b=document.createElement('button');b.className='btn btn-ghost btn-sm';b.setAttribute('data-v2repbtn','1');b.textContent='📘 تقرير السنة';b.onclick=function(){try{buildReport();}catch(e){}};head.appendChild(b);
    }
    var busy=false,obs=null;
    function enhance(){
      if(busy)return;var host=document.getElementById('pfProHost');if(!host)return;busy=true;
      try{if(obs)obs.disconnect();enhanceStds(host);enhanceStd(host);enhanceMain(host);addFillButton(host);addYearButton(host);addReportButton(host);}catch(e){}
      finally{busy=false;try{if(obs&&host)obs.observe(host,{childList:true});}catch(e){}}
    }
    function attach(){
      var host=document.getElementById('pfProHost');if(!host)return false;
      if(host.getAttribute('data-v2obs'))return true;host.setAttribute('data-v2obs','1');
      obs=new MutationObserver(function(){setTimeout(enhance,0);});obs.observe(host,{childList:true});enhance();return true;
    }
    var bodyObs=new MutationObserver(function(){try{attach();}catch(e){}});
    bodyObs.observe(document.documentElement,{childList:true,subtree:true});
    setTimeout(function(){try{attach();}catch(e){}},800);
  }catch(e){try{console.warn('mx-portfolio-v2 disabled:',e);}catch(_){}}
})();
