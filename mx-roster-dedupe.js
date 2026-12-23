/* إزالة ازدواجية طالبين من قائمة الشعبة «هـ» في تطبيق المعلم (يبقيان في «د») — يُنفَّذ عند فتح التطبيق ولا يفعل شيئًا إن لم يوجد التكرار، لا يمس قاعدة البيانات.
   تعطيل: localStorage.mx_dedupe_hd='off' */
(function(){
  'use strict';
  var IDS=['mv6ioq3pwqtk','mv6ioq3n3fad'],H='g12_s1_ه',D='g12_s1_د',FLAG='mx_dedupe_hd_done';
  function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
  function run(){
    try{
      if(lsGet('mx_dedupe_hd')==='off')return true;
      var S=window.state;if(!S||!S.classes)return false;
      var hl=S.classes[H],dl=S.classes[D];if(!Array.isArray(hl)||!Array.isArray(dl))return false;
      var changed=false;
      IDS.forEach(function(id){
        var inD=dl.some(function(s){return s&&s.id===id;});
        if(!inD)return; /* لا نحذف إلا إن كان الطالب موجودًا في «د» */
        var i=hl.findIndex(function(s){return s&&s.id===id;});
        if(i>=0){hl.splice(i,1);changed=true;}
        var sg=S.studentGrades||{},gh=sg[H],gd=sg[D];
        if(gh&&gd&&gh.examsTotal&&gh.examsTotal[id]&&!(gd.examsTotal&&gd.examsTotal[id])){gd.examsTotal=gd.examsTotal||{};gd.examsTotal[id]=gh.examsTotal[id];}
        if(gh)['examsTotal','activity','cloudGradeItems','research','participation','worksheets'].forEach(function(c){if(gh[c]&&gh[c][id]!==undefined){delete gh[c][id];changed=true;}});
        var at=S.attendance&&S.attendance[H];
        if(at){Object.keys(at).forEach(function(sess){var r=at[sess];if(r&&r[id]){S.attendance[D]=S.attendance[D]||{};S.attendance[D][sess]=S.attendance[D][sess]||{};if(!S.attendance[D][sess][id])S.attendance[D][sess][id]=r[id];delete r[id];changed=true;}});}
      });
      if(changed&&typeof window.save==='function')window.save();
      try{if(changed&&typeof window.toast==='function')window.toast('✅ أُزيل طالبان مكرّران من قائمة الشعبة هـ (بقيا في د)');}catch(e){}
      try{if(changed&&typeof window.render==='function')window.render();}catch(e){}
      return true;
    }catch(e){return true;}
  }
  var n=0,t=setInterval(function(){n++;if(run()||n>60)clearInterval(t);},1000);
})();
