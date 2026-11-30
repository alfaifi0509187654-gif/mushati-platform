/* Independent bag state: no writes to the platform's roster or official grades. */
export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const a = crypto.getRandomValues(new Uint8Array(16));
  a[6] = (a[6] & 15) | 64; a[8] = (a[8] & 63) | 128;
  return [...a].map((x,i) => ([4,6,8,10].includes(i)?'-':'')+x.toString(16).padStart(2,'0')).join('');
}
export function randomIndex(n) {
  if (!Number.isInteger(n) || n < 1) throw new Error('لا توجد أسماء مؤهلة للاختيار');
  const bound = 4294967296 - (4294967296 % n);
  const x = new Uint32Array(1);
  do { crypto.getRandomValues(x); } while (x[0] >= bound);
  return x[0] % n;
}
export function activeStudent(s) {
  return s && s.id && s.active !== false && !['archived','deleted','inactive'].includes(s.status) && !s.archived && (!s.archive_status || s.archive_status === 'active');
}
export function freshSession(classKey, teacherName) {
  return { id:uid(), classKey, teacherName:teacherName||'المعلم', status:'active', startedAt:new Date().toISOString(), selectedStudentId:null, grantStudentId:null, grantEpoch:0, round:null, rounds:[], points:[], board:{operations:[],background:null,versions:[]}, activities:{}, seen:[], cloudId:null, lastSeq:0, lastSynced:null, question:'', lessonId:null };
}
export function createBagStore({storage=globalThis.localStorage, key='mashati_class_bag_3d_v1', notify=()=>{}, now=()=>Date.now()}={}) {
  let data={version:1,classes:{},classKey:null}, roster=[], error=null;
  try { const d=JSON.parse(storage.getItem(key)||'null'); if(d?.version===1&&d.classes&&typeof d.classes==='object') data=d; } catch (_) {}
  function persist() {
    try { storage.setItem(key,JSON.stringify(data)); error=null; } catch (_) { error='تعذر حفظ الحقيبة محليًا؛ صدّر نسخة قبل إغلاق الصفحة'; }
    notify();
  }
  function session() { return data.classKey ? data.classes[data.classKey] : null; }
  function requireSession() { const s=session(); if(!s||s.status!=='active') throw new Error('ابدأ حصة وحدد الشعبة أولًا'); return s; }
  function valid(id) { return roster.find(s=>s.id===id&&activeStudent(s)); }
  function select(id,{newRound=true}={}) {
    const s=requireSession(); if(!valid(id)) throw new Error('الطالب غير موجود أو غير نشط في هذه الشعبة');
    if(s.round?.status==='pending' && newRound) { s.round.status='skipped'; s.round.reason='تغيير الاختيار دون تقييم'; s.rounds.push({...s.round}); }
    s.selectedStudentId=id; s.grantStudentId=null; s.grantEpoch++;
    if(newRound) s.round={id:uid(),studentId:id,status:'pending',createdAt:new Date(now()).toISOString()};
    if(!s.seen.includes(id))s.seen.push(id); persist(); return s.round;
  }
  return {
    getSession:session, getData:()=>data, getError:()=>error, getStudents:()=>roster,
    enterClass(classKey,students,teacherName) {
      if(!classKey||typeof classKey!=='string')throw new Error('اختر الشعبة صراحة');
      const previous=session(); if(previous&&previous.classKey!==classKey){previous.grantStudentId=null;previous.grantEpoch++;}
      roster=(students||[]).filter(activeStudent).map(s=>({...s,id:String(s.id)}));
      data.classKey=classKey;
      if(!data.classes[classKey] || data.classes[classKey].status!=='active'){
        if(data.classes[classKey]){data.history||=[];data.history.push(JSON.parse(JSON.stringify(data.classes[classKey])));}
        data.classes[classKey]=freshSession(classKey,teacherName);
      }
      const s=session(); s.teacherName=teacherName||s.teacherName;
      if(s.selectedStudentId&&!valid(s.selectedStudentId)){s.selectedStudentId=null;s.grantStudentId=null;s.grantEpoch++;}
      persist(); return s;
    },
    newSession() { const old=session();if(!old)throw new Error('حدد الشعبة أولًا');old.status='ended';old.grantStudentId=null;old.grantEpoch++;if(!data.history)data.history=[];data.history.push(JSON.parse(JSON.stringify(old)));data.classes[data.classKey]=freshSession(old.classKey,old.teacherName);persist();return session(); },
    end() { const s=requireSession();s.status='ended';s.endedAt=new Date(now()).toISOString();s.grantStudentId=null;s.grantEpoch++;persist(); },
    setSelected:select,
    eligible({presentIds=null,groupIds=null,noRepeat=true,excludeIds=[]}={}) {
      const s=requireSession();let list=roster.filter(activeStudent).filter(x=>!excludeIds.includes(x.id));
      if(presentIds!==null)list=list.filter(x=>presentIds.includes(x.id));
      if(groupIds!==null)list=list.filter(x=>groupIds.includes(x.id));
      if(noRepeat){const rest=list.filter(x=>!s.seen.includes(x.id));if(rest.length)list=rest;else if(list.length)s.seen=[];}
      return list;
    },
    pick(options={}) { const list=this.eligible(options); if(!list.length)throw new Error('لا يوجد طلاب ضمن مرشح الاختيار؛ غيّر الحضور أو المجموعة');const chosen=list[randomIndex(list.length)];select(chosen.id);return chosen; },
    grant(id) { const s=requireSession();if(id!==s.selectedStudentId||!valid(id))throw new Error('اختر الطالب أولًا');s.grantStudentId=id;s.grantEpoch++;persist(); },
    revoke() { const s=requireSession();s.grantStudentId=null;s.grantEpoch++;persist(); },
    settle(delta,reason=''){const s=requireSession();if(![-1,0,1].includes(delta))throw new Error('قرار غير صالح');const r=s.round;if(!r)throw new Error('اختر طالبًا لهذه الجولة');if(r.status!=='pending')return {duplicate:true};r.status=delta===0?'skipped':'settled';r.delta=delta;r.reason=reason;r.settledAt=new Date(now()).toISOString();s.rounds.push({...r});if(delta!==0){const p={id:uid(),roundId:r.id,studentId:r.studentId,delta,reason,actor:'teacher',at:r.settledAt};s.points.push(p);persist();return p;}persist();return {skipped:true};},
    undoPoint(id) { const s=requireSession();const p=s.points.find(x=>x.id===id&&!x.reverseOf);if(!p)throw new Error('لم توجد عملية قابلة للتراجع');const prior=s.points.find(x=>x.reverseOf===id);if(prior)return {...prior,duplicate:true};const rev={id:uid(),studentId:p.studentId,roundId:p.roundId,delta:-p.delta,reverseOf:id,actor:'teacher',reason:'تراجع موثق',at:new Date(now()).toISOString()};s.points.push(rev);persist();return rev; },
    total(id) { return (session()?.points||[]).filter(x=>x.studentId===id).reduce((n,x)=>n+Number(x.delta||0),0); },
    updateActivity(tool,patch) { const s=requireSession();s.activities[tool]={...(s.activities[tool]||{}),...patch};persist(); },
    setQuestion(text) { requireSession().question=String(text||'').slice(0,2000);persist(); },
    addOperation(payload,actor='teacher',{epoch=null,id=uid()}={}) {
      const s=requireSession();if(actor!=='teacher'&&(actor!==s.grantStudentId||epoch!==s.grantEpoch))throw new Error('سُحبت صلاحية القلم أو انتهى التفويض');
      if(s.board.operations.some(x=>x.id===id))return null;
      if(actor!=='teacher'&&['clear','background'].includes(payload.kind))throw new Error('هذا الإجراء للمعلم فقط');
      const op={id,actor,kind:payload.kind,payload,at:new Date(now()).toISOString(),epoch:s.grantEpoch};s.board.operations.push(op);persist();return op;
    },
    setBackground(dataUrl) { const s=requireSession();if(dataUrl&&!/^data:image\//.test(dataUrl))throw new Error('صورة غير صالحة');s.board.background=dataUrl;persist(); },
    saveVersion(name,png) { const s=requireSession();s.board.versions.push({id:uid(),name:name||'نسخة السبورة',at:new Date(now()).toISOString(),png});persist(); },
    attachCloud(id) { requireSession().cloudId=id;persist(); },
    ingest(snapshot) {
      const s=session();if(!s||!snapshot)return;
      if(snapshot.class_key && snapshot.class_key!==s.classKey)throw new Error('رفضت بيانات من فصل آخر');
      s.cloudId=snapshot.id||s.cloudId;s.teacherName=snapshot.teacher_name||s.teacherName;
      if('selected_student' in snapshot){s.selectedStudentId=snapshot.selected_student;if(s.selectedStudentId&&!s.seen.includes(s.selectedStudentId))s.seen.push(s.selectedStudentId);}
      if('grant_student' in snapshot)s.grantStudentId=snapshot.grant_student;
      if('grant_epoch' in snapshot)s.grantEpoch=Number(snapshot.grant_epoch);
      if('active' in snapshot)s.status=snapshot.active?'active':'ended';
      if(snapshot.activities)s.activities=snapshot.activities;
      if('round' in snapshot)s.round=snapshot.round?{...snapshot.round,id:snapshot.round.id||snapshot.round.round_id,studentId:snapshot.round.studentId||snapshot.round.student_id}:null;
      if(snapshot.points)s.points=snapshot.points.map(p=>({...p,id:p.id||p.operation_id,studentId:p.studentId||p.student_id,roundId:p.roundId||p.round_id,reverseOf:p.reverseOf||p.reverse_of}));
      if(snapshot.selected_name)s.selectedName=snapshot.selected_name;
      for(const op of snapshot.ops||[]){const id=op.id||op.client_id;if(!s.board.operations.some(x=>x.id===id))s.board.operations.push({...op,id,actor:op.actor,kind:op.kind||op.payload?.kind});}
      s.lastSeq=Math.max(s.lastSeq,Number(snapshot.lastSeq||snapshot.last_seq||0));s.lastSynced=new Date(now()).toISOString();persist();
    },
    archiveCurrent(){const s=session();if(s){data.history||=[];data.history.push(JSON.parse(JSON.stringify(s)));persist();}},
    persist,
    clearRedo() {const s=requireSession();s.board.redo=[];persist();}
  };
}
export function visibleOperations(ops=[]) {
  const hidden=new Set();
  for(const op of ops){const p=op.payload||op;if(p.kind==='undo')hidden.add(p.target);if(p.kind==='redo')hidden.delete(p.target);}
  let result=[];
  for(const op of ops){const p=op.payload||op;if(hidden.has(op.id)||['undo','redo'].includes(p.kind))continue;if(p.kind==='clear')result=[];else result.push(op);}
  return result;
}
