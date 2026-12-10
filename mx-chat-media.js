/* مرفقات الرسائل: صورة / فيديو قصير / رسالة صوتية + حفظ مسودة الكتابة. يعمل للمعلم والطالب.
   صيغة الرسالة: body = '​MX:' + JSON {k:image|audio|video, p:path, s:size, d:secs, t:caption} — لا تغيير في جداول الرسائل. */
(function () {
  if (window.cxMedia) return;
  var MARK = '​MX:', LIM = { image: 1500000, audio: 1500000, video: 8000000 }, MAXV = 20, MAXA = 120, PATH = /^[0-9a-f-]{36}\/[0-9a-f]+\/(dm|g)-[\w-]+\/[0-9a-f-]{36}\.[a-z0-9]{2,4}$/;
  var S = {}, urls = {}, rec = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(b) { if (typeof b !== 'string' || b.indexOf(MARK) !== 0) return null; try { var m = JSON.parse(b.slice(MARK.length)); return m && m.k && PATH.test(m.p || '') ? m : null; } catch (e) { return null; } }
  function label(b) { var m = parse(b); if (!m) return b; return ({ image: '📷 صورة', audio: '🎤 رسالة صوتية', video: '🎬 فيديو' }[m.k] || '📎 مرفق') + (m.t ? ' · ' + m.t : ''); }
  function body(b, linkify) {
    var m = parse(b); if (!m) return linkify(b);
    return '<div class="cx-md" data-p="' + m.p + '" data-k="' + esc(m.k) + '"><span class="cx-mdp">' + esc(label(MARK + JSON.stringify({ k: m.k, p: m.p }))) + ' …</span></div>' + (m.t ? '<div>' + linkify(m.t) + '</div>' : '');
  }
  function toast(t) { try { (window.toast || window.cdToast || alert)(t); } catch (e) { } }
  function ctx() { return typeof window.__cxCtx === 'function' ? window.__cxCtx() : Promise.reject(new Error('no ctx')); }
  function hdr(c, extra) { var h = Object.assign({ apikey: c.key }, extra || {}); if (c.student) h['x-student-token'] = c.student; else h.Authorization = 'Bearer ' + c.jwt; return h; }
  function sign(path) {
    var u = urls[path]; if (u && u.exp > Date.now()) return Promise.resolve(u.url);
    return ctx().then(function (c) { return fetch(c.base + '/functions/v1/mx-chat-media?a=sign&path=' + encodeURIComponent(path), { headers: hdr(c) }); })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.url) throw new Error(j.error || 'gone'); urls[path] = { url: j.url, exp: Date.now() + 50 * 60000 }; return j.url; }); });
  }
  /* حذف ملفات المرفقات بعد حذف رسائلها (الخادم لا يحذف ملفاً ما دامت رسالة تشير إليه) */
  function rm(bodies) {
    var paths = (bodies || []).map(function (b) { var m = parse(b); return m && m.p; }).filter(Boolean); if (!paths.length) return Promise.resolve(0);
    return ctx().then(function (c) { return fetch(c.base + '/functions/v1/mx-chat-media?a=rm', { method: 'POST', headers: hdr(c, { 'Content-Type': 'application/json' }), body: JSON.stringify({ paths: paths }) }); })
      .then(function (r) { return r.json(); }).then(function (j) { paths.forEach(function (p) { delete urls[p]; }); return j.removed || 0; }).catch(function () { return 0; });
  }
  function hydrate() {
    var list = document.querySelectorAll('.cx-md:not([data-h])'); if (!list.length) return;
    Array.prototype.forEach.call(list, function (el) {
      el.setAttribute('data-h', '1'); var p = el.getAttribute('data-p'), k = el.getAttribute('data-k');
      sign(p).then(function (url) {
        var n; if (k === 'image') { n = document.createElement('img'); n.loading = 'lazy'; n.alt = 'صورة'; n.onclick = function () { window.open(url, '_blank', 'noopener'); }; }
        else if (k === 'video') { n = document.createElement('video'); n.controls = true; n.preload = 'metadata'; n.setAttribute('playsinline', ''); }
        else { n = document.createElement('audio'); n.controls = true; n.preload = 'metadata'; }
        n.src = url; archive(p, url, k); n.onerror = function () { el.innerHTML = '<span class="cx-mdp">⌛ تعذّر تحميل المرفق</span>'; };
        el.innerHTML = ''; el.appendChild(n);
      }, function (e) { el.innerHTML = '<span class="cx-mdp">' + (String(e && e.message) === 'gone' ? '⌛ انتهت صلاحية المرفق (مُؤرشف)' : '⚠️ تعذّر تحميل المرفق') + '</span>'; el.removeAttribute('data-h'); el.setAttribute('data-h', 'x'); });
    });
  }
  /* ---------- أرشفة المعلم إلى OneDrive (مرة واحدة لكل مرفق، بعد التحقق من الحجم) ---------- */
  var AK = 'mx_media_arch', aq = Promise.resolve();
  function archived() { try { return JSON.parse(localStorage.getItem(AK) || '{}'); } catch (e) { return {}; } }
  function archive(path, url, kind) {
    if (window.__MX_MODE || !window.odIsReady || !window.odUploadFile) return; var A = archived(); if (A[path]) return;
    aq = aq.then(function () {
      if (!window.odIsReady()) return; var B = archived(); if (B[path]) return;
      return fetch(url).then(function (r) { if (!r.ok) throw new Error('dl'); return r.blob(); }).then(function (blob) {
        var ext = path.split('.').pop(), id = 'chat_' + path.split('/')[3].replace(/\.\w+$/, '');
        return window.odUploadFile(id, blob, { name: new Date().toISOString().slice(0, 10) + '_' + kind + '_' + id.slice(5, 13) + '.' + ext, section: 'الرسائل/' + ({ image: 'صور', video: 'فيديو', audio: 'صوت' }[kind] || 'أخرى') });
      }).then(function () { var C = archived(); C[path] = Date.now(); try { localStorage.setItem(AK, JSON.stringify(C)); } catch (e) { } }).catch(function () { });
    });
  }
  var hT = null; new MutationObserver(function () { if (hT) return; hT = requestAnimationFrame(function () { hT = null; try { hydrate(); ['cxIn', 'cxsIn'].forEach(function (i) { var t = document.getElementById(i); if (t && !t.__tg) { t.__tg = 1; tg(i); } }); } catch (e) { } }); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- مسودة الكتابة: لا تُمسح عند إعادة الرسم ---------- */
  var DR = {}, want = null;
  function dkey(id) { return (window.__cxConvKey || '') + '|' + id; }
  function draft(id) { return DR[dkey(id)] || ''; }
  function setDraft(id, v) { DR[dkey(id)] = v; }
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && (t.id === 'cxIn' || t.id === 'cxsIn')) want = t.id; });
  document.addEventListener('pointerdown', function (e) { var t = e.target; if (!(t && t.closest && t.closest('.cx-comp'))) want = null; }, true);
  function after(id, n) { n = n || 0; setTimeout(function () { var t = document.getElementById(id); if (!t) { if (n < 12) after(id, n + 1); return; } if (t.value) { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; } if (want === id && document.activeElement !== t) { try { t.focus(); var n = t.value.length; t.setSelectionRange(n, n); } catch (e) { } } tg(id); }, n ? 60 : 0); }

  /* ---------- شريط الأزرار: ➤ عند وجود نص/مرفق، والمايك عند الفراغ ---------- */
  function tg(id) {
    var t = document.getElementById(id); if (!t) return; var c = t.closest('.cx-comp'); if (!c) return;
    var has = !!t.value.trim() || !!(S[id] && S[id].att), snd = c.querySelector('.cx-send'), mic = c.querySelector('.cx-mic');
    if (snd) snd.style.display = has ? '' : 'none'; if (mic) mic.style.display = has ? 'none' : '';
  }
  function has(id) { return !!(S[id] && S[id].att); }

  /* ---------- قائمة + ---------- */
  function closeMenu() { var m = document.getElementById('cxPlusMenu'); if (m) m.remove(); }
  function plus(id, ev) {
    if (ev) ev.stopPropagation(); var old = document.getElementById('cxPlusMenu'); if (old) { old.remove(); return; }
    var b = ev && ev.currentTarget; var m = document.createElement('div'); m.id = 'cxPlusMenu'; m.className = 'cx-menu';
    m.innerHTML = '<button type="button" data-k="image">📷 صورة</button><button type="button" data-k="video">🎬 فيديو قصير</button>';
    m.addEventListener('click', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-k'); if (!k) return; closeMenu(); pick(id, k); });
    var host = b && b.closest('.cx-comp'); (host || document.body).appendChild(m);
    setTimeout(function () { document.addEventListener('click', closeMenu, { once: true }); }, 0);
  }
  function pick(id, kind) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = kind === 'image' ? 'image/*' : 'video/*'; i.style.display = 'none';
    i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (f) prepare(id, kind, f); }; document.body.appendChild(i); i.click();
  }
  function chip(id) {
    var a = S[id] && S[id].att, box = document.getElementById(id + 'Att'); if (!box) return;
    if (!a) { box.innerHTML = ''; box.style.display = 'none'; tg(id); return; }
    box.style.display = '';
    box.innerHTML = '<div class="cx-chip">' + (a.kind === 'image' && a.preview ? '<img src="' + a.preview + '" alt="">' : '<span class="ic">' + (a.kind === 'video' ? '🎬' : '🎤') + '</span>') + '<span class="tx">' + esc(a.name) + '<small>' + Math.max(1, Math.round(a.blob.size / 1024)) + ' ك.ب' + (a.secs ? ' · ' + Math.round(a.secs) + ' ث' : '') + '</small></span><button type="button" aria-label="إزالة" onclick="cxMedia.clear(\'' + id + '\')">✕</button></div>';
    tg(id);
  }
  function clear(id) { var a = S[id] && S[id].att; if (a && a.preview) { try { URL.revokeObjectURL(a.preview); } catch (e) { } } if (S[id]) S[id].att = null; chip(id); }

  /* ---------- تجهيز الصورة والفيديو ---------- */
  function loadImg(f) { return (window.createImageBitmap ? createImageBitmap(f, { imageOrientation: 'from-image' }).catch(function () { return null; }) : Promise.resolve(null)).then(function (bm) { if (bm) return bm; return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('bad')); }; im.src = URL.createObjectURL(f); }); }); }
  function compressImage(f) {
    return loadImg(f).then(function (im) {
      var w = im.width || im.naturalWidth, h = im.height || im.naturalHeight, sc = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      function enc(q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/jpeg', q); }); }
      return enc(0.72).then(function (b) { return b && b.size > 1200000 ? enc(0.5) : b; });
    });
  }
  function videoMeta(f) { return new Promise(function (res, rej) { var v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = function () { var d = v.duration; URL.revokeObjectURL(v.src); res({ d: d, w: v.videoWidth, h: v.videoHeight }); }; v.onerror = function () { rej(new Error('bad')); }; v.src = URL.createObjectURL(f); }); }
  function reencode(f, meta) {
    return new Promise(function (res, rej) {
      var v = document.createElement('video'); v.src = URL.createObjectURL(f); v.playsInline = true; v.muted = false; v.volume = 0; v.crossOrigin = 'anonymous';
      v.onloadeddata = function () {
        var sc = Math.min(1, 480 / Math.min(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc / 2) * 2; c.height = Math.round(v.videoHeight * sc / 2) * 2; var x = c.getContext('2d');
        var st = c.captureStream(24), as = v.captureStream ? v.captureStream() : null; if (as) as.getAudioTracks().forEach(function (t) { st.addTrack(t); });
        var mt = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].filter(function (m) { return window.MediaRecorder && MediaRecorder.isTypeSupported(m); })[0]; if (!mt) return rej(new Error('nomr'));
        var mr = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: 700000, audioBitsPerSecond: 48000 }), parts = [], raf;
        mr.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
        mr.onstop = function () { cancelAnimationFrame(raf); URL.revokeObjectURL(v.src); res({ blob: new Blob(parts, { type: mt.split(';')[0] }), ext: mt.indexOf('mp4') > -1 ? 'mp4' : 'webm' }); };
        function draw() { x.drawImage(v, 0, 0, c.width, c.height); raf = requestAnimationFrame(draw); }
        v.onended = function () { setTimeout(function () { mr.state !== 'inactive' && mr.stop(); }, 150); };
        mr.start(500); v.play().then(draw).catch(rej);
      }; v.onerror = function () { rej(new Error('bad')); };
    });
  }
  function prepare(id, kind, f) {
    S[id] = S[id] || {}; var busy = document.getElementById(id + 'Att'); if (busy) { busy.style.display = ''; busy.innerHTML = '<div class="cx-chip"><span class="ic">⏳</span><span class="tx">جارٍ تجهيز الملف…</span></div>'; }
    var done = function (blob, ext, secs, name) {
      if (blob.size > LIM[kind]) { toast('⚠️ الملف كبير بعد التجهيز (الحد ' + (LIM[kind] / 1e6) + ' م.ب)'); return chip(id); }
      S[id].att = { kind: kind, blob: blob, ext: ext, secs: secs || 0, name: name, preview: kind === 'image' ? URL.createObjectURL(blob) : null }; chip(id);
    };
    if (kind === 'image') return compressImage(f).then(function (b) { if (!b) throw new Error('bad'); done(b, 'jpg', 0, 'صورة'); }).catch(function () { toast('⚠️ تعذّر قراءة الصورة'); chip(id); });
    videoMeta(f).then(function (m) {
      if (!(m.d > 0) || m.d > MAXV + 0.5) { toast('⚠️ الفيديو أطول من ' + MAXV + ' ثانية'); return chip(id); }
      var ext = /webm/i.test(f.type) ? 'webm' : 'mp4';
      if (f.size <= LIM.video && /^video\/(mp4|webm)$/.test(f.type) && f.size <= 6000000) return done(f, ext, m.d, 'فيديو');
      return reencode(f, m).then(function (o) { done(o.blob, o.ext, m.d, 'فيديو'); });
    }).catch(function () { toast('⚠️ تعذّر تجهيز الفيديو — جرّب فيديو أقصر'); chip(id); });
  }

  /* ---------- التسجيل الصوتي ---------- */
  function fmt(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function mic(id) {
    if (rec) return; if (!navigator.mediaDevices || !window.MediaRecorder) return toast('⚠️ المتصفح لا يدعم التسجيل الصوتي');
    try { if (!localStorage.getItem('mx_mic_beta')) { localStorage.setItem('mx_mic_beta', '1'); toast('🧪 الرسائل الصوتية ميزة تجريبية — قد لا تعمل على بعض الأجهزة، ويمكنك حذف أي رسالة بعد إرسالها'); } } catch (e) { }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0] || '';
      var mr = new MediaRecorder(stream, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }), parts = [], t0 = Date.now(), comp = document.getElementById(id) && document.getElementById(id).closest('.cx-comp');
      rec = { id: id, mr: mr, stream: stream, parts: parts, t0: t0, mt: mr.mimeType || mt || 'audio/webm', cancelled: false };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
      if (comp) comp.classList.add('rec'); var bar = document.createElement('div'); bar.className = 'cx-rec'; bar.innerHTML = '<button type="button" class="x" aria-label="إلغاء" onclick="cxMedia.recCancel()">🗑</button><span class="dot"></span><span class="t" id="cxRecT">0:00</span><span class="h">يتم التسجيل… <b class="cx-beta">تجريبي</b></span><button type="button" class="cx-send" aria-label="إرسال" onclick="cxMedia.recSend()">➤</button>'; if (comp) comp.appendChild(bar);
      rec.tick = setInterval(function () { var s = (Date.now() - t0) / 1000, e = document.getElementById('cxRecT'); if (e) e.textContent = fmt(s); if (s >= MAXA) recSend(); }, 250);
      mr.start(1000);
    }).catch(function () { toast('⚠️ لم يُسمح باستخدام المايك — فعّل الإذن من إعدادات المتصفح'); });
  }
  function recStop() { return new Promise(function (res) { if (!rec) return res(null); var r = rec; clearInterval(r.tick); r.mr.onstop = function () { r.stream.getTracks().forEach(function (t) { t.stop(); }); res(r); }; try { r.mr.stop(); } catch (e) { res(r); } }).then(function (r) { rec = null; var b = document.querySelector('.cx-comp .cx-rec'); if (b) { b.closest('.cx-comp').classList.remove('rec'); b.remove(); } return r; }); }
  function recCancel() { recStop(); }
  function recSend() {
    recStop().then(function (r) {
      if (!r) return; var secs = (Date.now() - r.t0) / 1000; if (secs < 0.6) return toast('⚠️ التسجيل قصير جداً');
      var blob = new Blob(r.parts, { type: r.mt.split(';')[0] }), ext = /mp4/.test(r.mt) ? 'm4a' : /ogg/.test(r.mt) ? 'ogg' : 'webm';
      if (blob.size > LIM.audio) return toast('⚠️ التسجيل كبير — اجعله أقصر');
      S[r.id] = S[r.id] || {}; S[r.id].att = { kind: 'audio', blob: blob, ext: ext, secs: secs, name: 'رسالة صوتية' }; sendAtt(document.getElementById(r.id), '');
    });
  }

  /* ---------- الإرسال ---------- */
  function upload(c, a) {
    return fetch(c.base + '/functions/v1/mx-chat-media?a=up', { method: 'POST', headers: hdr(c, { 'Content-Type': 'application/octet-stream', 'x-kind': a.kind, 'x-ext': a.ext, 'x-class': encodeURIComponent(c.cls || ''), 'x-conv': c.conv }), body: a.blob })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.path) { var e = new Error(j.error || 'upload'); e.code = j.error; throw e; } return j; }); });
  }
  function sendAtt(inp, caption) {
    var id = inp && inp.id, a = S[id] && S[id].att; if (!a || S[id].busy) return; S[id].busy = true;
    var comp = inp.closest('.cx-comp'); if (comp) comp.classList.add('up'); toast('⏳ جارٍ رفع المرفق…');
    ctx().then(function (c) { return upload(c, a); }).then(function (j) {
      var m = { k: a.kind, p: j.path, s: j.size }; if (a.secs) m.d = Math.round(a.secs); if (caption) m.t = caption.slice(0, 500);
      window.cxRawSend(MARK + JSON.stringify(m)); clear(id); inp.value = ''; setDraft(id, ''); inp.style.height = 'auto'; var lp = document.getElementById(id + 'Lp'); if (lp) lp.innerHTML = ''; tg(id);
    }).catch(function (e) { toast(e && e.code === 'too_big' ? '⚠️ الملف كبير' : e && e.code === 'auth' ? '⚠️ انتهت الجلسة — أعد تسجيل الدخول' : '⚠️ تعذّر رفع المرفق — تحقق من الاتصال وأعد المحاولة (' + String((e && (e.code || e.message)) || 'خطأ').slice(0, 40) + ')'); })
      .then(function () { S[id].busy = false; if (comp) comp.classList.remove('up'); });
  }
  function send(inp) { if (!inp || !has(inp.id)) return false; sendAtt(inp, inp.value.trim()); return true; }

  /* ---------- تنظيف دوري (المعلم): حذف ما تجاوز 60 يوماً ---------- */
  function purge() {
    if (window.__MX_MODE) return; try { var k = 'mx_media_purge', last = +localStorage.getItem(k) || 0; if (Date.now() - last < 864e5) return; localStorage.setItem(k, String(Date.now())); } catch (e) { }
    ctx().then(function (c) { return fetch(c.base + '/functions/v1/mx-chat-media?a=purge', { method: 'POST', headers: hdr(c) }); }).catch(function () { });
  }
  setTimeout(purge, 20000);

  var css = document.createElement('style');
  css.textContent = '.cx-del{font-size:12px;opacity:.45;text-decoration:none;margin-inline-end:4px}.cx-del:hover,.cx-del:active{opacity:1}.cx-delc{border:1px solid #fecaca;background:#fff1f2;color:#b91c1c;font:inherit;font-weight:800;font-size:12px;border-radius:10px;padding:6px 10px;cursor:pointer;white-space:nowrap}' + '.cx-mic{position:relative}.cx-mic::after{content:"تجريبي";position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:#f59e0b;color:#fff;font-size:11px;font-weight:800;line-height:1;padding:3px 7px;border-radius:9px;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.25)}.cx-beta{background:#f59e0b;color:#fff;font-size:12px;padding:2px 8px;border-radius:8px;margin-inline-start:4px}' + '.cx-comp{position:relative}.cx-comp textarea{min-width:0;width:100%}.cx-comp>div{min-width:0}.cx-plus,.cx-mic{width:44px;height:44px;border-radius:50%;flex-shrink:0;cursor:pointer;line-height:1}.cx-plus{border:1.5px solid #e2e8f0;background:#fff;color:#0f766e;font-size:26px}.cx-mic{border:none;background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;font-size:19px}.cx-plus:active,.cx-mic:active{transform:scale(.94)}' +
    '.cx-att{display:none}.cx-chip{display:flex;align-items:center;gap:8px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:12px;padding:6px 8px;font-size:12.5px}.cx-chip img{width:44px;height:44px;object-fit:cover;border-radius:8px}.cx-chip .ic{width:44px;height:44px;display:grid;place-items:center;font-size:22px}.cx-chip .tx{flex:1;min-width:0;font-weight:700}.cx-chip small{display:block;color:#64748b;font-weight:500}.cx-chip button{border:none;background:none;font-size:16px;color:#64748b;padding:4px 8px}' +
    '.cx-menu{position:absolute;bottom:62px;inset-inline-start:10px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 12px 28px rgba(15,23,42,.18);padding:6px;display:flex;flex-direction:column;gap:2px;z-index:30}.cx-menu button{border:none;background:none;text-align:start;font:inherit;font-weight:700;font-size:14px;padding:10px 14px;border-radius:10px;white-space:nowrap}.cx-menu button:active{background:#f1f5f9}' +
    '.cx-comp.rec>div:not(.cx-rec):not(.cx-lp){display:none!important}.cx-comp.rec .cx-lp{display:none}.cx-rec{display:flex;align-items:center;gap:10px;padding:2px 4px}.cx-rec .x{border:none;background:none;font-size:20px}.cx-rec .dot{width:10px;height:10px;border-radius:50%;background:#dc2626;animation:cxrec 1s infinite}.cx-rec .t{font:800 15px monospace;color:#1e293b}.cx-rec .h{flex:1;color:#64748b;font-size:12.5px}@keyframes cxrec{50%{opacity:.25}}' +
    '.cx-comp.up{opacity:.7;pointer-events:none}.cx-md img{display:block;max-width:240px;max-height:240px;border-radius:12px;cursor:zoom-in}.cx-md video{display:block;max-width:240px;max-height:300px;border-radius:12px}.cx-md audio{display:block;width:230px;max-width:100%;height:38px}.cx-mdp{font-size:12.5px;color:#64748b}@media(prefers-reduced-motion:reduce){.cx-rec .dot{animation:none}}';
  document.head.appendChild(css);
  window.cxMedia = { body: body, label: label, parse: parse, draft: draft, setDraft: setDraft, after: after, tg: tg, has: has, plus: plus, clear: clear, mic: mic, recCancel: recCancel, recSend: recSend, send: send, rm: rm, hydrate: hydrate, esc: esc };
})();
