import {uid} from './store.mjs';
/** Pending ink is not acknowledged ink. Actor/epoch/session are captured at input. */
export function createWritingQueue({getStore,getCloud,getRole,getActor,onPaint=()=>{},onSnapshot=()=>{},onStatus=()=>{}}){
  let queue=[],pending=[],timer=null,inflight=false,stopped=false;
  function saveDraft(items,error){for(const entry of items){const s=getStore().getData().classes[entry.classKey];if(!s)continue;s.board.drafts||=[];s.board.drafts.push({operation:entry.op,actor:entry.actor,epoch:entry.epoch,cloudId:entry.sessionId,status:'not-synced',error:error?.code||'network',at:new Date().toISOString()});}getStore().persist();}
  function schedule(){clearTimeout(timer);if(!stopped&&queue.length)timer=setTimeout(flush,80);}
  async function flush(){if(stopped||inflight||!queue.length)return;inflight=true;const first=queue[0];let bytes=0;const batch=[];while(queue.length&&batch.length<32){const next=queue[0];if(next.sessionId!==first.sessionId||next.epoch!==first.epoch||next.actor!==first.actor)break;const size=JSON.stringify(next.op).length*3;if(batch.length&&bytes+size>95000)break;bytes+=size;batch.push(queue.shift());}
    try{const result=await first.cloud.stroke(first.sessionId,{id:uid(),ops:batch.map(x=>x.op)},first.epoch);if(getStore().getSession()?.cloudId===first.sessionId)onSnapshot(result);onStatus('تمت مزامنة دفعة الكتابة بعد تحقق الخادم من إذن القلم');}
    catch(e){saveDraft(batch,e);onStatus('لم تُقبل هذه الخطوط في الجلسة؛ حُفظت مسودة محلية غير متزامنة. '+(e.message||''),true);}
    finally{const ids=new Set(batch.map(x=>x.op.id));pending=pending.filter(x=>!ids.has(x.op.id));inflight=false;onPaint();schedule();}
  }
  return {
    enqueue(payload){const store=getStore(),s=store.getSession(),cloud=getCloud();if(!s||!s.cloudId||!cloud)throw new Error('لا توجد مشاركة متصلة');const actor=getActor();if(getRole()!=='teacher'&&(s.grantStudentId!==actor||s.status!=='active'))throw new Error('ليس لديك إذن كتابة حالي');const op={...payload,id:uid()};const entry={op,actor,sessionId:s.cloudId,classKey:s.classKey,epoch:s.grantEpoch,cloud};queue.push(entry);pending.push(entry);onPaint();onStatus('مسودة كتابة • بانتظار اعتماد الخادم');schedule();return op.id;},
    pendingOperations(){const s=getStore().getSession();return pending.filter(x=>x.sessionId===s?.cloudId).map(x=>({id:x.op.id,actor:x.actor,kind:x.op.kind,payload:x.op}));},
    async drain(){while(queue.length||inflight){if(!inflight)await flush();else await new Promise(r=>setTimeout(r,20));}},
    dispose(){stopped=true;clearTimeout(timer);if(queue.length){saveDraft(queue,{code:'closed-before-sync'});queue=[];}pending=[];onPaint();},
    getDiagnostics(){return {queued:queue.length,pending:pending.length,inflight};}
  };
}
