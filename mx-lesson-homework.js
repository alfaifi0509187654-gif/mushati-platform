/* واجبات الدروس: ربط الواجب بالدرس + حساب درجة الواجبات (من 10) تلقائيًا.
   لا يغيّر شكل البيانات الحالي: كل واجب يبقى داخل state.studentGrades[الشعبة].homework.assignments
   وتُضاف له حقول اختيارية فقط: lesson (رمز الدرس مثل 1-2) و due (موعد التسليم) و gid (معرّف مشترك بين الشعب).
   قواعد الحساب (قابلة للتعديل من state.hwRules):
   - النسبة = مجموع درجات الطالب ÷ مجموع الدرجات العظمى، والدرجة النهائية = النسبة × وزن الواجبات (10).
   - الواجب الذي لم يحن موعده ولم تُرصد له درجة لا يدخل في الحساب. بعد الموعد يُحتسب صفرًا.
   - يُسقَط أدنى واجب واحد إن بلغ عدد الواجبات المحتسبة 3 فأكثر.
   - الواجبات القديمة (بلا موعد) تُحتسب كما كانت. */
(function (root) {
  'use strict';

  function todayISO() { return new Date().toISOString().slice(0, 10); }

  /* دالة نقية قابلة للاختبار */
  function calc(assignments, stid, opts) {
    opts = opts || {};
    var today = opts.today || todayISO();
    var dropN = opts.dropLowest == null ? 1 : Math.max(0, Number(opts.dropLowest) || 0);
    var minForDrop = opts.minForDrop || 3;
    var list = Array.isArray(assignments) ? assignments : [];
    var items = [], pending = 0;
    list.forEach(function (a) {
      var max = Number(a && a.maxGrade) || 0;
      if (max <= 0) return;
      var g = a.grades && a.grades[stid];
      var graded = !!g && g.value !== null && g.value !== undefined && g.value !== '';
      if (!graded && a.due && String(a.due) > today) { pending++; return; }
      var val = graded ? Math.max(0, Math.min(max, Number(g.value) || 0)) : 0;
      items.push({ val: val, max: max, graded: graded });
    });
    if (!items.length) {
      return { value: null, max: null, count: list.length, entered: 0, percent: null, dropped: 0, pending: pending, score: null };
    }
    /* إعفاءات متجر الاستمرارية: تُستثنى أضعف واجبات الطالب قبل قاعدة إسقاط الأدنى (تبقى واجب واحد على الأقل) */
    var waive = Math.min(Math.max(0, Number(opts.waive) || 0), items.length - 1);
    if (waive > 0) {
      var ws = items.slice().sort(function (x, y) { return (x.val / x.max) - (y.val / y.max); }).slice(0, waive);
      items = items.filter(function (it) { return ws.indexOf(it) < 0; });
    }
    var dropped = 0;
    if (dropN > 0 && items.length >= minForDrop) {
      var n = Math.min(dropN, items.length - 2);
      if (n > 0) {
        var sorted = items.slice().sort(function (x, y) { return (x.val / x.max) - (y.val / y.max); });
        var gone = sorted.slice(0, n);
        items = items.filter(function (it) { return gone.indexOf(it) < 0; });
        dropped = n;
      }
    }
    var total = 0, maxTotal = 0, entered = 0;
    items.forEach(function (it) { total += it.val; maxTotal += it.max; if (it.graded) entered++; });
    var ratio = maxTotal > 0 ? total / maxTotal : 0;
    return {
      value: total, max: maxTotal, count: list.length, entered: entered,
      percent: Math.round(ratio * 100), dropped: dropped, pending: pending,
      ratio: ratio
    };
  }

  /* الدرجة من وزن الواجبات (10 افتراضيًا) بدقة منزلة عشرية */
  function score(result, weight) {
    if (!result || result.ratio == null) return null;
    return Math.round(result.ratio * (Number(weight) || 10) * 10) / 10;
  }

  /* تحليل الإنجاز: دالة نقية قابلة للاختبار.
     نسبة الإنجاز = عدد الواجبات المسلَّمة (لها درجة) ÷ الواجبات التي حان موعدها أو لها درجة.
     الواجب الذي لم يحن موعده ولا درجة له لا يُحتسب على أحد. */
  function insights(assignments, students, opts) {
    opts = opts || {};
    var today = opts.today || todayISO();
    var low = opts.lowThreshold == null ? 50 : Number(opts.lowThreshold);
    var list = (Array.isArray(assignments) ? assignments : []).filter(function (a) { return a && Number(a.maxGrade) > 0; });
    var studs = Array.isArray(students) ? students : [];
    function graded(a, id) { var g = a.grades && a.grades[id]; return !!g && g.value !== null && g.value !== undefined && g.value !== ''; }
    function ratio(a, id) { var max = Number(a.maxGrade); return Math.max(0, Math.min(max, Number(a.grades[id].value) || 0)) / max; }
    var lessons = {}, sumAll = 0, cntAll = 0, doneAll = 0, countedAll = 0;
    var perAssignment = list.map(function (a) {
      var duePassed = !a.due || String(a.due) <= today, n = 0, sum = 0;
      studs.forEach(function (s) { if (graded(a, s.id)) { n++; sum += ratio(a, s.id); } });
      var code = a.lesson || '';
      if (!lessons[code]) lessons[code] = { code: code, sum: 0, n: 0, assignments: 0 };
      lessons[code].sum += sum; lessons[code].n += n; lessons[code].assignments++;
      sumAll += sum; cntAll += n;
      return {
        id: a.id, title: a.title, lesson: code, due: a.due || '', max: Number(a.maxGrade), duePassed: duePassed,
        graded: n, total: studs.length, missing: duePassed ? studs.length - n : 0,
        rate: studs.length ? Math.round(n / studs.length * 100) : null,
        avg: n ? Math.round(sum / n * 100) : null
      };
    });
    var perStudent = studs.map(function (s) {
      var counted = 0, done = 0;
      list.forEach(function (a) {
        var g = graded(a, s.id), duePassed = !a.due || String(a.due) <= today;
        if (g || duePassed) { counted++; if (g) done++; }
      });
      doneAll += done; countedAll += counted;
      var r = calc(list, s.id, opts);
      var completion = counted ? Math.round(done / counted * 100) : null;
      return { id: s.id, name: s.name, counted: counted, done: done, completion: completion, percent: r.percent, low: completion != null && completion < low };
    });
    var perLesson = Object.keys(lessons).map(function (k) {
      var l = lessons[k];
      return { code: l.code, assignments: l.assignments, entries: l.n, avg: l.n ? Math.round(l.sum / l.n * 100) : null };
    });
    return {
      perAssignment: perAssignment, perStudent: perStudent, perLesson: perLesson,
      completion: countedAll ? Math.round(doneAll / countedAll * 100) : null,
      avg: cntAll ? Math.round(sumAll / cntAll * 100) : null,
      lowCount: perStudent.filter(function (x) { return x.low; }).length
    };
  }

  /* تحليل الأسئلة: نسبة الإجابة الصحيحة لكل سؤال وأكثر خيار خاطئ اختيارًا */
  function questionStats(assignment, items) {
    var qs = (assignment && assignment.questions) || [], subs = Array.isArray(items) ? items : [];
    return qs.map(function (q) {
      var total = 0, ok = 0, wrong = {};
      subs.forEach(function (s) {
        var a = s && s.answers && s.answers[q.id];
        if (a === undefined || a === null) { total++; return; }
        total++;
        if (Number(a) === q.answer) ok++; else wrong[a] = (wrong[a] || 0) + 1;
      });
      var top = null;
      Object.keys(wrong).forEach(function (k) { if (!top || wrong[k] > top.count) top = { index: Number(k), text: (q.options || [])[Number(k)], count: wrong[k] }; });
      return { id: q.id, q: q.q, total: total, correct: ok, rate: total ? Math.round(ok / total * 100) : null, wrongTop: top };
    });
  }

  /* إدخال بنك أسئلة جاهز دون استبدال أي سؤال موجود: يتجاهل المكرر بالمعرّف أو بنص السؤال مع خياراته */
  function normQ(q) { return String(q.q || '').replace(/\s+/g, ' ').trim() + '|' + (q.options || []).map(function (o) { return String(o).replace(/\s+/g, ' ').trim(); }).join('|'); }
  function seedBank(st, data) {
    if (!st || !data || !Array.isArray(data.questions) || !data.chapter_key) return 0;
    if (!st.questionBank) st.questionBank = {};
    var arr = st.questionBank[data.chapter_key];
    if (!Array.isArray(arr)) arr = st.questionBank[data.chapter_key] = [];
    var seenId = {}, seenTxt = {}, added = 0;
    arr.forEach(function (x) { seenId[x.id] = 1; seenTxt[normQ(x)] = 1; });
    data.questions.forEach(function (q) {
      if (!q || !q.id || !q.q || !Array.isArray(q.options) || !Number.isInteger(q.answer)) return;
      if (seenId[q.id] || seenTxt[normQ(q)]) return;
      arr.push(JSON.parse(JSON.stringify(q)));
      seenId[q.id] = 1; seenTxt[normQ(q)] = 1; added++;
    });
    return added;
  }

  var api = { calc: calc, score: score, insights: insights, questionStats: questionStats, seedBank: seedBank };
  root.mxHwCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  /* ===== ربط الحساب بالمنصة ===== */
  function rulesOpts() {
    var r = (root.state && root.state.hwRules) || {};
    return { dropLowest: r.dropLowest == null ? 1 : r.dropLowest, minForDrop: 3 };
  }
  function weight() { return (root.state && root.state.yearWorkWeights && root.state.yearWorkWeights.homework) || 10; }

  root.calcHomeworkScore = function (stid) {
    var o = rulesOpts(); o.waive = Number((((root.state || {}).streakWaivers || {})[root.stuOpenClass] || {})[stid]) || 0;
    return calc(root.getHomeworkAssignments(root.stuOpenClass), stid, o);
  };
  root.cdCalcHomeworkScore = function (stid) {
    var cg = root.CD && root.CD.state && root.CD.state.studentGrades && root.CD.state.studentGrades[root.CD.classKey];
    var arr = (cg && cg.homework && cg.homework.assignments) || [];
    if (!arr.length) return { percent: null };
    var o = rulesOpts(); o.waive = Number((((root.CD.state || {}).streakWaivers || {})[root.CD.classKey] || {})[stid]) || 0;
    var r = calc(arr, stid, o);
    return { percent: r.percent, ratio: r.ratio == null ? null : r.ratio };
  };

  /* ===== واجهة المنهج: أيقونة الواجبات ===== */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var viewClass = null, viewMode = 'lessons';

  function classKeys() {
    /* مفاتيح الشعب الفعلية هي مفاتيح state.classes (مثل g12_s1_أ) لا state.sections */
    var s = root.state || {};
    return Object.keys(s.classes || {}).filter(function (k) { return /^.+_.+_.+/.test(k) && s.classes[k] && s.classes[k].length; });
  }
  function classLabel(ck) { var p = String(ck).split('_'); return 'شعبة ' + (p.slice(2).join('_') || ck); }
  function chapters() {
    var cur = (root.state && root.state.curriculum && root.state.curriculum.g12_s1) || (root.CURRICULUM && root.CURRICULUM.g12_s1) || {};
    var all = Array.isArray(cur) ? cur : (cur.chapters || []);
    return all.slice(0, 4);
  }
  function lessonAssignments(ck, code) {
    return root.getHomeworkAssignments(ck).filter(function (a) { return a.lesson === code; });
  }
  function stats(ck, a) {
    var students = (root.state.classes && root.state.classes[ck]) || [];
    var n = 0;
    students.forEach(function (s) { if (a.grades && a.grades[s.id]) n++; });
    return { n: n, total: students.length };
  }

  /* ===== أسئلة تلقائية من بنك الفصل + نشر للطلاب + سحب التسليمات ===== */
  var subStats = {}, subData = {};
  function cloudOn() { return !!(root.__mx && root.__mx.isOn && root.__mx.isOn()); }
  function bankFor(code) {
    var ch = String(code || '').split('-')[0];
    var b = root.state && root.state.questionBank && root.state.questionBank['g12_s1::chapter-' + ch];
    return (Array.isArray(b) ? b : []).filter(function (q) {
      return q && q.status === 'approved' && typeof q.q === 'string' && q.q.trim() && Array.isArray(q.options) &&
        q.options.length >= 2 && q.options.length <= 6 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length;
    });
  }
  function usedIds(cks) {
    var u = {};
    cks.forEach(function (ck) { root.getHomeworkAssignments(ck).forEach(function (a) { (a.questions || []).forEach(function (q) { u[q.id] = 1; }); }); });
    return u;
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* يسحب n سؤالًا معتمدًا من بنك فصل الدرس، ويفضّل ما لم يُستخدم في واجبات سابقة. لا يؤلّف أسئلة. */
  function pick(code, n, cks) {
    var all = bankFor(code), used = usedIds(cks);
    var tagged = all.filter(function (q) { return q.lesson === code; });
    /* إن كان في البنك أسئلة موسومة بهذا الدرس تُفضَّل، ويُكمَّل الباقي من بقية أسئلة الفصل */
    var bank = tagged.length >= n ? tagged : tagged.concat(all.filter(function (q) { return q.lesson !== code; }));
    var fresh = shuffle(bank.filter(function (q) { return !used[q.id]; }));
    var again = shuffle(bank.filter(function (q) { return used[q.id]; }));
    if (tagged.length && tagged.length < n) { var tf = shuffle(tagged); fresh = tf.filter(function (q) { return !used[q.id]; }).concat(fresh.filter(function (q) { return q.lesson !== code; })); again = tf.filter(function (q) { return used[q.id]; }).concat(again.filter(function (q) { return q.lesson !== code; })); }
    return fresh.concat(again).slice(0, n).map(function (q) { return { id: q.id, q: q.q, options: q.options.slice(), answer: q.answer }; });
  }
  function publish(ck, a) {
    if (!a.questions || !a.questions.length) return Promise.resolve();
    if (!cloudOn()) { a.online = { at: (a.online && a.online.at) || 0, dirty: true }; return Promise.resolve(); }
    return root.__mx.rpc('mx_t_hw_publish', { p_a: { id: a.id, class_key: ck, lesson: a.lesson || '', title: a.title, max_grade: a.maxGrade, due: a.due || '', questions: a.questions, published: true } })
      .then(function (r) {
        if (r && r.ok) a.online = { at: Date.now() };
        else if (r && r.error === 'locked') { a.online = { at: (a.online && a.online.at) || Date.now(), locked: true }; root.toast('⚠️ ' + (r.message || 'الواجب مقفل لوجود تسليمات')); }
        else { a.online = { at: (a.online && a.online.at) || 0, dirty: true }; root.toast('⚠️ تعذر نشر الواجب للطلاب، سيُعاد المحاولة تلقائيًا'); }
        root.save();
      }).catch(function () { a.online = { at: (a.online && a.online.at) || 0, dirty: true }; root.save(); });
  }
  var pulling = false;
  function pull() {
    if (pulling || !cloudOn() || !root.state) return Promise.resolve();
    pulling = true;
    var jobs = [], changed = false;
    Object.keys(root.state.studentGrades || {}).forEach(function (ck) {
      var cg = root.state.studentGrades[ck];
      ((cg && cg.homework && cg.homework.assignments) || []).forEach(function (a) {
        if (!a.questions || !a.questions.length) return;
        var pre = (a.online && a.online.dirty) ? publish(ck, a) : Promise.resolve();
        jobs.push(pre.then(function () {
          if (!(a.online && a.online.at)) return null;
          return root.__mx.rpc('mx_t_hw_submissions', { p_id: a.id }).then(function (r) {
            var items = (r && r.items) || [];
            subStats[a.id] = items.length; subData[a.id] = items;
            items.forEach(function (it) {
              var ts = Date.parse(it.submitted_at) || 0, cur = a.grades && a.grades[it.student_id];
              if (!cur || ts > (cur.ts || 0)) { if (!a.grades) a.grades = {}; a.grades[it.student_id] = { value: Number(it.score), ts: ts, src: 'online' }; changed = true; }
            });
          });
        }).catch(function () {}));
      });
    });
    return Promise.all(jobs).then(function () {
      pulling = false;
      if (changed) root.save();
      var d = document.getElementById('lessonDetail');
      if (d && d.style.display === 'block' && d.innerHTML.indexOf('واجبات الدروس') >= 0) render();
    }).catch(function () { pulling = false; });
  }
  root.mxHwPull = pull;
  root.mxHwPick = pick;
  root.mxHwSeed = seedBank;
  setTimeout(pull, 7000);

  /* بنك أسئلة الفصل الأول: يُدخل مرة واحدة دون استبدال أي سؤال موجود */
  function seedChapter1(tries) {
    var st = root.state;
    if (!st || !st.classes) { if ((tries || 0) < 6) setTimeout(function () { seedChapter1((tries || 0) + 1); }, 3000); return; }
    if (st.bankSeeds && st.bankSeeds.ch1_v1) return;
    try {
      fetch(new URL('chapter1-question-bank.json', document.baseURI).href, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d) return;
          var n = seedBank(root.state, d);
          if (!root.state.bankSeeds) root.state.bankSeeds = {};
          root.state.bankSeeds.ch1_v1 = true;
          root.save();
          if (n && root.toast) root.toast('📚 أُضيف بنك أسئلة الفصل الأول (' + n + ' سؤالًا)');
        }).catch(function () {});
    } catch (e) {}
  }
  setTimeout(seedChapter1, 4000);
  setInterval(function () { if (!document.hidden) pull(); }, 300000);

  function qBadge(a) {
    if (!a.questions || !a.questions.length) return ' · يدوي (بلا أسئلة إلكترونية)';
    var state = a.online && a.online.at ? '🌐 منشور' : '⏳ بانتظار النشر';
    return ' · ' + state + ' · ' + a.questions.length + ' سؤال' + (subStats[a.id] != null ? ' · ' + subStats[a.id] + ' تسليم' : '');
  }
  function panel() {
    var keys = classKeys();
    if (!viewClass || keys.indexOf(viewClass) < 0) viewClass = root.stuOpenClass && keys.indexOf(root.stuOpenClass) >= 0 ? root.stuOpenClass : keys[0];
    var ck = viewClass;
    var rules = rulesOpts();
    var h = '<div class="card"><div class="card-title">📋 واجبات الدروس</div>' +
      '<div class="card-sub">واجبات كل درس تُجمع تلقائيًا في درجة الواجبات (' + weight() + ' من أعمال السنة). الواجب الذي لم يحن موعده لا يُحتسب على الطالب.</div>';
    if (!ck) {
      return h + '<div class="empty"><h4>لا توجد شعب مفعّلة</h4></div><button class="btn btn-ghost" style="margin-top:12px" onclick="closeEmbeddedLessons()">← رجوع</button></div>';
    }
    h += '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px"><label>🏫 الشعبة:</label><select class="form-input" style="max-width:200px" onchange="mxHwSetClass(this.value)">' +
      keys.map(function (k) { return '<option value="' + esc(k) + '"' + (k === ck ? ' selected' : '') + '>' + esc(classLabel(k)) + '</option>'; }).join('') + '</select>' +
      '<label style="margin-inline-start:12px"><input type="checkbox" ' + (rules.dropLowest > 0 ? 'checked ' : '') + 'onchange="mxHwToggleDrop(this.checked)"> إسقاط أدنى واجب (عند 3 واجبات فأكثر)</label></div></div>';
    h += tabsHtml();
    if (viewMode === 'insights') return h + insightsHtml(ck) + backBtn();
    if (viewMode === 'grid') return h + gridHtml(ck) + backBtn();
    chapters().forEach(function (ch) {
      h += '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">' + esc(ch.name) + '</div>';
      (ch.lessons || []).forEach(function (l) {
        var list = lessonAssignments(ck, l.code);
        h += '<div style="border-top:1px solid var(--border,#e2e8f0);padding:10px 0"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="flex:1">' + esc(l.code) + ' · ' + esc(l.title) + '</b><span class="sts-hint">' + list.length + ' واجب</span><button class="btn btn-primary btn-sm" onclick="mxHwOpenForm(\'' + esc(l.code) + '\')">+ واجب</button></div>';
        list.forEach(function (a) {
          var st = stats(ck, a);
          h += '<div class="hw-card" style="margin-top:8px"><div class="hw-card-head"><div style="flex:1"><div class="hw-title">' + esc(a.title) + '</div><div class="hw-meta">' + (a.due ? '📅 التسليم ' + esc(a.due) + ' · ' : '') + 'أقصى ' + esc(a.maxGrade) + ' · مرصود ' + st.n + '/' + st.total + qBadge(a) + '</div></div>' +
            '<button class="btn btn-ghost btn-sm" onclick="mxHwOpenGrades(\'' + esc(a.id) + '\')">رصد</button> ' +
            '<button class="btn btn-ghost btn-sm" onclick="mxHwOpenForm(\'' + esc(l.code) + '\',\'' + esc(a.id) + '\')">تعديل</button></div></div>';
        });
        h += '</div>';
      });
      h += '</div>';
    });
    return h + backBtn();
  }
  function backBtn() { return '<button class="btn btn-ghost" style="margin-top:12px" onclick="closeEmbeddedLessons()">← رجوع</button>'; }
  function tabsHtml() {
    var t = [['lessons', '📚 الدروس'], ['insights', '📊 الإنجاز'], ['grid', '✍️ الرصد الجماعي']];
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px">' + t.map(function (x) {
      return '<button class="btn ' + (viewMode === x[0] ? 'btn-primary' : 'btn-ghost') + ' btn-sm" onclick="mxHwSetMode(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join('') + '</div>';
  }
  function bar(p, color) {
    var v = p == null ? 0 : p;
    return '<div style="background:var(--border,#e2e8f0);border-radius:6px;height:8px;min-width:80px;overflow:hidden"><div style="width:' + v + '%;height:100%;background:' + (color || '#16a34a') + '"></div></div>';
  }
  function pctTxt(p) { return p == null ? '—' : p + '%'; }
  function lowT() { var r = (root.state && root.state.hwRules) || {}; return r.lowThreshold == null ? 50 : r.lowThreshold; }
  function insightsHtml(ck) {
    var students = (root.state.classes && root.state.classes[ck]) || [];
    var arr = root.getHomeworkAssignments(ck);
    if (!arr.length) return '<div class="card" style="margin-top:12px"><div class="empty"><h4>لا توجد واجبات لهذه الشعبة بعد</h4></div></div>';
    var I = insights(arr, students, { dropLowest: rulesOpts().dropLowest, lowThreshold: lowT() });
    var titleOf = {}; chapters().forEach(function (ch) { (ch.lessons || []).forEach(function (l) { titleOf[l.code] = l.title; }); });
    var h = '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">ملخص ' + esc(classLabel(ck)) + '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">' +
      '<div class="card" style="flex:1;min-width:130px"><div class="sts-hint">نسبة الإنجاز</div><b style="font-size:22px">' + pctTxt(I.completion) + '</b></div>' +
      '<div class="card" style="flex:1;min-width:130px"><div class="sts-hint">متوسط الدرجات</div><b style="font-size:22px">' + pctTxt(I.avg) + '</b></div>' +
      '<div class="card" style="flex:1;min-width:130px"><div class="sts-hint">طلاب دون ' + lowT() + '% إنجازًا</div><b style="font-size:22px">' + I.lowCount + '</b></div></div>' +
      '<div class="sts-hint" style="margin-top:8px">الإنجاز = الواجبات المسلَّمة ÷ الواجبات التي حان موعدها. الواجب الذي لم يحن موعده لا يُحتسب.</div></div>';
    h += '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">حسب الواجب</div><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><tr><th style="text-align:start">الواجب</th><th>التسليم</th><th>سلّم</th><th>لم يسلّم</th><th>المتوسط</th></tr>' +
      I.perAssignment.map(function (a) {
        return '<tr style="border-top:1px solid var(--border,#e2e8f0)"><td>' + esc(a.lesson ? a.lesson + ' · ' : '') + esc(a.title) + '</td><td style="text-align:center">' + (a.due ? esc(a.due) : '—') + '</td><td>' + bar(a.rate) + '<span class="sts-hint">' + a.graded + '/' + a.total + ' (' + pctTxt(a.rate) + ')</span></td><td style="text-align:center">' + (a.duePassed ? a.missing : '—') + '</td><td style="text-align:center">' + pctTxt(a.avg) + '</td></tr>';
      }).join('') + '</table></div></div>';
    h += '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">حسب الدرس (متوسط الدرجات)</div>' +
      I.perLesson.slice().sort(function (x, y) { return (x.avg == null ? 101 : x.avg) - (y.avg == null ? 101 : y.avg); }).map(function (l) {
        return '<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--border,#e2e8f0)"><div style="flex:1">' + esc(l.code ? l.code + ' · ' + (titleOf[l.code] || '') : 'بلا درس') + '</div><div style="width:120px">' + bar(l.avg, l.avg != null && l.avg < 50 ? '#dc2626' : '#16a34a') + '</div><b style="width:44px;text-align:center">' + pctTxt(l.avg) + '</b></div>';
      }).join('') + '</div>';
    var sorted = I.perStudent.slice().sort(function (x, y) { return (x.completion == null ? 101 : x.completion) - (y.completion == null ? 101 : y.completion); });
    h += '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">حسب الطالب (الأقل إنجازًا أولًا)</div>' +
      '<div style="margin:6px 0"><label>حد التنبيه: <input type="number" min="0" max="100" class="form-input" style="width:80px;display:inline-block" value="' + lowT() + '" onchange="mxHwSetLow(this.value)"> %</label></div>' +
      '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><tr><th style="text-align:start">الطالب</th><th>سلّم</th><th>الإنجاز</th><th>درجة الواجبات</th></tr>' +
      sorted.map(function (s) {
        var r = calc(arr, s.id, rulesOpts()), sc = score(r, weight());
        return '<tr style="border-top:1px solid var(--border,#e2e8f0);' + (s.low ? 'background:rgba(220,38,38,.08)' : '') + '"><td>' + (s.low ? '⚠️ ' : '') + esc(s.name) + '</td><td style="text-align:center">' + s.done + '/' + s.counted + '</td><td>' + bar(s.completion, s.low ? '#dc2626' : '#16a34a') + '<span class="sts-hint">' + pctTxt(s.completion) + '</span></td><td style="text-align:center">' + (sc == null ? '—' : sc + ' / ' + weight()) + '</td></tr>';
      }).join('') + '</table></div></div>';
    h += questionsHtml(ck, arr);
    return h;
  }
  function questionsHtml(ck, arr) {
    var rows = '';
    arr.forEach(function (a) {
      if (!a.questions || !a.questions.length || !subData[a.id] || !subData[a.id].length) return;
      var st = questionStats(a, subData[a.id]).filter(function (x) { return x.rate != null; }).sort(function (x, y) { return x.rate - y.rate; });
      rows += '<div style="margin-top:10px"><b>' + esc(a.lesson ? a.lesson + ' · ' : '') + esc(a.title) + '</b> <span class="sts-hint">(' + subData[a.id].length + ' تسليم)</span>' +
        st.map(function (x) {
          var hard = x.rate < 50;
          return '<div style="padding:6px 0;border-top:1px solid var(--border,#e2e8f0)"><div>' + (hard ? '⚠️ ' : '') + esc(x.q) + '</div><div style="display:flex;gap:10px;align-items:center"><div style="width:120px">' + bar(x.rate, hard ? '#dc2626' : '#16a34a') + '</div><b>' + x.rate + '%</b><span class="sts-hint">(' + x.correct + '/' + x.total + ' أجابوا صحيحًا)' + (x.wrongTop ? ' · أكثر خطأ: «' + esc(x.wrongTop.text) + '» ×' + x.wrongTop.count : '') + '</span></div></div>';
        }).join('') + '</div>';
    });
    return '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">تحليل الأسئلة الإلكترونية</div>' +
      (rows || '<div class="sts-hint">يظهر هنا بعد أن يسلّم الطلاب واجبات إلكترونية. السؤال الذي تقل نسبة صوابه عن 50% يُعلَّم بـ ⚠️: إما صعب أو فيه خلل في الصياغة.</div>')  + '</div>';
  }
  function sortedAssignments(ck) {
    return root.getHomeworkAssignments(ck).slice().sort(function (a, b) { return String(a.lesson || '').localeCompare(String(b.lesson || ''), undefined, { numeric: true }) || String(a.due || a.date || '').localeCompare(String(b.due || b.date || '')); });
  }
  function gridHtml(ck) {
    var students = (root.state.classes && root.state.classes[ck]) || [];
    var arr = sortedAssignments(ck);
    if (!arr.length) return '<div class="card" style="margin-top:12px"><div class="empty"><h4>لا توجد واجبات لهذه الشعبة بعد</h4></div></div>';
    var h = '<div class="card" style="margin-top:12px"><div class="card-title" style="font-size:16px">الرصد الجماعي</div><div class="sts-hint">اكتب الدرجة ثم Tab للانتقال للخانة التالية. 🌐 = درجة من الحل الإلكتروني (تعديلها يدويًا يستبدلها). أزرار التعبئة تملأ الخانات الفارغة فقط ولا تغيّر المرصود.</div>' +
      '<div style="overflow:auto;max-height:70vh;margin-top:8px"><table style="border-collapse:collapse;min-width:100%"><tr><th style="text-align:start;position:sticky;inset-inline-start:0;background:var(--card,#fff)">الطالب</th>' +
      arr.map(function (a) {
        return '<th style="min-width:110px;padding:4px"><div>' + esc(a.lesson ? a.lesson + ' · ' : '') + esc(a.title) + '</div><div class="sts-hint">من ' + esc(a.maxGrade) + (a.due ? ' · ' + esc(a.due) : '') + '</div>' +
          '<button class="btn btn-ghost btn-sm" title="املأ الفارغ بالدرجة العظمى" onclick="mxHwFill(\'' + esc(a.id) + '\',\'max\')">الكل كامل</button> <button class="btn btn-ghost btn-sm" title="املأ الفارغ بصفر" onclick="mxHwFill(\'' + esc(a.id) + '\',\'zero\')">الفارغ 0</button></th>';
      }).join('') + '</tr>' +
      students.map(function (s, i) {
        return '<tr style="border-top:1px solid var(--border,#e2e8f0)"><td style="white-space:nowrap;position:sticky;inset-inline-start:0;background:var(--card,#fff)">' + (i + 1) + '. ' + esc(s.name) + '</td>' + arr.map(function (a) {
          var g = a.grades && a.grades[s.id];
          return '<td style="text-align:center;padding:2px"><input type="number" class="gr-input" style="width:72px" min="0" max="' + esc(a.maxGrade) + '" placeholder="—" value="' + (g ? esc(g.value) : '') + '" onchange="mxHwGridSet(\'' + esc(a.id) + '\',\'' + esc(s.id) + '\',this)">' + (g && g.src === 'online' ? '<span title="درجة إلكترونية"> 🌐</span>' : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</table></div></div>';
    return h;
  }
  root.mxHwSetMode = function (m) { viewMode = m; render(); };
  root.mxHwSetLow = function (v) {
    v = Math.max(0, Math.min(100, Number(v) || 0));
    if (!root.state.hwRules) root.state.hwRules = {};
    root.state.hwRules.lowThreshold = v; root.save(); render();
  };
  root.mxHwGridSet = function (aid, stid, input) {
    var a = root.getHomeworkAssignments(viewClass).filter(function (x) { return x.id === aid; })[0];
    if (!a) return;
    var v = input.value;
    if (v === '' || v === null) { root.setHomeworkGrade(viewClass, aid, stid, null); return; }
    v = Math.max(0, Math.min(Number(a.maxGrade) || 10, Number(v) || 0));
    root.setHomeworkGrade(viewClass, aid, stid, v);
    input.value = v;
  };
  root.mxHwFill = function (aid, mode) {
    var a = root.getHomeworkAssignments(viewClass).filter(function (x) { return x.id === aid; })[0];
    if (!a) return;
    var students = (root.state.classes && root.state.classes[viewClass]) || [];
    var empty = students.filter(function (s) { return !(a.grades && a.grades[s.id]); });
    if (!empty.length) { root.toast('لا توجد خانات فارغة في هذا الواجب'); return; }
    var val = mode === 'max' ? (Number(a.maxGrade) || 10) : 0;
    if (!root.confirm('تعبئة ' + empty.length + ' خانة فارغة بالقيمة ' + val + ' في «' + (a.title || '') + '»؟ لن تتغير الدرجات المرصودة.')) return;
    empty.forEach(function (s) { root.setHomeworkGrade(viewClass, aid, s.id, val); });
    render(); root.toast('✅ تمت التعبئة');
  };

  function render() {
    var l = document.getElementById('eduListView'), d = document.getElementById('lessonDetail');
    if (l) l.style.display = 'none';
    if (d) { d.style.display = 'block'; d.innerHTML = panel(); }
  }
  root.openEducationAssignments = function () { render(); pull(); };
  root.mxHwSetClass = function (ck) { viewClass = ck; render(); };
  root.mxHwToggleDrop = function (on) {
    if (!root.state.hwRules) root.state.hwRules = {};
    root.state.hwRules.dropLowest = on ? 1 : 0;
    root.save(); render();
  };

  function findLesson(code) {
    var out = null;
    chapters().forEach(function (ch) { (ch.lessons || []).forEach(function (l) { if (l.code === code) out = l; }); });
    return out;
  }

  /* نموذج إضافة/تعديل */
  root.mxHwOpenForm = function (code, aid) {
    var ck = viewClass, a = null;
    if (aid) a = root.getHomeworkAssignments(ck).filter(function (x) { return x.id === aid; })[0];
    var les = findLesson(code);
    var keys = classKeys();
    var b = '<div class="field"><label>الدرس</label><div><b>' + esc(code) + ' · ' + esc(les ? les.title : '') + '</b></div></div>' +
      '<div class="field"><label>عنوان الواجب</label><input id="mxHwTitle" class="form-input" value="' + esc(a ? a.title : '') + '"></div>' +
      '<div class="field"><label>الدرجة العظمى</label><input id="mxHwMax" type="number" min="1" class="form-input" value="' + esc(a ? a.maxGrade : 10) + '"></div>' +
      '<div class="field"><label>موعد التسليم</label><input id="mxHwDue" type="date" class="form-input" value="' + esc(a && a.due ? a.due : '') + '"></div>';
    var avail = bankFor(code).length;
    if (!a) {
      b += '<div class="field"><label>الأسئلة الإلكترونية (تُسحب تلقائيًا من بنك الفصل)</label><input id="mxHwN" type="number" min="0" max="30" class="form-input" value="' + (avail ? Math.min(5, avail) : 0) + '"><div class="sts-hint">' +
        (avail ? 'المتاح في بنك الفصل: ' + avail + ' سؤالًا معتمدًا. اجعل العدد 0 لواجب يدوي بلا أسئلة.' : 'لا يوجد بنك أسئلة معتمد لفصل هذا الدرس، فسيُحفظ الواجب يدويًا.') + '</div></div>';
    } else if (a.questions && a.questions.length) {
      b += '<div class="field"><div class="sts-hint">يحوي ' + a.questions.length + ' سؤالًا إلكترونيًا.</div><label><input type="checkbox" id="mxHwRe"> سحب أسئلة جديدة بدل الحالية (لا يعمل بعد وجود تسليمات)</label></div>';
    } else if (avail) {
      b += '<div class="field"><label>إضافة أسئلة إلكترونية من بنك الفصل</label><input id="mxHwN" type="number" min="0" max="30" class="form-input" value="0"><div class="sts-hint">المتاح: ' + avail + ' سؤالًا.</div></div>';
    }
    if (!a) {
      b += '<div class="field"><label>الشعب</label><div>' + keys.map(function (k) {
        return '<label style="display:inline-block;margin:4px 10px 4px 0"><input type="checkbox" class="mxHwCk" value="' + esc(k) + '" ' + (k === ck ? 'checked' : '') + '> ' + esc(classLabel(k)) + '</label>';
      }).join('') + '</div></div>';
    }
    var f = '<button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>' +
      (a ? '<button class="btn btn-ghost" onclick="mxHwDelete(\'' + esc(aid) + '\')">حذف</button>' : '') +
      '<button class="btn btn-primary" onclick="mxHwSave(\'' + esc(code) + '\',' + (a ? '\'' + esc(aid) + '\'' : 'null') + ')">حفظ</button>';
    root.openModal('📝 واجب الدرس', b, f);
  };

  root.mxHwSave = function (code, aid) {
    var t = (document.getElementById('mxHwTitle').value || '').trim();
    var max = Number(document.getElementById('mxHwMax').value);
    var due = document.getElementById('mxHwDue').value || '';
    if (!t) { root.toast('⚠️ أدخل عنوان الواجب'); return; }
    if (!(max > 0)) { root.toast('⚠️ الدرجة العظمى يجب أن تكون أكبر من صفر'); return; }
    if (aid) {
      var a = root.getHomeworkAssignments(viewClass).filter(function (x) { return x.id === aid; })[0];
      if (!a) return;
      var wasQ = a.questions && a.questions.length;
      a.title = t; a.maxGrade = max; a.due = due; a.lesson = code;
      var re = document.getElementById('mxHwRe'), nEl = document.getElementById('mxHwN');
      var want = re && re.checked ? Math.min(30, Math.max(1, a.questions.length)) : (nEl ? Math.min(30, Math.max(0, Math.floor(Number(nEl.value) || 0))) : 0);
      if (want > 0) {
        if (bankFor(code).length) a.questions = pick(code, want, [viewClass]);
        else root.toast('⚠️ لا يوجد بنك أسئلة لهذا الفصل');
      }
      if (a.questions && a.questions.length) { publish(viewClass, a); }
      else if (wasQ) { /* لا شيء */ }
    } else {
      var cks = Array.prototype.map.call(document.querySelectorAll('.mxHwCk:checked'), function (x) { return x.value; });
      if (!cks.length) { root.toast('⚠️ اختر شعبة واحدة على الأقل'); return; }
      var gid = root.uid();
      var nEl2 = document.getElementById('mxHwN'), want2 = nEl2 ? Math.min(30, Math.max(0, Math.floor(Number(nEl2.value) || 0))) : 0;
      var qs = want2 > 0 && bankFor(code).length ? pick(code, want2, cks) : [];
      if (want2 > 0 && !qs.length) root.toast('⚠️ لا يوجد بنك أسئلة لهذا الفصل، حُفظ الواجب يدويًا');
      cks.forEach(function (ck) {
        var na = {
          id: root.uid(), title: t, maxGrade: max, date: new Date().toISOString().slice(0, 10),
          due: due, lesson: code, gid: gid, grades: {}
        };
        if (qs.length) na.questions = JSON.parse(JSON.stringify(qs));
        root.getHomeworkAssignments(ck).push(na);
        if (qs.length) publish(ck, na);
      });
    }
    root.save(); root.closeModal(); render(); root.toast('✅ تم حفظ الواجب');
  };

  root.mxHwDelete = function (aid) {
    var arr = root.getHomeworkAssignments(viewClass);
    var a = arr.filter(function (x) { return x.id === aid; })[0];
    if (!a) return;
    if (Object.keys(a.grades || {}).length) { root.toast('⚠️ لا يمكن حذف واجب فيه درجات مرصودة. عدّله بدل حذفه'); return; }
    if (!root.confirm('حذف هذا الواجب (لا توجد فيه درجات)؟')) return;
    arr.splice(arr.indexOf(a), 1);
    root.save(); root.closeModal(); render();
  };

  /* رصد الدرجات */
  root.mxHwOpenGrades = function (aid) {
    var ck = viewClass;
    var a = root.getHomeworkAssignments(ck).filter(function (x) { return x.id === aid; })[0];
    if (!a) return;
    var students = (root.state.classes && root.state.classes[ck]) || [];
    var b = '<div class="sts-hint">الدرجة العظمى ' + esc(a.maxGrade) + (a.due ? ' · التسليم ' + esc(a.due) : '') + '. اترك الخانة فارغة لعدم الرصد.</div>';
    students.forEach(function (s, i) {
      var g = a.grades && a.grades[s.id];
      b += '<div class="gr-row"><div class="gr-name">' + (i + 1) + '. ' + esc(s.name) + '</div><input type="number" class="gr-input" min="0" max="' + esc(a.maxGrade) + '" placeholder="—" value="' + (g ? esc(g.value) : '') + '" onchange="mxHwSetGrade(\'' + esc(aid) + '\',\'' + esc(s.id) + '\',this)"></div>';
    });
    root.openModal('📝 ' + esc(a.title), b, '<button class="btn btn-primary" onclick="closeModal();mxHwSetClass(mxHwViewClass())">تم</button>', { large: true });
  };
  root.mxHwViewClass = function () { return viewClass; };
  root.mxHwSetGrade = function (aid, stid, input) {
    var a = root.getHomeworkAssignments(viewClass).filter(function (x) { return x.id === aid; })[0];
    if (!a) return;
    var v = input.value;
    if (v === '' || v === null) { root.setHomeworkGrade(viewClass, aid, stid, null); return; }
    v = Math.max(0, Math.min(Number(a.maxGrade) || 10, Number(v) || 0));
    root.setHomeworkGrade(viewClass, aid, stid, v);
    input.value = v; input.classList.add('saved');
  };
})(typeof window !== 'undefined' ? window : globalThis);
