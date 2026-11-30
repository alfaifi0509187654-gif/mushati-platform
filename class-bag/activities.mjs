/* Plain-JS classroom activities. Points belong exclusively to the parent's shared
 * decision panel. This module never reads grades, owns storage, or calls settle.
 * Client role checks are UI guards; the parent/server must also authorize writes. */
const tool = (id, title, description) => ({ id, title, description });
export const TOOL_GROUPS = [
  { id: 'participation', title: 'المشاركة والتفكير', tools: [
    tool('board', 'السبورة', 'مساحة كتابة مشتركة للمعلم والطالب المصرح له.'),
    tool('wheel', 'عجلة الأسماء', 'اختيار طالب حاضر دون تكرار حتى مشاركة الجميع.'),
    tool('whatdo', 'ماذا نفعل؟', 'مهام يخصصها المعلم، وتدوير بلا نقاط تلقائية.'),
    tool('pairs', 'الطالبان', 'فكّر، ناقش، اشرح مع تبادل المتحدث.'),
    tool('chair', 'كرسي التفكير', 'مفهوم وتلميحات وفرصة تجاوز دون إحراج.')
  ] },
  { id: 'time', title: 'الوقت والتهيئة', tools: [
    tool('timer', 'المؤقت', 'مدة تفكير مخصصة قابلة للإيقاف والتمديد.'),
    tool('quiet', 'الهدوء', 'مؤشر يدوي جماعي دون ميكروفون أو عقوبة.'),
    tool('bomb', 'تحدي التفكير', 'مدة معلنة وتنبيه لطيف، بلا انفجار.'),
    tool('sixty', 'الستون ثانية', 'استرجاع قصير مع إيقاف وتمديد وإعادة إلى 60.')
  ] },
  { id: 'learning', title: 'التعلم والتقدم', tools: [
    tool('vote', 'التصويت', 'سؤال وخيارات، وصوت واحد قابل للتغيير قبل الإغلاق.'),
    tool('quiz', 'المسابقة', 'أسئلة محررة ومراجعة بشرية دون تصحيح آلي.'),
    tool('ladder', 'سلم الإتقان', 'عشرون درجة للتقدم التعليمي، لا درجات رسمية.'),
    tool('monster', 'الصديق المتعاون', 'تحدي مفاهيم ودود، يراجع المعلم التفسير.')
  ] },
  { id: 'cooperation', title: 'التعاون والتقدير', tools: [
    tool('streak', 'الاستمرارية', 'هدف تعلم ومساهمون وأسباب وتراجع موثق.'),
    tool('honor', 'لوحة التقدير', 'شارات تعاون ومثابرة وتقدم من سجل النشاط فقط.'),
    tool('balance', 'ميزان الحجج', 'فريقان حقيقيان وأعداد حجج يراجعها المعلم.'),
    tool('race', 'سباق التعاون', 'عشر خطوات ونتيجة ثابتة حتى إعادة الجولة.'),
    tool('chests', 'صناديق المهام', 'تسع مهام محفوظة؛ لا مكافأة بمجرد الفتح.')
  ] }
];
const METADATA = new Map(TOOL_GROUPS.flatMap(g => g.tools).map(t => [t.id, t]));
const uuid = () => globalThis.crypto.randomUUID();
export const clamp = (n, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(n)) ? Number(n) : min));
const integer = (n, min, max) => Math.trunc(clamp(n, min, max));
const copy = value => JSON.parse(JSON.stringify(value));

export function eligibleStudents(students = [], classKey = null) {
  const seen = new Set();
  return students.filter(s => {
    if (!s || s.id == null || !String(s.id) || seen.has(String(s.id))) return false;
    if (s.present === false || s.isPresent === false || s.absent === true || s.active === false || s.archived === true) return false;
    if (['absent', 'غائب', 'inactive', 'archived', 'deleted'].includes(s.status) || ['absent', 'غائب'].includes(s.attendance) || ['absent', 'غائب'].includes(s.attendanceStatus)) return false;
    if (classKey != null && s.classKey != null && String(s.classKey) !== String(classKey)) return false;
    seen.add(String(s.id)); return true;
  }).map(s => ({ ...s, id: String(s.id), name: String(s.name ?? 'طالب') }));
}

/** Remaining seconds are derived from an absolute deadline, never interval ticks. */
export function timerRemaining(timer = {}, now = Date.now()) {
  if (timer.status === 'ended') return 0;
  const ms = timer.status === 'running'
    ? Number(timer.endAt) - now
    : Number(timer.remainingMs ?? Number(timer.duration ?? 60) * 1000);
  return Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
}
export function timerTransition(timer = {}, action, now = Date.now(), value, config = {}) {
  const { defaultDuration = 60, min = 1, max = 86400, fixedReset = false } = config;
  const duration = integer(timer.duration ?? defaultDuration, min, max);
  let next = { duration, remainingMs: duration * 1000, endAt: null, status: 'idle', ...timer };
  const remainingMs = next.status === 'running'
    ? Math.max(0, (Number(next.endAt) || 0) - now)
    : Math.max(0, Number(next.remainingMs ?? duration * 1000) || 0);
  if (action === 'duration') {
    const d = integer(value, min, max);
    return { duration: d, remainingMs: d * 1000, endAt: null, status: 'idle' };
  }
  if (action === 'reset') {
    const d = fixedReset ? defaultDuration : duration;
    return { duration: d, remainingMs: d * 1000, endAt: null, status: 'idle' };
  }
  if (action === 'start') {
    if (next.status === 'running' || next.status === 'ended' || remainingMs <= 0) return next;
    return { ...next, remainingMs, endAt: now + remainingMs, status: 'running' };
  }
  if (action === 'pause') {
    if (next.status !== 'running') return next;
    return { ...next, remainingMs, endAt: null, status: remainingMs > 0 ? 'paused' : 'ended' };
  }
  if (action === 'extend') {
    if (next.status === 'ended' || (next.status === 'running' && remainingMs <= 0)) return next;
    const extension = integer(value ?? 30, 0, max);
    const d = Math.min(max, duration + extension);
    const added = (d - duration) * 1000;
    return { ...next, duration: d, remainingMs: remainingMs + added,
      endAt: next.status === 'running' ? now + remainingMs + added : null };
  }
  if (action === 'finish' && next.status === 'running' && remainingMs <= 0)
    return { ...next, remainingMs: 0, endAt: null, status: 'ended' };
  return next;
}

