/* ملف الإنجاز — تحسينات معزولة (نسبة لكل معيار + قوالب شواهد).
   يعمل كطبقة فوق ملف الإنجاز الحالي فقط: لا يغيّر أي منطق في المنصة، وأي خطأ فيه يُبتلع فتبقى الواجهة السابقة كما هي.
   للتعطيل فورًا: localStorage.setItem('mx_pf_v2','off') أو زر «تعطيل التحسينات» داخل ملف الإنجاز. */
(function(){
  try{
    var OFF=false;try{OFF=localStorage.getItem('mx_pf_v2')==='off';}catch(e){}
    if(OFF||window.__MX_MODE||/[?&](mx|chat)=/.test(location.search))return;
    var DEFAULT_TARGET=3;
    var TPL={
      1:['تسليم الخطط والتحضير في موعدها','تنفيذ مناوبة / إشراف','حضور اجتماع أو لجنة مدرسية'],
      2:['حضور ورشة عمل أو لقاء مهني','مشاركة في مجتمع تعلّم مهني','تبادل زيارات صفية'],
      3:['تقرير أُرسل لولي أمر','اجتماع / تواصل مع أولياء الأمور','متابعة حالة طالب مع ولي أمره'],
      4:['درس بالتعلّم التعاوني','درس بالاستقصاء / التجربة العملية','استراتيجية تدريس جديدة'],
      5:['خطة علاجية لطلاب متدنّي المستوى','برنامج إثرائي / تحفيز للمتفوقين','مقارنة نتائج قبل وبعد التدخّل'],
      6:['خطة توزيع المنهج للفصل','تحضير درس معتمد','خطة تعلّم فردية أو علاجية'],
      7:['عرض تفاعلي (شرائح رقمية)','توظيف منصة المشاطي في الدرس','فيديو أو محاكاة لتجربة'],
      8:['تهيئة المختبر / الصف','لوحة أو ركن تعليمي','قواعد الصف وتنظيمه'],
      9:['خطة إدارة الصف وتعزيز السلوك','سجل متابعة الحضور والسلوك','معالجة موقف صفي'],
      10:['تحليل نتائج اختبار','تشخيص مستويات الطلاب','تقرير فروق المستويات بين الشعب'],
      11:['اختبار قصير','ورقة عمل / تقويم أداء','تقويم بديل (مشروع / ملف إنجاز طالب)']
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

    var busy=false,obs=null;
    function enhance(){
      if(busy)return;var host=document.getElementById('pfProHost');if(!host)return;busy=true;
      try{if(obs)obs.disconnect();enhanceStds(host);enhanceStd(host);enhanceMain(host);}catch(e){}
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
