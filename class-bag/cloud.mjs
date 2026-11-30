/**
 * Secure class-bag transport. No endpoint, API key, token persistence or Realtime.
 * Inject an ALREADY authorized RPC wrapper:
 * teacher: (name,args) => window.__mx.rpc(name,args)
 * student: (name,args) => window.__mx.rpc(name,args,true,studentConfig)
 * `token` is the opaque mx_sessions UUID (or a function returning its current value),
 * never a Supabase JWT. Never put it in URLs, logs, DOM attributes or local storage.
 *
 * Stroke: {kind:'stroke',id:uuid,points:[[x,y],...],color:'#123456',width?,mode:'pen'|'eraser'}.
 * Text: {kind:'text',id?,text,x,y,size?,color?}. Coordinates are normalized.
 * Undo/redo: {kind:'undo'|'redo',target}. Clear: {kind:'clear'}.
 * Background: {kind:'background',data:'data:image/png;base64,...'} (bounded raster
 * only), or a solid color; SVG, HTML and arbitrary external URLs are rejected.
 * The previous type/fontSize/targetId dialect is also accepted by the server.
 * Batch: {ops:[...],clientId?}; at most 64 ops / 1500 points per stroke / 128 KiB.
 * A clientId belongs to a single immutable logical request; retry the SAME object
 * or provide the SAME explicit clientId. Server binds actor/action/payload/epoch.
 *
 * control: select {studentId,roundId}; grant {studentId}; revoke/end {};
 * activity {tool,patch}; poll_open {pollId,question,options:[strings]};
 * poll_close {pollId}; teacher_vote {studentId,pollId,choice}.
 * App-native activity {tool:'vote',patch:{pollId,question,options,status,open,closed}}
 * is routed through the SAME controlled lifecycle. Supplied ballots are rejected.
 * settle freezes one round once. undoPoint accepts a ledger id OR operationId.
 * Points here are a private class-bag ledger, NEVER automatically official grades.
 *
 * Snapshot ops are paged (200 scanned events). `lastSeq` is the next cursor,
 * `serverSeq` the high-water mark; repeat get(...,lastSeq) while hasMore.
 * Students get aggregate votes and only their own points; teachers get presence
 * and voteRows as well. list() is student-only: {student:{studentId,classKey,name},items}.
 * Snapshot: teacher_name, selected_name (only currently selected learner),
 * round:{id,studentId,status:'pending'|'settled'|'skipped'}, grant_epoch,
 * last_seq (alias lastSeq), points:{id,student_id,round_id,delta,reverse_of,...},
 * ops:{id:clientUUID,actor:'teacher'|studentId,kind,payload},
 * votes:{pollId,counts:[{choice,count}],ownChoice}. No other learners' private
 * ledgers, auth-owner UUIDs, raw tokens, official grades or private messages.
 */