function recorded(state, patch, action, { reason = '', studentId = null, now = Date.now(), operationId = uuid() } = {}) {
  const history = Array.isArray(state.history) ? state.history : [];
  if (history.some(h => h.id === operationId)) return state;
  const before = Object.fromEntries(Object.keys(patch).map(k => [k, state[k] ?? null]));
  return { ...state, ...patch, history: [...history, { id: operationId, action, reason: String(reason), studentId,
    actor: 'teacher', at: new Date(now).toISOString(), before: copy(before), after: copy(patch) }] };
}
export function undoActivity(state = {}, options = {}) {
  const history = Array.isArray(state.history) ? state.history : [];
  const undone = new Set(history.filter(h => h.undoOf).map(h => h.undoOf));
  const target = [...history].reverse().find(h => !h.undoOf && !undone.has(h.id) && h.before);
  if (!target) return state;
  const result = recorded(state, target.before, 'undo', { ...options, reason: options.reason || 'تراجع يدوي موثق' });
  if (result === state) return state;
  result.history[result.history.length - 1].undoOf = target.id;
  return result;
}
export function updateProgress(state = {}, delta = 0, options = {}) {
  const max = options.max ?? 20;
  const progress = integer((Number(state.progress) || 0) + Number(delta || 0), 0, max);
  if (progress === Number(state.progress ?? 0)) return state;
  return recorded(state, { progress }, 'progress', options);
}
export const progressPercent = (progress, max = 20) => max > 0 ? clamp(Number(progress) / max * 100, 0, 100) : 0;

/** Prefer unused students, then unused pairs; reset a cycle only when exhausted. */
export function uniquePair(students, previous = {}, random = Math.random) {
  const ids = [...new Set(students.map(s => String(typeof s === 'object' ? s.id : s)))];
  if (ids.length < 2) return { pairIds: [], usedIds: [], usedPairs: [] };
  const key = pair => JSON.stringify([...pair].sort());
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b]));
  let usedPairs = (previous.usedPairs || []).filter(p => pairs.some(pair => key(pair) === p));
  let candidates = pairs.filter(pair => !usedPairs.includes(key(pair)));
  if (!candidates.length) { usedPairs = []; candidates = pairs; }
  let usedIds = (previous.usedIds || []).filter(id => ids.includes(id));
  if (ids.every(id => usedIds.includes(id))) usedIds = [];
  const unused = ids.filter(id => !usedIds.includes(id));
  const score = pair => pair.filter(id => unused.includes(id)).length;
  const best = Math.max(...candidates.map(score));
  candidates = candidates.filter(pair => score(pair) === best);
  const sample = Number(random());
  const index = integer((Number.isFinite(sample) ? sample : 0) * candidates.length, 0, candidates.length - 1);
  const pairIds = candidates[index];
  usedIds = [...new Set([...usedIds, ...pairIds])];
  return { pairIds: [...pairIds], usedIds, usedPairs: [...usedPairs, key(pairIds)] };
}
export function openChestState(state = {}, index, studentId, now = Date.now()) {
  if (!Number.isInteger(index) || index < 0 || index > 8 || studentId == null || !String(studentId) || !state.roundId) return state;
  const opened = state.opened && typeof state.opened === 'object' ? state.opened : {};
  if (Object.prototype.hasOwnProperty.call(opened, index)) return state;
  return { ...state, opened: { ...opened, [index]: { id: uuid(), roundId: state.roundId,
    studentId: String(studentId), task: String(state.tasks?.[index] || DEFAULT_TASKS[index]), openedAt: new Date(now).toISOString() } } };
}
export function monsterClaim(state = {}, now = Date.now(), options = {}) {
  const energy = integer(state.energy ?? 100, 0, 100);
  if (state.timer?.status !== 'running' || timerRemaining(state.timer, now) <= 0 || energy <= 0 || state.ended) return state;
  const next = { energy: Math.max(0, energy - 10) };
  if (!next.energy) { next.ended = true; next.timer = { ...state.timer, status: 'ended', endAt: null, remainingMs: 0 }; }
  return recorded(state, next, 'manual-explanation', { ...options, now });
}
export function updateBalance(state = {}, team, delta, options = {}) {
  if (!['A', 'B'].includes(team)) return state;
  const counts = { A: integer(state.counts?.A ?? 0, 0, 1000000), B: integer(state.counts?.B ?? 0, 0, 1000000) };
  const next = integer(counts[team] + Number(delta || 0), 0, 1000000);
  if (next === counts[team]) return state;
  counts[team] = next;
  return recorded(state, { counts }, `argument-${team}`, options);
}
export function advanceRace(state = {}, team, options = {}) {
  if (!['A', 'B'].includes(team) || state.winner) return state;
  const counts = { A: integer(state.counts?.A ?? 0, 0, 10), B: integer(state.counts?.B ?? 0, 0, 10) };
  if (counts.A >= 10 || counts.B >= 10) return { ...state, counts, winner: counts.A >= 10 ? 'A' : 'B' };
  counts[team] = Math.min(10, counts[team] + 1);
  return recorded(state, { counts, winner: counts[team] === 10 ? team : null }, `race-${team}`, options);
}
export function ledgerTotals(ledger = []) {
  const totals = {};
  for (const entry of Array.isArray(ledger) ? ledger : []) {
    const id = entry?.studentId ?? entry?.student_id;
    const delta = Number(entry?.delta);
    if (id == null || !Number.isFinite(delta)) continue;
    Object.defineProperty(totals, String(id), { value: (Object.hasOwn(totals, String(id)) ? totals[String(id)] : 0) + delta,
      enumerable: true, writable: true, configurable: true });
  }
  return totals;
}
/** Ballot lists are deduplicated by learner; aggregated counts come from the parent. */
export function aggregateVotes(votes, options = [], pollId = null, presentIds = null) {
  const counts = options.map(() => 0);
  const optionIndex = value => {
    if (typeof value === 'number' || /^\d+$/.test(String(value))) return integer(value, 0, 9999);
    return options.findIndex(o => String(typeof o === 'object' ? o.id ?? o.label : o) === String(value));
  };
  if (votes && !Array.isArray(votes) && pollId && (votes.pollId || votes.poll_id) && (votes.pollId || votes.poll_id) !== pollId)
    return { counts, total: 0, percentages: counts.map(() => 0) };
  if (Array.isArray(votes) && votes.every(v => typeof v === 'number')) {
    votes.forEach((v, i) => { if (i < counts.length) counts[i] = integer(v, 0, 1000000); });
  } else if (Array.isArray(votes)) {
    const learners = new Map();
    for (const vote of votes) {
      const id = vote?.studentId ?? vote?.student_id ?? vote?.userId ?? vote?.user_id;
      const round = vote?.pollId ?? vote?.poll_id;
      if (id == null || (pollId && round && round !== pollId) || (presentIds && !presentIds.map(String).includes(String(id)))) continue;
      const index = optionIndex(vote.option ?? vote.optionIndex ?? vote.option_index ?? vote.choice);
      if (index >= 0 && index < counts.length) learners.set(String(id), index);
    }
    for (const index of learners.values()) counts[index]++;
  } else if (votes && typeof votes === 'object') {
    if (Array.isArray(votes.votes)) return aggregateVotes(votes.votes, options, pollId, presentIds);
    if (votes.ballots) return aggregateVotes(Object.entries(votes.ballots).map(([studentId, option]) => ({ studentId, option })), options, pollId, presentIds);
    const source = votes.counts ?? votes.totals ?? votes;
    if (Array.isArray(source)) {
      if (source.every(v => typeof v === 'number')) return aggregateVotes(source, options, pollId, presentIds);
      for (const entry of source) {
        const index = optionIndex(entry.choice ?? entry.option ?? entry.optionIndex);
        if (index >= 0 && index < counts.length) counts[index] = integer(entry.count ?? entry.n ?? 0, 0, 1000000);
      }
      const total = counts.reduce((sum, n) => sum + n, 0);
      return { counts, total, percentages: counts.map(n => total ? n / total * 100 : 0) };
    }
    if (!votes.counts && !votes.totals && presentIds && Object.keys(source).every(id => presentIds.map(String).includes(id)))
      return aggregateVotes(Object.entries(source).map(([studentId, option]) => ({ studentId, option })), options, pollId, presentIds);
    options.forEach((option, i) => {
      const label = typeof option === 'object' ? option.id ?? option.label : option;
      counts[i] = integer(source[i] ?? source[label] ?? 0, 0, 1000000);
    });
  }
  const total = counts.reduce((sum, n) => sum + n, 0);
  return { counts, total, percentages: counts.map(n => total ? n / total * 100 : 0) };
}

