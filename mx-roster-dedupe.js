/* إزالة ازدواجية طالبين من قائمة الشعبة «هـ» في تطبيق المعلم (يبقيان في «د») — يُنفَّذ عند فتح التطبيق ولا يفعل شيئًا إن لم يوجد التكرار، لا يمس قاعدة البيانات.
   تعطيل: localStorage.mx_dedupe_hd='off' */
(function(){
  'use strict';
  /* كل عنصر: الطالب يبقى في keep ويُزال من drop */
  var PAIRS=[{id:'mv6ioq3pwqtk',keep:'g12_s1_د',drop:'g12_s1_ه'},{id:'mv6ioq3n3fad',keep:'g12_s1_د',drop:'g12_s1_ه'},{id:'mv6ioq3i9nbe',keep:'g12_s1_ج',drop:'g12_s1_د',name:'علي محمد أحمد مهنى'},{id:'mv6ioq2q177h',keep:'g12_s1_ه',drop:'g12_s1_أ',name:'عبدالملك هادي محمد حكمي'}];
  function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
  function run(){
    try{
      if(lsGet('mx_dedupe_hd')==='off')return true;
      var S=window.state;if(!S||!S.classes)return false;
      var changed=false;
      PAIRS.forEach(function(P){
        var id=P.id,H=P.drop,D=P.keep,hl=S.classes[H],dl=S.classes[D];
        if(!Array.isArray(hl)||!Array.isArray(dl))return;
        var kept=dl.filter(function(s){return s&&s.id===id;})[0];
        if(!kept)return; /* لا نحذف إلا إن كان الطالب موجودًا في الشعبة التي يبقى فيها */
        if(P.name&&kept.name!==P.name){kept.name=P.name;changed=true;}
        var i=hl.findIndex(function(s){return s&&s.id===id;});
        if(i>=0){hl.splice(i,1);changed=true;}
        var sg=S.studentGrades||{},gh=sg[H],gd=sg[D];
        if(gh&&gd){['examsTotal'].forEach(function(c){if(gh[c]&&gh[c][id]&&!(gd[c]&&gd[c][id])){gd[c]=gd[c]||{};gd[c][id]=gh[c][id];}});}
        if(gh)['examsTotal','activity','cloudGradeItems','research','participation','worksheets'].forEach(function(c){if(gh[c]&&gh[c][id]!==undefined){delete gh[c][id];changed=true;}});
        var at=S.attendance&&S.attendance[H];
        if(at){Object.keys(at).forEach(function(sess){var r=at[sess];if(r&&r[id]){S.attendance[D]=S.attendance[D]||{};S.attendance[D][sess]=S.attendance[D][sess]||{};if(!S.attendance[D][sess][id])S.attendance[D][sess][id]=r[id];delete r[id];changed=true;}});}
      });
      if(changed&&typeof window.save==='function')window.save();
      try{if(changed&&typeof window.toast==='function')window.toast('✅ أُزيلت ازدواجية طلاب بين الشعب (طه، همامي، مهنى، حكمي)');}catch(e){}
      try{if(changed&&typeof window.render==='function')window.render();}catch(e){}
      return true;
    }catch(e){return true;}
  }
  var n=0,t=setInterval(function(){n++;if(run()||n>60)clearInterval(t);},1000);
})();