const MESSAGES = Object.freeze({
  BAG_AUTH: 'يلزم تسجيل الدخول بحساب المعلم.',
  BAG_SESSION: 'انتهت جلسة الطالب أو لا تسمح بالمشاركة. سجّل الدخول مجددًا.',
  BAG_NOT_FOUND: 'الجلسة غير موجودة أو غير متاحة لهذا الحساب.',
  BAG_CLASS: 'هذه المشاركة غير متاحة لطالب هذا الفصل.',
  BAG_FORBIDDEN: 'ليس لديك إذن لتنفيذ هذه العملية.',
  BAG_EPOCH: 'تغيّر إذن الكتابة. حدّث الجلسة قبل المحاولة مجددًا.',
  BAG_ENDED: 'انتهت الجلسة ولا تقبل مشاركات جديدة.',
  BAG_PAYLOAD: 'بيانات المشاركة غير صالحة أو تتجاوز الحجم المسموح.',
  BAG_CLIENT_CONFLICT: 'معرّف المشاركة مستخدم لعملية مختلفة. لم تُحفظ العملية.',
  BAG_STROKE_EXISTS: 'معرّف الرسم مستخدم بالفعل.',
  BAG_STROKE_NOT_FOUND: 'الرسم المطلوب غير موجود.',
  BAG_CURSOR: 'تعذّر متابعة التحديثات. أعد تحميل الجلسة.',
  BAG_ACTION: 'عملية التحكم المطلوبة غير مدعومة.',
  BAG_ROUND: 'الدور المحدد ليس الدور الحالي لهذه الجلسة.',
  BAG_ROUND_EXISTS: 'معرّف الدور مستخدم بالفعل.',
  BAG_SETTLED: 'تم تثبيت نتيجة هذا الدور مسبقًا.',
  BAG_POINT: 'عملية النقاط الأصلية غير موجودة.',
  BAG_REVERSED: 'تم التراجع عن هذه النقاط مسبقًا.',
  BAG_POLL: 'التصويت المطلوب غير موجود.',
  BAG_POLL_EXISTS: 'معرّف التصويت مستخدم بالفعل.',
  BAG_POLL_CLOSED: 'التصويت مغلق ولا يقبل إجابات جديدة.',
  BAG_VOTE_EXISTS: 'تم حفظ إجابتك لهذا التصويت ولا يمكن تغييرها.',
  BAG_ROLE: 'هذه العملية غير متاحة في واجهة الطالب أو المعلم الحالية.',
  BAG_RESPONSE: 'وصلت استجابة غير صالحة. حدّث الجلسة ثم حاول مجددًا.',
  BAG_NETWORK: 'تعذّر الاتصال بالخادم. تحقق من اتصالك ثم حاول مجددًا.'
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class BagCloudError extends Error {
  constructor(code = 'BAG_NETWORK') {
    super(MESSAGES[code] || MESSAGES.BAG_NETWORK);
    this.name = 'BagCloudError';
    this.code = Object.hasOwn(MESSAGES, code) ? code : 'BAG_NETWORK';
  }
}

function stableError(error) {
  if (error instanceof BagCloudError) return error;
  // Keep raw SQL/network messages and credentials out of the user-facing Error.
  const source = typeof error === 'string' ? error :
    [error?.code, error?.message, error?.error, error?.details].filter(x => typeof x === 'string').join(' ');
  const code = source.match(/\bBAG_[A-Z_]+\b/)?.[0];
  if (code && MESSAGES[code]) return new BagCloudError(code);
  if (/permission denied|42501|jwt|unauthorized/i.test(source)) return new BagCloudError('BAG_AUTH');
  return new BagCloudError('BAG_NETWORK');
}

function uuid(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new BagCloudError('BAG_PAYLOAD');
  return value;
}
function clientUUID(value) {
  if (value != null) return uuid(value);
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues !== 'function') throw new BagCloudError('BAG_PAYLOAD');
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const s = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
function cursor(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new BagCloudError('BAG_CURSOR');
  return value;
}
function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BagCloudError('BAG_PAYLOAD');
  return value;
}

export function createBagCloud({ rpc, role, token } = {}) {
  if (typeof rpc !== 'function') throw new BagCloudError('BAG_NETWORK');
  if (!['teacher', 'student'].includes(role)) throw new BagCloudError('BAG_ROLE');
  const strokeIds = new WeakMap();
  const stops = new Set();
  const teacher = () => { if (role !== 'teacher') throw new BagCloudError('BAG_ROLE'); };
  const studentToken = () => {
    let current;
    try { current = typeof token === 'function' ? token() : token; }
    catch { throw new BagCloudError('BAG_SESSION'); }
    if (typeof current !== 'string' || !UUID.test(current)) throw new BagCloudError('BAG_SESSION');
    return current;
  };

  async function call(name, args) {
    try {
      let result = await rpc(name, args);
      // Supports existing __mx.rpc (raw JSON) and Supabase JS ({data,error}).
      if (result && typeof result === 'object' && 'error' in result) {
        if (result.error) throw result.error;
        if ('data' in result) result = result.data;
      }
      if (typeof result === 'string') {
        try { result = JSON.parse(result); } catch { throw new BagCloudError('BAG_RESPONSE'); }
      }
      if (!result || typeof result !== 'object' || Array.isArray(result)) throw new BagCloudError('BAG_RESPONSE');
      if (result.error) throw result.error;
      return result;
    } catch (error) { throw stableError(error); }
  }

  const api = {
    role,
    async create(classKey, title, teacherName = '') {
      teacher();
      if (typeof classKey !== 'string' || !classKey || typeof title !== 'string' || !title.trim() || typeof teacherName !== 'string') {
        throw new BagCloudError('BAG_PAYLOAD');
      }
      return call('mx_bag_t_create', { p_class_key: classKey, p_title: title, p_teacher_name: teacherName });
    },
    async get(sessionId, after = 0) {
      const args = { p_session: uuid(sessionId), p_after: cursor(after) };
      if (role === 'student') args.p_token = studentToken();
      return call(role === 'teacher' ? 'mx_bag_t_get' : 'mx_bag_s_get', args);
    },
    async list() {
      if (role !== 'student') throw new BagCloudError('BAG_ROLE');
      return call('mx_bag_s_list', { p_token: studentToken() });
    },
    async control(sessionId, action, value = {}, clientId) {
      teacher();
      if (typeof action !== 'string') throw new BagCloudError('BAG_PAYLOAD');
      return call('mx_bag_t_control', {
        p_session: uuid(sessionId), p_action: action, p_value: object(value), p_client: clientUUID(clientId)
      });
    },
    async stroke(sessionId, op, epoch) {
      object(op);
      let id = op.clientId ?? strokeIds.get(op);
      if (!id) {
        id = clientUUID(typeof op.id === 'string' && UUID.test(op.id) ? op.id : undefined);
        strokeIds.set(op, id);
      }
      // id is transport identity, not an actor-controllable payload field. Server
      // assigns drawable identity from this client UUID for a single operation.
      const { clientId: ignored, id: ignoredId, ...payload } = op;
      const args = { p_session: uuid(sessionId), p_client: uuid(id), p_payload: payload };
      if (role === 'student') {
        if (!Number.isSafeInteger(epoch) || epoch < 0) throw new BagCloudError('BAG_EPOCH');
        args.p_token = studentToken(); args.p_epoch = epoch;
      }
      // Preflight only: server validation remains authoritative for every batch.
      let bytes;
      try { bytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength; }
      catch { throw new BagCloudError('BAG_PAYLOAD'); }
      if (bytes > 131072) throw new BagCloudError('BAG_PAYLOAD');
      return call(role === 'teacher' ? 'mx_bag_t_stroke' : 'mx_bag_s_stroke', args);
    },
    async settle(sessionId, roundId, delta, reason = '', clientId) {
      teacher();
      if (![-1, 0, 1].includes(delta) || typeof reason !== 'string' || reason.length > 1000) throw new BagCloudError('BAG_PAYLOAD');
      return call('mx_bag_t_settle', {
        p_session: uuid(sessionId), p_round: uuid(roundId), p_delta: delta, p_reason: reason, p_client: clientUUID(clientId)
      });
    },
    async undoPoint(sessionId, operationId, clientId) {
      teacher();
      return call('mx_bag_t_undo_point', {
        p_session: uuid(sessionId), p_operation: uuid(operationId), p_client: clientUUID(clientId)
      });
    },
    async vote(sessionId, pollId, choice) {
      if (!Number.isInteger(choice) || choice < 0 || choice > 19) throw new BagCloudError('BAG_PAYLOAD');
      uuid(sessionId); uuid(pollId);
      if (role === 'student') return call('mx_bag_s_vote', {
        p_token: studentToken(), p_session: sessionId, p_poll: pollId, p_choice: choice
      });
      const snapshot = await api.get(sessionId);
      if (!snapshot.selected_student) throw new BagCloudError('BAG_FORBIDDEN');
      return api.control(sessionId, 'teacher_vote', {
        studentId: snapshot.selected_student, pollId, choice
      });
    },
    /** Poll every >=1 second ONLY while the document is visible. No overlapping
     * requests; drains cursor pages in order. Returns stop(); signal also cancels.
     * onSnapshot receives each page (not a concatenated history), including initial
     * snapshot and rev-only changes (e.g. votes). Consumer applies ops by seq/clientId.
     */
    watch(sessionId, onSnapshot, { after = 0, interval = 1000, signal, onError = () => {} } = {}) {
      uuid(sessionId); cursor(after);
      if (typeof onSnapshot !== 'function' || typeof onError !== 'function') throw new BagCloudError('BAG_PAYLOAD');
      const delay = Math.max(1000, Number.isFinite(interval) ? interval : 1000);
      const doc = typeof document === 'undefined' ? null : document;
      let next = after, timer = null, stopped = false, busy = false;
      const visible = () => !doc || doc.visibilityState !== 'hidden';
      const schedule = () => {
        if (!stopped && visible()) timer = setTimeout(tick, delay);
      };
      const stop = () => {
        stopped = true; clearTimeout(timer); timer = null;
        doc?.removeEventListener('visibilitychange', visibility);
        signal?.removeEventListener('abort', stop); stops.delete(stop);
      };
      const visibility = () => {
        clearTimeout(timer); timer = null;
        if (visible() && !busy && !stopped) void tick();
      };
      const tick = async () => {
        if (stopped || busy || !visible()) return;
        busy = true;
        try {
          let pages = 0;
          do {
            const page = await api.get(sessionId, next);
            if (stopped || !visible()) break;
            const last = page.lastSeq;
            if (!Number.isSafeInteger(last) || last < next || (page.hasMore && last === next)) throw new BagCloudError('BAG_RESPONSE');
            next = last;
            await onSnapshot(page);
            if (stopped || !visible() || !page.hasMore || ++pages >= 20) break;
          } while (true);
        } catch (error) {
          if (!stopped) {
            const stable = stableError(error);
            try { await onError(stable); } catch { /* callback failure must not break cleanup */ }
            if (['BAG_SESSION', 'BAG_AUTH', 'BAG_NOT_FOUND'].includes(stable.code)) stop();
          }
        } finally { busy = false; schedule(); }
      };
      stops.add(stop);
      doc?.addEventListener('visibilitychange', visibility);
      signal?.addEventListener('abort', stop, { once: true });
      if (signal?.aborted) stop();
      else if (visible()) void tick();
      return stop;
    },
    dispose() { for (const stop of [...stops]) stop(); }
  };
  return Object.freeze(api);
}

export default createBagCloud;