const DEFAULT_TASKS = ['فسّر مفهومًا بكلماتك.', 'اذكر مثالًا من الحياة.', 'صحّح فكرة شائعة وعلّل.', 'ارسم مخططًا بسيطًا.', 'قارن بين فكرتين.', 'اسأل سؤالًا لزملائك.', 'قدّم دليلًا على تفسيرك.', 'لخّص ما تعلمته.', 'اشكر مساهمة زميل واشرح أثرها.'];
const DEFAULT_ACTIVITIES = ['فكّر منفردًا ثم ناقش زميلك.', 'فسّر الفكرة بمثال.', 'ارسم خريطة مفاهيم.', 'اكتب سؤالًا وتأمل إجابته.'];
const TIMER_CONFIG = {
  timer: { defaultDuration: 60, min: 1, max: 86400 },
  bomb: { defaultDuration: 30, min: 10, max: 300 },
  sixty: { defaultDuration: 60, min: 1, max: 86400, fixedReset: true },
  monster: { defaultDuration: 60, min: 1, max: 86400, fixedReset: true }
};
const lines = value => String(value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => s.slice(0, 1000));
const scopeOf = s => s ? `${s.classKey}\u0000${s.id}` : '';
const clockText = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const pollOpen = s => Boolean(s.pollId && !s.closed && (s.open === true || s.status === 'open'));

export function mountActivity(host, requestedTool, api) {
  if (!host || typeof host.append !== 'function') throw new TypeError('Activity host must be a DOM element');
  const id = typeof requestedTool === 'object' ? requestedTool.id : requestedTool;
  const meta = METADATA.get(id);
  const doc = host.ownerDocument || globalThis.document;
  const scope = scopeOf(api.getSession());
  let disposed = false, shadow = null, base = null, signature = '', noticeText = '', busy = false, votesCache = null, votesPending = false;
  const root = doc.createElement('section'); root.className = 'bag-activity'; root.dataset.tool = String(id); root.dir = 'rtl';
  host.append(root);
  function node(tag, text, attrs = {}) {
    const element = doc.createElement(tag);
    if (text != null) element.textContent = String(text);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'className') element.className = value;
      else if (key === 'disabled') element.disabled = Boolean(value);
      else if (key === 'value') element.value = String(value ?? '');
      else element.setAttribute(key, String(value));
    }
    return element;
  }
  const session = () => api.getSession();
  const sameScope = () => !disposed && scopeOf(session()) === scope;
  const teacher = () => sameScope() && api.getRole?.() === 'teacher' && session()?.status === 'active';
  const roster = () => eligibleStudents(api.getStudents?.() || [], session()?.classKey);
  function selected() {
    const current = api.getSelected?.();
    return current && roster().find(s => s.id === String(current.id)) || null;
  }
  function state() {
    const raw = session()?.activities?.[id] || null;
    if (raw !== base) { base = raw; shadow = raw || {}; }
    return shadow || {};
  }
  function status(text) { noticeText = text; signature = ''; }
  async function publish(patch) {
    if (!teacher()) throw new Error('هذا الإجراء للمعلم في الحصة النشطة فقط.');
    const before = state();
    shadow = { ...before, ...patch };
    try {
      await api.updateActivity(id, patch);
      if (!sameScope()) return;
      base = session()?.activities?.[id] || null;
      shadow = { ...(base || {}), ...patch };
    } catch (error) { shadow = before; throw error; }
    signature = '';
  }
  const auditOptions = reason => ({ reason: reason || state().reason || 'مراجعة يدوية للنشاط', studentId: selected()?.id || null });
  const text = (value, className = 'bag-muted') => node('p', value, { className });
  function button(label, action, value = null, enabled = true, studentAction = false) {
    const b = node('button', label, { type: 'button', className: 'bag-btn', disabled: busy || !enabled || (!studentAction && !teacher()) });
    b.dataset.action = action; if (value != null) b.dataset.value = String(value); return b;
  }
  function field(form, label, name, value = '', options = {}) {
    const wrapper = node('label', null, { className: 'bag-field' }); wrapper.append(node('span', label));
    const input = node(options.multiline ? 'textarea' : 'input', null, { name, value, disabled: !teacher(), ...(!options.multiline ? { type: options.type || 'text' } : {}) });
    if (options.min != null) input.setAttribute('min', options.min);
    if (options.max != null) input.setAttribute('max', options.max);
    if (options.multiline) input.setAttribute('rows', options.rows || 3);
    input.setAttribute('maxlength', options.multiline ? 10000 : 2000);
    wrapper.append(input); form.append(wrapper); return input;
  }
  function form(action, label = 'حفظ الإعدادات') {
    const f = node('form', null, { className: 'bag-form' }); f.dataset.action = action;
    const submit = node('button', label, { type: 'submit', className: 'bag-btn', disabled: !teacher() || busy });
    f.append(submit); return f;
  }
  function meter(value, max, label) {
    const box = node('div', null, { className: 'bag-meter' });
    box.append(text(label));
    const progress = node('progress', null, { max, value: clamp(value, 0, max), 'aria-label': label });
    progress.max = max; progress.value = clamp(value, 0, max); box.append(progress); return box;
  }
  function historyView(s) {
    if (!s.history?.length) return;
    const details = node('details', null, { className: 'bag-history' }); details.append(node('summary', `سجل النشاط (${s.history.length})`));
    const list = node('ol');
    for (const h of s.history.slice(-20).reverse()) {
      const student = roster().find(st => st.id === h.studentId);
      list.append(node('li', `${h.action} — ${h.reason || 'قرار يدوي'}${student ? ` — ${student.name} (${student.id})` : ''} — ${h.at || ''}${h.undoOf ? ' — تراجع موثق' : ''}`));
    }
    details.append(list); root.append(details);
  }
  function getVotes() {
    if (!api.getVotes) return votesCache;
    try {
      if (votesPending) return votesCache;
      const result = api.getVotes();
      if (result?.then) {
        votesPending = true;
        result.then(value => { if (sameScope()) { votesCache = value; signature = ''; } })
          .catch(() => { if (sameScope()) status('تعذر تحديث نتائج التصويت.'); })
          .finally(() => { votesPending = false; });
      } else votesCache = result;
    } catch (_) { noticeText = 'تعذر تحديث نتائج التصويت.'; }
    return votesCache;
  }
  function timerView(s) {
    const config = TIMER_CONFIG[id]; const timer = s.timer || timerTransition({}, 'reset', Date.now(), null, config);
    const remaining = timerRemaining(timer);
    root.append(text(id === 'monster' ? 'مهلة التعاون: 60 ثانية، قابلة للتيسير بالتمديد.' : 'انتهاء الوقت لا يخصم نقاطًا ولا يحكم على الإجابة.'));
    const digits = node('div', clockText(remaining), { className: 'bag-timer', 'aria-label': 'الوقت المتبقي' }); digits.dataset.clock = 'time'; root.append(digits);
    const progress = meter(remaining, timer.duration || config.defaultDuration, 'الوقت المتبقي');
    progress.querySelector('progress').dataset.clock = 'progress'; root.append(progress);
    const message = text(remaining === 0 ? 'انتهت المهلة بلطف؛ ناقش الإجابة وخذ وقتًا إضافيًا عند الحاجة.' : timer.status === 'paused' ? 'متوقف مؤقتًا' : timer.status === 'running' ? 'جارٍ' : 'جاهز');
    message.dataset.clock = 'status'; root.append(message);
    const controls = node('div', null, { className: 'bag-actions' });
    controls.append(button(timer.status === 'paused' ? 'استئناف' : 'بدء', 'timer-start', null, remaining > 0 && timer.status !== 'running' && !s.ended && (id !== 'monster' || (s.energy ?? 100) > 0)),
      button('إيقاف مؤقت', 'timer-pause', null, timer.status === 'running' && remaining > 0),
      button('+30 ثانية', 'timer-extend', null, remaining > 0 && timer.status !== 'ended' && !s.ended),
      button(id === 'sixty' || id === 'monster' ? 'إعادة إلى 60 ثانية' : 'إعادة الضبط', 'timer-reset'));
    root.append(controls);
    if (id === 'timer' || id === 'bomb') {
      const f = form('timer-duration', 'ضبط المدة');
      field(f, id === 'bomb' ? 'مدة معلنة (10–300 ثانية)' : 'المدة بالثواني', 'duration', timer.duration, { type: 'number', min: config.min, max: config.max }); root.append(f);
    }
    if (id !== 'timer') {
      const f = form('task-save'); field(f, 'السؤال أو هدف التفكير', 'task', s.task || '', { multiline: true }); root.append(f);
      root.append(text(s.task || 'يحدد المعلم السؤال قبل البدء.', 'bag-task'));
    }
  }
  function renderVote(s, votes) {
    const f = form('vote-save', 'حفظ السؤال والخيارات');
    field(f, 'سؤال التصويت', 'question', s.question || '', { multiline: true });
    field(f, 'خيار في كل سطر (خياران على الأقل)', 'options', (s.options || ['أ', 'ب']).join('\n'), { multiline: true });
    if (pollOpen(s)) for (const el of f.querySelectorAll('input, textarea, button')) el.disabled = true;
    root.append(f, text(s.question || 'اكتب سؤالًا تشخيصيًا.', 'bag-task'));
    const open = pollOpen(s);
    root.append(button('بدء جولة تصويت جديدة', 'vote-start', null, !open), button('إغلاق التصويت وإظهار النتائج', 'vote-close', null, open));
    const studentVoter = sameScope() && api.getRole?.() === 'student' && session()?.status === 'active' && typeof api.castVote === 'function';
    const teacherVoter = teacher() && Boolean(selected()) && typeof api.castVote === 'function';
    root.append(text(open ? 'صوت واحد بحساب الطالب، يمكن تغييره قبل الإغلاق. لا نقاط تلقائية.' : 'التصويت مغلق.'));
    if (api.getRole?.() === 'teacher') root.append(text(teacherVoter ? `تسجيل صوت نيابة عن ${selected().name} (${selected().id}) فقط. يتحقق النظام من هويته وحضوره.` : 'اختر طالبًا حاضرًا لتسجيل صوته بالنيابة، أو ليصوت الطلاب بحساباتهم.'));
    const options = s.options || [];
    // The parent's cached getVotes can still refer to the last LOCAL round. The
    // persisted ballots map is authoritative locally; cloud results remain server-aggregated.
    const voteData = !session()?.cloudId && Object.hasOwn(s, 'ballots') ? { ballots: s.ballots || {} } : votes;
    const result = aggregateVotes(voteData, options, s.pollId, roster().map(st => st.id));
    const list = node('div', null, { className: 'bag-options' });
    options.forEach((option, index) => {
      const item = node('div', null, { className: 'bag-option' });
      item.append(button(option, 'vote-cast', index, (studentVoter || teacherVoter) && open, true));
      if (!open && s.pollId) item.append(meter(result.counts[index], Math.max(result.total, 1), `${result.counts[index]} صوت — ${result.percentages[index].toFixed(0)}%`));
      list.append(item);
    });
    root.append(list); if (!open && s.pollId) root.append(text(`مجموع الأصوات: ${result.total}`));
  }
  function renderTeams(s) {
    const students = roster();
    root.append(text('أضف الطالب المختار إلى فريق. التقدم حجج أو تعاون، وليس نقاطًا رسمية.'));
    root.append(button('إضافة المختار إلى أ', 'team-assign', 'A', Boolean(selected())), button('إضافة المختار إلى ب', 'team-assign', 'B', Boolean(selected())), button('توزيع الحاضرين على فريقين', 'team-distribute', null, students.length >= 2));
    const counts = { A: integer(s.counts?.A ?? 0, 0, id === 'race' ? 10 : 1000000), B: integer(s.counts?.B ?? 0, 0, id === 'race' ? 10 : 1000000) };
    const total = counts.A + counts.B;
    for (const team of ['A', 'B']) {
      const members = students.filter(st => (s.teams?.[team] || []).includes(st.id));
      const box = node('div', null, { className: 'bag-team' });
      box.append(node('h3', `الفريق ${team === 'A' ? 'أ' : 'ب'}: ${counts[team]}`), text(members.map(st => `${st.name} (${st.id})`).join('، ') || 'لم يُضف طلاب بعد.'));
      const percent = id === 'race' ? counts[team] * 10 : total ? counts[team] / total * 100 : 0;
      box.append(meter(percent, 100, id === 'race' ? `${counts[team]} / 10 خطوات` : `${counts[team]} حجة — ${percent.toFixed(0)}%`));
      box.append(button(id === 'race' ? 'اعتماد خطوة تعاون' : '+ حجة', 'team-plus', team, members.length > 0 && !s.winner));
      if (id === 'balance') box.append(button('− حجة (تصحيح)', 'team-minus', team, members.length > 0 && counts[team] > 0));
      root.append(box);
    }
    if (id === 'balance') root.append(button('تراجع عن آخر تعديل', 'undo', null, Boolean(s.history?.length)));
    if (id === 'race' && s.winner) root.append(node('h3', `اكتمل السباق: الفريق ${s.winner === 'A' ? 'أ' : 'ب'}. النتيجة محفوظة حتى إعادة الجولة.`, { className: 'bag-result' }));
    root.append(button('إعادة الجولة يدويًا', 'team-reset'));
  }
  function render() {
    if (disposed) return;
    if (!sameScope()) { root.replaceChildren(text('تغير الفصل أو الحصة. افتح الأداة مجددًا من الحقيبة.')); return; }
    const s = state(); const votes = id === 'vote' ? getVotes() : null;
    const snapshot = JSON.stringify([s, selected(), api.getRole?.(), session()?.status, id === 'honor' ? session()?.points : null, roster(), votes, noticeText, busy]);
    if (snapshot === signature) { updateClocks(); return; }
    signature = snapshot; root.replaceChildren();
    root.append(node('h2', meta?.title || 'أداة غير معروفة', { className: 'bag-activity-title' }));
    if (!meta || ['board', 'wheel'].includes(id)) { root.append(text('تُعرض هذه الأداة في مشهد الحقيبة الرئيسي.')); return; }
    const student = selected(); root.append(text(student ? `الطالب المختار: ${student.name} (${student.id})` : 'نشاط جماعي — لم يُحدد طالب حاضر.', 'bag-selected'));
    if (!teacher()) root.append(text('عرض فقط. التصويت متاح للطالب بحسابه أثناء فتح الجولة.'));
    if (noticeText) root.append(node('p', noticeText, { className: 'bag-status', role: 'status' }));
    if (TIMER_CONFIG[id]) timerView(s);
    if (id === 'streak') {
      const count = integer(s.progress ?? 0, 0, 1000000); const target = integer(s.target ?? 5, 1, 1000000);
      root.append(text(s.goal || 'حدد هدف تعلم معلنًا.', 'bag-task'), meter(count, target, `${count} إنجازات / هدف ${target}`));
      const f = form('streak-save'); field(f, 'هدف التعلم', 'goal', s.goal || ''); field(f, 'هدف عدد الإنجازات', 'target', target, { type: 'number', min: 1 }); field(f, 'سبب الاعتماد أو التصفير', 'reason', s.reason || '', { multiline: true }); root.append(f);
      root.append(button('اعتماد إنجاز مع المساهم المختار', 'streak-add', null, Boolean(student)), button('تراجع موثق', 'undo', null, Boolean(s.history?.length)), button('تصفير يدوي موثق', 'streak-reset'));
      const contributors = (s.history || []).filter(h => h.action === 'progress' && !s.history.some(r => r.undoOf === h.id));
      root.append(text(`المساهمون: ${[...new Set(contributors.map(h => h.studentId).filter(Boolean))].map(id => roster().find(st => st.id === id)).filter(Boolean).map(st => `${st.name} (${st.id})`).join('، ') || 'لم يعتمد إنجاز بعد.'}`));
    } else if (id === 'honor') {
      root.append(text('تقدير التعاون والتقدم والمثابرة. الأرقام من سجل نقاط النشاط فقط؛ لا نسب أعمال سنة ولا ترتيب علني.'));
      const totals = ledgerTotals(session()?.points);
      for (const st of roster()) {
        const card = node('article', null, { className: 'bag-honor-card' });
        const badges = (s.badges || []).filter(b => b.studentId === st.id && !(s.history || []).some(h => h.undoOf === b.operationId));
        card.append(node('h3', `${st.name} (${st.id})`), text(`رصيد نشاط الحصة: ${totals[st.id] || 0}`));
        for (const badge of badges) card.append(text(`${badge.label} — ${badge.reason}`, 'bag-badge')); root.append(card);
      }
      const f = form('honor-add', 'منح شارة للمختار'); field(f, 'الشارة (تعاون / تقدم / مثابرة)', 'badge', 'تعاون'); field(f, 'معيار التقدير وسببه', 'reason', '', { multiline: true }); root.append(f, button('تراجع عن آخر شارة', 'undo', null, Boolean(s.history?.length)));
    } else if (id === 'quiet') {
      const level = integer(s.level ?? 50, 0, 100); root.append(meter(level, 100, `المستوى اليدوي: ${level}%`));
      root.append(text('مؤشر يضبطه المعلم؛ لا تسجيل صوتي ولا ربط الضجيج بطالب ولا درجات فردية.'));
      const f = form('quiet-save'); field(f, 'هدف الصوت الملائم للنشاط', 'goal', s.goal || 'صوت مناسب للنقاش'); field(f, 'المستوى اليدوي (%)', 'level', level, { type: 'number', min: 0, max: 100 }); root.append(f);
      for (const n of [15, 50, 85]) root.append(button(`${n}%`, 'quiet-level', n)); root.append(text(s.goal || 'صوت مناسب للنقاش', 'bag-task'));
    } else if (id === 'vote') renderVote(s, votes);
    else if (id === 'whatdo') {
      const activities = s.tasks?.length ? s.tasks : DEFAULT_ACTIVITIES;
      const index = integer(s.index ?? 0, 0, activities.length - 1);
      root.append(text(activities[index], 'bag-task'), text(`المهمة ${index + 1} من ${activities.length}. ناقش معيار الإنجاز وتأمل النتيجة.`), button('تدوير المهمة بلا نقاط', 'whatdo-next'));
      const f = form('whatdo-save'); field(f, 'مهمة وتعليماتها في كل سطر', 'tasks', activities.join('\n'), { multiline: true }); field(f, 'هدف ومعيار الإنجاز', 'goal', s.goal || '', { multiline: true }); root.append(f, text(s.goal || 'يحدد المعلم معيار الإنجاز.'));
    } else if (id === 'pairs') {
      const pair = (s.pairIds || []).map(pid => roster().find(st => st.id === pid)).filter(Boolean);
      root.append(text('فكّر، ناقش، اشرح. الأسماء المختلفة تعتمد المعرفات، لا تشابه الأسماء.'));
      pair.forEach(st => root.append(node('article', `${st.name} (${st.id})${student?.id === st.id ? ' — المتحدث الحالي' : ''}`, { className: 'bag-pair' }), button('تعيين متحدث', 'pairs-speaker', st.id)));
      root.append(button('اختيار طالبين دون تكرار حتى استنفاد الدورة', 'pairs-pick', null, roster().length >= 2), button('تبادل المتحدث', 'pairs-swap', null, pair.length === 2));
    } else if (id === 'ladder') {
      const progress = integer(s.progress ?? 0, 0, 20);
      root.append(meter(progress, 20, `${progress} / 20 — ${progressPercent(progress).toFixed(0)}%`), text('تقدم إتقان فقط. ± هنا لا يعدل رصيد النقاط أو الدرجات الرسمية.'));
      const f = form('ladder-save'); field(f, 'هدف الدرجة ومعيار المراجعة', 'goal', s.goal || '', { multiline: true }); field(f, 'سبب تعديل التقدم', 'reason', s.reason || '', { multiline: true }); root.append(f);
      root.append(button('+ درجة إتقان', 'ladder-plus', null, progress < 20), button('− درجة إتقان', 'ladder-minus', null, progress > 0), button('تراجع موثق', 'undo', null, Boolean(s.history?.length)), text(s.goal || 'اعتمد التفسير يدويًا مع فرصة تصحيح.'));
    } else if (id === 'quiz') {
      const f = form('quiz-save', 'عرض السؤال'); field(f, 'السؤال', 'question', s.question || '', { multiline: true }); field(f, 'خيار في كل سطر (خياران على الأقل)', 'options', (s.options || []).join('\n'), { multiline: true }); root.append(f);
      if (s.presented) {
        root.append(text(s.question, 'bag-task'));
        (s.options || []).forEach((option, index) => root.append(button(`${option}${s.chosenIndex === index ? ' — الإجابة المقترحة' : ''}`, 'quiz-answer', index)));
        const review = form('quiz-review', 'إظهار مراجعة المعلم'); field(review, 'تعليل الطالب وتغذية المعلم الراجعة (دون تصحيح آلي)', 'feedback', s.feedback || '', { multiline: true }); root.append(review);
        if (s.reviewed) root.append(text(`مراجعة المعلم: ${s.feedback}`, 'bag-result'));
      }
    } else if (id === 'monster') {
      const energy = integer(s.energy ?? 100, 0, 100);
      root.append(node('div', 'صديقنا ينتظر التفسيرات ويساعدنا على مراجعة المفاهيم.', { className: 'bag-friendly-character' }), meter(energy, 100, `تحديات متبقية: ${energy}%`));
      root.append(button('اعتماد تفسير صحيح يدويًا (−10 من التحدي)', 'monster-claim', null, energy > 0 && !s.ended && s.timer?.status === 'running' && timerRemaining(s.timer) > 0));
      if (!energy || s.ended) root.append(text('انتهت جولة التعاون. لا نقاط تلقائية.', 'bag-result'));
    } else if (id === 'chair') {
      const f = form('chair-save'); field(f, 'المفهوم أو المهمة', 'task', s.task || '', { multiline: true }); field(f, 'تلميحات الزملاء', 'hints', s.hints || '', { multiline: true }); root.append(f);
      root.append(text(s.task || 'حدد مفهومًا واشرح طريقة التفكير.', 'bag-task'), text(`التلميحات: ${s.hints || 'يمكن طلب مساعدة الزملاء.'}`), button('اختيار طالب حاضر', 'chair-pick', null, roster().length > 0), button('تجاوز واختيار آخر بلا نقاط', 'chair-skip', null, roster().length > 1));
    } else if (id === 'balance' || id === 'race') renderTeams(s);
    else if (id === 'chests') {
      root.append(text('اختر الطالب ثم افتح مهمة. يراجع المعلم الإنجاز قبل أي مكافأة من لوحة القرار المشتركة. تكرار الفتح لا يمنح شيئًا.'));
      const tasks = s.tasks?.length === 9 ? s.tasks : DEFAULT_TASKS;
      const f = form('chests-save', 'حفظ المهام التسع'); field(f, 'تسع مهام، مهمة في كل سطر', 'tasks', tasks.join('\n'), { multiline: true, rows: 9 }); root.append(f);
      const grid = node('div', null, { className: 'bag-chests-grid' });
      for (let i = 0; i < 9; i++) {
        const entry = s.opened?.[i]; const card = node('article', null, { className: 'bag-chest' });
        card.append(button(`الصندوق ${i + 1}${entry ? ' — مفتوح' : ''}`, 'chest-open', i, !entry && Boolean(student)));
        if (entry) { const learner = roster().find(st => st.id === entry.studentId); card.append(text(entry.task, 'bag-task'), text(`مهمة ${learner?.name || 'الطالب'} (${entry.studentId}) — الفتح محفوظ، والمكافأة قرار منفصل.`)); }
        grid.append(card);
      }
      root.append(grid, button('جولة جديدة (لا نقاط)', 'chests-reset'));
    }
    historyView(s);
    root.append(text('نقاط التشجيع مستقلة: استخدم لوحة +1 / −1 / تجاوز / تراجع المشتركة، ولا تضف مكافأة ثانية لهذا التقدم.', 'bag-score-note'));
    updateClocks();
  }
  function updateClocks() {
    if (!TIMER_CONFIG[id] || !sameScope()) return;
    const s = state(); const timer = s.timer || timerTransition({}, 'reset', Date.now(), null, TIMER_CONFIG[id]);
    const remaining = timerRemaining(timer);
    const time = root.querySelector('[data-clock="time"]'); if (time) time.textContent = clockText(remaining);
    const progress = root.querySelector('[data-clock="progress"]'); if (progress) { progress.max = timer.duration; progress.value = remaining; }
    const message = root.querySelector('[data-clock="status"]');
    if (message) message.textContent = remaining === 0 ? 'انتهت المهلة بلطف؛ لا أثر على النقاط.' : timer.status === 'paused' ? 'متوقف مؤقتًا' : timer.status === 'running' ? 'جارٍ' : 'جاهز';
    if (remaining === 0) for (const b of root.querySelectorAll('[data-action="timer-start"], [data-action="timer-pause"], [data-action="timer-extend"], [data-action="monster-claim"]')) b.disabled = true;
  }
  function values(formElement) {
    const result = {};
    for (const input of formElement.querySelectorAll('input, textarea, select')) if (input.name) result[input.name] = String(input.value || '').trim();
    return result;
  }
  async function pickStudent(excludeIds = []) {
    const allowed = roster().filter(st => !excludeIds.includes(st.id));
    if (!allowed.length) throw new Error('لا يوجد طالب حاضر آخر مؤهل.');
    const exclude = [...new Set([...excludeIds, ...(api.getStudents?.() || []).filter(st => !allowed.some(a => a.id === String(st.id))).map(st => String(st.id))])];
    const chosen = await api.chooseStudent({ excludeIds: exclude });
    if (!sameScope() || !teacher()) return null;
    const sid = chosen && typeof chosen === 'object' ? chosen.id : chosen;
    const valid = allowed.find(st => st.id === String(sid));
    if (!valid) throw new Error('لم يعد الطالب حاضرًا في الفصل الحالي.');
    if (selected()?.id !== valid.id) await api.setSelected(valid.id);
    return valid;
  }
  async function act(action, value, data = {}) {
    if (!sameScope()) return;
    const s = state();
    if (action === 'vote-cast') {
      const voterRole = api.getRole?.();
      if (!['student', 'teacher'].includes(voterRole) || session()?.status !== 'active' || !pollOpen(s) || (voterRole === 'teacher' && !selected())) return;
      const index = Number(value); if (!Number.isInteger(index) || index < 0 || index >= (s.options || []).length) return;
      // Parent castVote must authenticate students and bind teacher proxy votes to
      // the currently selected learner; a student NEVER inherits that selection.
      await api.castVote(index); status('تم إرسال صوتك. يمكنك تغييره قبل الإغلاق.'); return;
    }
    if (!teacher()) return;
    if (action.startsWith('timer-')) {
      const timer = s.timer || timerTransition({}, 'reset', Date.now(), null, TIMER_CONFIG[id]);
      const command = action.slice(6);
      if (command === 'duration' && (!Number.isFinite(Number(data.duration)) || !data.duration || Number(data.duration) < TIMER_CONFIG[id].min || Number(data.duration) > TIMER_CONFIG[id].max)) throw new Error('أدخل مدة ضمن النطاق المعلن.');
      const next = timerTransition(timer, command, Date.now(), command === 'duration' ? data.duration : 30, TIMER_CONFIG[id]);
      const patch = { timer: next };
      if (id === 'monster' && command === 'reset') Object.assign(patch, { energy: 100, ended: false, roundId: uuid() });
      await publish(patch); return;
    }
    if (action === 'task-save') return publish({ task: data.task.slice(0, 2000) });
    if (action === 'undo') return publish(undoActivity(s, auditOptions()));
    if (action === 'streak-save') {
      if (!data.goal || !data.reason) throw new Error('حدد هدف التعلم وسبب الاعتماد.');
      return publish({ goal: data.goal, target: integer(data.target, 1, 1000000), reason: data.reason });
    }
    if (action === 'streak-add' || action === 'streak-reset') {
      if (!s.goal || !s.reason) throw new Error('احفظ هدفًا وسببًا قبل الاعتماد أو التصفير.');
      if (action === 'streak-add' && !selected()) throw new Error('اختر مساهمًا حاضرًا.');
      return publish(action === 'streak-add' ? updateProgress(s, 1, { ...auditOptions(), max: 1000000 }) : recorded(s, { progress: 0 }, 'manual-reset', auditOptions()));
    }
    if (action === 'honor-add') {
      if (!selected() || !data.badge || !data.reason) throw new Error('اختر طالبًا وحدد شارة ومعيارًا واضحًا.');
      const operationId = uuid();
      const badge = { id: uuid(), operationId, label: data.badge, reason: data.reason, studentId: selected().id, at: new Date().toISOString() };
      return publish(recorded(s, { badges: [...(s.badges || []), badge] }, 'badge', { ...auditOptions(data.reason), operationId }));
    }
    if (action === 'quiet-save') return publish({ goal: data.goal, level: integer(data.level, 0, 100) });
    if (action === 'quiet-level') return publish({ level: integer(value, 0, 100) });
    if (action === 'vote-save' || action === 'vote-start') {
      if (pollOpen(s)) throw new Error('أغلق الجولة الحالية قبل تغيير السؤال أو بدء جولة جديدة.');
      const question = action === 'vote-save' ? data.question : s.question;
      const options = action === 'vote-save' ? lines(data.options) : s.options;
      if (!question?.trim() || !options || options.length < 2 || options.length > 12 || new Set(options).size !== options.length) throw new Error('أدخل سؤالًا وخيارين مختلفين على الأقل (حتى 12 خيارًا).');
      if (action === 'vote-save') return publish({ question, options, status: 'draft', open: false, closed: true, pollId: null, ballots: {} });
      votesCache = null;
      return publish({ question, options, pollId: uuid(), status: 'open', open: true, closed: false, ballots: {}, startedAt: new Date().toISOString(), closedAt: null });
    }
    if (action === 'vote-close') {
      if (!pollOpen(s)) return;
      return publish({ status: 'closed', open: false, closed: true, closedAt: new Date().toISOString() });
    }
    if (action === 'whatdo-save') {
      const tasks = lines(data.tasks); if (!tasks.length) throw new Error('أدخل مهمة واحدة على الأقل.');
      return publish({ tasks, index: 0, goal: data.goal });
    }
    if (action === 'whatdo-next') return publish({ index: ((s.index || 0) + 1) % (s.tasks?.length || DEFAULT_ACTIVITIES.length) });
    if (action === 'pairs-pick') {
      const pair = uniquePair(roster(), s);
      if (pair.pairIds.length !== 2) throw new Error('يلزم طالبان حاضران على الأقل.');
      await publish({ ...pair, roundId: uuid() }); if (teacher()) await api.setSelected(pair.pairIds[0]); return;
    }
    if (action === 'pairs-speaker' || action === 'pairs-swap') {
      const pair = (s.pairIds || []).filter(pid => roster().some(st => st.id === pid));
      const sid = action === 'pairs-speaker' ? value : pair.find(pid => pid !== selected()?.id);
      if (pair.includes(sid)) await api.setSelected(sid); return;
    }
    if (action === 'ladder-save') return publish({ goal: data.goal, reason: data.reason });
    if (action === 'ladder-plus' || action === 'ladder-minus') return publish(updateProgress(s, action === 'ladder-plus' ? 1 : -1, auditOptions()));
    if (action === 'quiz-save') {
      const options = lines(data.options);
      if (!data.question || options.length < 2 || options.length > 12) throw new Error('اكتب سؤالًا وخيارين على الأقل (حتى 12).');
      return publish({ question: data.question, options, presented: true, chosenIndex: null, reviewed: false, feedback: '', roundId: uuid() });
    }
    if (action === 'quiz-answer') {
      const index = Number(value); if (!s.presented || !Number.isInteger(index) || index < 0 || index >= s.options.length) return;
      return publish({ chosenIndex: index, reviewed: false, feedback: '' });
    }
    if (action === 'quiz-review') {
      if (!s.presented || s.chosenIndex == null || !data.feedback) throw new Error('اختر الإجابة وأدخل مراجعة بشرية أولًا.');
      return publish({ feedback: data.feedback, reviewed: true });
    }
    if (action === 'monster-claim') return publish(monsterClaim(s, Date.now(), auditOptions('اعتماد المعلم لتفسير صحيح؛ ليس تسوية نقاط')));
    if (action === 'chair-save') return publish({ task: data.task, hints: data.hints });
    if (action === 'chair-pick' || action === 'chair-skip') {
      const chosen = await pickStudent(action === 'chair-skip' && selected() ? [selected().id] : []);
      if (chosen && sameScope()) return publish(recorded(s, { lastTaskAt: new Date().toISOString() }, action === 'chair-skip' ? 'skip-without-points' : 'choose', { ...auditOptions('اختيار بلا نقاط'), studentId: chosen.id })); return;
    }
    if (action === 'team-assign') {
      const student = selected(); if (!student || !['A', 'B'].includes(value) || s.winner) return;
      const teams = { A: (s.teams?.A || []).filter(pid => pid !== student.id && roster().some(st => st.id === pid)), B: (s.teams?.B || []).filter(pid => pid !== student.id && roster().some(st => st.id === pid)) };
      teams[value].push(student.id); return publish({ teams });
    }
    if (action === 'team-distribute') {
      if (s.winner) return;
      const students = roster(); if (students.length < 2) throw new Error('يلزم طالبان حاضران لتكوين فريقين.');
      const teams = { A: [], B: [] }; students.forEach((st, i) => teams[i % 2 ? 'B' : 'A'].push(st.id)); return publish({ teams });
    }
    if (action === 'team-plus' || action === 'team-minus') {
      if (!(s.teams?.[value] || []).some(pid => roster().some(st => st.id === pid))) throw new Error('أضف طالبًا حاضرًا إلى الفريق أولًا.');
      return publish(id === 'race' ? advanceRace(s, value, auditOptions()) : updateBalance(s, value, action === 'team-plus' ? 1 : -1, auditOptions()));
    }
    if (action === 'team-reset') return publish(recorded(s, { counts: { A: 0, B: 0 }, winner: null, roundId: uuid() }, 'manual-reset', auditOptions('جولة جديدة بلا نقاط')));
    if (action === 'chests-save') {
      const tasks = lines(data.tasks); if (tasks.length !== 9) throw new Error('أدخل تسع مهام بالضبط.');
      if (Object.keys(s.opened || {}).length) throw new Error('ابدأ جولة جديدة قبل تعديل مهام صناديق مفتوحة.');
      return publish({ tasks, roundId: s.roundId || uuid(), opened: s.opened || {} });
    }
    if (action === 'chest-open') {
      const student = selected(); if (!student) throw new Error('اختر طالبًا حاضرًا قبل فتح المهمة.');
      const index = Number(value); const initial = s.roundId ? s : { ...s, roundId: uuid(), tasks: s.tasks || [...DEFAULT_TASKS], opened: {} };
      const next = openChestState(initial, index, student.id);
      if (next === initial) return;
      return publish(next);
    }
    if (action === 'chests-reset') return publish(recorded(s, { roundId: uuid(), opened: {} }, 'new-chest-round', auditOptions('مهام جديدة؛ لا مكافأة تلقائية')));
  }
  async function dispatch(event) {
    let element;
    if (event.type === 'submit') { event.preventDefault(); element = event.target; }
    else { element = event.target.closest?.('button[data-action]'); if (!element || !root.contains(element) || element.disabled || event.detail > 1) return; }
    const action = element.dataset.action; if (!action) return;
    event.stopPropagation();
    if (disposed || busy || !sameScope()) return;
    busy = true;
    try { await act(action, element.dataset.value, event.type === 'submit' ? values(element) : {}); }
    catch (error) { if (sameScope()) status(error?.message || 'تعذر حفظ النشاط.'); }
    finally { busy = false; if (!disposed) { signature = ''; render(); } }
  }
  root.addEventListener('click', dispatch); root.addEventListener('submit', dispatch);
  render();
  const interval = globalThis.setInterval(() => {
    if (disposed) return;
    render();
    if (TIMER_CONFIG[id] && teacher() && !busy) {
      const s = state();
      if (s.timer?.status === 'running' && timerRemaining(s.timer) === 0) {
        busy = true;
        publish({ timer: timerTransition(s.timer, 'finish'), ...(id === 'monster' ? { ended: true } : {}) })
          .catch(error => status(error?.message || 'تعذر حفظ انتهاء المهلة.'))
          .finally(() => { busy = false; });
      }
    }
  }, 250);
  return { dispose() {
    if (disposed) return; disposed = true; globalThis.clearInterval(interval);
    root.removeEventListener('click', dispatch); root.removeEventListener('submit', dispatch); root.remove();
  } };
}
