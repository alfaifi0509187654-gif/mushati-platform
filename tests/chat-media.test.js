/* رسائل المرفقات: مسودة لا تُمسح، + والمايك، صيغة الرسالة، عرض الوسائط، التنظيف. */
const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto(URL); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const out = {}; const sent = [], calls = [];
    window.__cxCtx = () => Promise.resolve({ base: 'https://x.test', key: 'k', jwt: 'j', cls: 'g12_s1_أ', conv: 'dm:s1' });
    window.cxRawSend = v => sent.push(v);
    window.fetch = (u, o) => { calls.push({ u: String(u), m: (o && o.method) || 'GET', h: (o && o.headers) || {} });
      if (/a=up/.test(u)) return Promise.resolve(new Response(JSON.stringify({ path: 'a0a0a0a0-0000-0000-0000-000000000001/d8a7/dm-s1/a0a0a0a0-0000-0000-0000-000000000002.webm', size: 10 }), { status: 200 }));
      if (/a=sign/.test(u)) return Promise.resolve(new Response(JSON.stringify({ url: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA=' }), { status: 200 }));
      return Promise.resolve(new Response('{}', { status: 200 })); };
    const host = document.createElement('div'); document.body.appendChild(host);
    window.__cxConvKey = 'c1|dm:s1'; host.innerHTML = __cxComposer('cxIn', false);
    await new Promise(r => setTimeout(r, 50));
    const ta = document.getElementById('cxIn');
    out.hasBtns = !!host.querySelector('.cx-plus') && !!host.querySelector('.cx-mic') && !!host.querySelector('.cx-send');
    out.emptyToggle = host.querySelector('.cx-send').style.display + '|' + host.querySelector('.cx-mic').style.display;
    // الكتابة ثم إعادة رسم كاملة: تبقى المسودة
    ta.focus(); ta.value = 'مرحبا طالب'; ta.dispatchEvent(new Event('input', { bubbles: true }));
    out.typingToggle = host.querySelector('.cx-send').style.display + '|' + host.querySelector('.cx-mic').style.display;
    host.innerHTML = __cxComposer('cxIn', false); await new Promise(r => setTimeout(r, 50));
    out.draftKept = document.getElementById('cxIn').value; out.focusKept = document.activeElement && document.activeElement.id;
    // محادثة أخرى: لا تتسرّب المسودة
    window.__cxConvKey = 'c1|dm:s2'; host.innerHTML = __cxComposer('cxIn', false); await new Promise(r => setTimeout(r, 50)); out.otherConv = document.getElementById('cxIn').value;
    window.__cxConvKey = 'c1|dm:s1';
    // قائمة +
    host.innerHTML = __cxComposer('cxIn', false); await new Promise(r => setTimeout(r, 50));
    host.querySelector('.cx-plus').click(); out.menu = Array.from(document.querySelectorAll('#cxPlusMenu button')).map(x => x.textContent.trim());
    document.body.click();
    // صيغة الرسالة والعرض
    const path1 = 'a0a0a0a0-0000-0000-0000-000000000001/d8a7/dm-s1/a0a0a0a0-0000-0000-0000-000000000002.webm';
    const body = '​MX:' + JSON.stringify({ k: 'audio', p: path1, s: 10, d: 5 });
    out.label = cxMedia.label(body); out.plainLabel = cxMedia.label('نص عادي');
    out.badPath = cxMedia.parse('​MX:' + JSON.stringify({ k: 'audio', p: '../../etc/passwd' }));
    const bub = document.createElement('div'); bub.innerHTML = __cxBubbles([{ seq: 1, sender: 'student', mine: null, body, created_at: new Date().toISOString() }], 0, false); document.body.appendChild(bub);
    await new Promise(r => setTimeout(r, 300));
    out.html = bub.innerHTML.slice(0,300); out.audioEl = !!bub.querySelector('.cx-md audio'); out.signCall = calls.some(c => /a=sign&path=/.test(c.u) && c.h.Authorization === 'Bearer j');
    // إرسال مرفق: ملف صوتي مُجهّز
    ta.value = ''; const blob = new Blob([new Uint8Array(100)], { type: 'audio/webm' });
    host.innerHTML = __cxComposer('cxIn', false); await new Promise(r => setTimeout(r, 50));
    const t2 = document.getElementById('cxIn'); t2.value = 'تعليق';
    // وضع المرفق عبر الواجهة الداخلية: مسار prepare للصورة
    const cv = document.createElement('canvas'); cv.width = 40; cv.height = 40; cv.getContext('2d').fillRect(0, 0, 40, 40);
    const png = await new Promise(r => cv.toBlob(r, 'image/png')); const file = new File([png], 'a.png', { type: 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file);
    const origCreate = document.createElement.bind(document); document.createElement = function (tag) { const e = origCreate(tag); if (tag === 'input') { e.click = () => { Object.defineProperty(e, 'files', { value: dt.files }); e.onchange && e.onchange(); }; } return e; };
    host.querySelector('.cx-plus').click(); document.querySelector('#cxPlusMenu button[data-k="image"]').click();
    await new Promise(r => setTimeout(r, 600)); document.createElement = origCreate;
    out.chip = !!host.querySelector('.cx-chip'); out.sendShown = host.querySelector('.cx-send').style.display;
    cxMedia.send(t2); await new Promise(r => setTimeout(r, 500));
    out.sentCount = sent.length; const m = sent[0] && cxMedia.parse(sent[0]); out.sentKind = m && m.k; out.sentCap = m && m.t;
    out.upHeaders = (calls.find(c => /a=up/.test(c.u)) || { h: {} }).h['x-kind'] + '|' + (calls.find(c => /a=up/.test(c.u)) || { h: {} }).h['x-conv'];
    out.chipGone = !host.querySelector('.cx-chip');
    out.asciiHeaders = calls.every(c => Object.values(c.h).every(v => /^[\x20-\x7e]*$/.test(String(v))));
    out.xclass = (calls.find(c => /a=up/.test(c.u)) || { h: {} }).h['x-class'];
    // مركّب يُدرج متأخراً: يجب أن يُضبط الإرسال/المايك
    const late = document.createElement('div'); document.body.appendChild(late); const html = __cxComposer('cxIn', false); document.getElementById('cxIn') && document.getElementById('cxIn').closest('.cx-comp').remove(); setTimeout(() => { late.innerHTML = html; }, 90); await new Promise(r => setTimeout(r, 500));
    out.lateToggle = late.querySelector('.cx-send').style.display + '|' + late.querySelector('.cx-mic').style.display;
    return out;
  });
  const tg = await p.evaluate(() => { const b = document.querySelector('.mx-fw-toggle'); if (!b) return null; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), left: Math.round(r.left), bottomGap: innerHeight - Math.round(r.bottom), label: b.getAttribute('aria-label') }; });
  assert.ok(tg && tg.w <= 44 && tg.left < 20 && tg.bottomGap > 150 && /الأدوات/.test(tg.label), 'زر الأدوات صغير وبعيد عن خانة الكتابة: ' + JSON.stringify(tg));
  assert.ok(r.hasBtns, 'الأزرار موجودة'); assert.strictEqual(r.emptyToggle, 'none|', 'فارغ: يظهر المايك فقط');
  assert.strictEqual(r.typingToggle, '|none', 'عند الكتابة: يظهر الإرسال فقط');
  assert.strictEqual(r.draftKept, 'مرحبا طالب', 'المسودة تبقى بعد إعادة الرسم'); assert.strictEqual(r.focusKept, 'cxIn', 'التركيز يبقى');
  assert.strictEqual(r.otherConv, '', 'لا تتسرب المسودة لمحادثة أخرى');
  assert.deepStrictEqual(r.menu, ['📷 صورة', '🎬 فيديو قصير']);
  assert.ok(/رسالة صوتية/.test(r.label)); assert.strictEqual(r.plainLabel, 'نص عادي'); assert.strictEqual(r.badPath, null, 'مسار غير صالح يُرفض');
  assert.ok(r.audioEl && r.signCall, 'يُعرض الصوت بعد توقيع الرابط '+JSON.stringify([r.audioEl,r.signCall,r.html]));
  assert.ok(r.chip && r.sendShown === '', 'المرفق يظهر ويُفعَّل الإرسال'); assert.strictEqual(r.sentCount, 1);
  assert.strictEqual(r.sentKind, 'image'); assert.strictEqual(r.sentCap, 'تعليق'); assert.strictEqual(r.upHeaders, 'image|dm:s1'); assert.ok(r.chipGone); assert.ok(r.asciiHeaders, 'ترويسات الطلب ASCII فقط'); assert.strictEqual(decodeURIComponent(r.xclass), 'g12_s1_أ'); assert.strictEqual(r.lateToggle, 'none|', 'التبديل يعمل عند الإدراج المتأخر');
  const m2 = await p.evaluate(async () => {
    const out = {}, sent = []; window.cxRawSend = v => sent.push(v);
    window.__cxCtx = () => Promise.resolve({ base: 'https://x.test', key: 'k', jwt: 'j', cls: 'c', conv: 'dm:s1' });
    window.fetch = () => Promise.resolve(new Response(JSON.stringify({ path: 'a0a0a0a0-0000-0000-0000-000000000001/d8a7/dm-s1/a0a0a0a0-0000-0000-0000-000000000003.webm', size: 5 }), { status: 200 }));
    class MR { constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; } static isTypeSupported() { return true; } start() { this.state = 'recording'; setTimeout(() => this.ondataavailable && this.ondataavailable({ data: new Blob([new Uint8Array(500)]) }), 50); } stop() { this.state = 'inactive'; setTimeout(() => this.onstop && this.onstop(), 10); } }
    window.MediaRecorder = MR; Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop() {} }] }) }, configurable: true });
    const host = document.createElement('div'); document.body.appendChild(host); window.__cxConvKey = 'z'; host.innerHTML = __cxComposer('cxsIn', false); await new Promise(r => setTimeout(r, 50));
    host.querySelector('.cx-mic').click(); await new Promise(r => setTimeout(r, 200));
    out.recBar = !!host.querySelector('.cx-rec'); out.hidden = getComputedStyle(host.querySelector('textarea').parentElement).display;
    await new Promise(r => setTimeout(r, 700)); host.querySelector('.cx-rec .cx-send').click(); await new Promise(r => setTimeout(r, 600));
    out.sent = sent.length && cxMedia.parse(sent[0]).k; out.barGone = !host.querySelector('.cx-rec');
    host.innerHTML = __cxComposer('cxsIn', false); await new Promise(r => setTimeout(r, 50)); host.querySelector('.cx-mic').click(); await new Promise(r => setTimeout(r, 200)); host.querySelector('.cx-rec .x').click(); await new Promise(r => setTimeout(r, 200));
    out.cancelled = !host.querySelector('.cx-rec') && sent.length === 1; return out;
  });
  assert.ok(m2.recBar && m2.hidden === 'none', 'شريط التسجيل يحل محل الكتابة'); assert.strictEqual(m2.sent, 'audio'); assert.ok(m2.barGone); assert.ok(m2.cancelled, 'الإلغاء لا يرسل');
  const d = await p.evaluate(async () => {
    const calls = []; window.__cxCtx = () => Promise.resolve({ base: 'https://x.test', key: 'k', jwt: 'j', cls: 'c', conv: 'dm:s1' });
    window.fetch = (u, o) => { calls.push({ u: String(u), b: o && o.body }); return Promise.resolve(new Response(JSON.stringify({ removed: 1 }), { status: 200 })); };
    const path = 'a0a0a0a0-0000-0000-0000-000000000001/d8a7/dm-s1/a0a0a0a0-0000-0000-0000-000000000009.jpg';
    const body = '\u200bMX:' + JSON.stringify({ k: 'image', p: path });
    const h = document.createElement('div'); h.innerHTML = __cxBubbles([{ seq: 5, sender: 'student', mine: null, body: 'x', created_at: new Date().toISOString() }, { seq: 6, sender: 'teacher', mine: 'me', body, created_at: new Date().toISOString() }], 0, false);
    const out = { trash: h.querySelectorAll('.cx-del').length, mic: getComputedStyle(document.documentElement).length >= 0 };
    out.rm = await cxMedia.rm([body, 'نص']); out.rmCall = calls.length === 1 && /a=rm/.test(calls[0].u) && JSON.parse(calls[0].b).paths[0] === path;
    out.noPaths = await cxMedia.rm(['نص']); out.mark = /تجريبي/.test(document.querySelector('style[data-cxm],style') ? Array.from(document.querySelectorAll('style')).map(x => x.textContent).join('') : '');
    return out;
  });
  assert.strictEqual(d.trash, 2, 'زر الحذف لكل رسالة للمعلم'); assert.strictEqual(d.rm, 1); assert.ok(d.rmCall, 'طلب حذف الملف'); assert.strictEqual(d.noPaths, 0); assert.ok(d.mark, 'وسم تجريبي');
  assert.deepStrictEqual(errs, [], errs.join('\n'));
  await b.close(); console.log('chat-media: ok');
})().catch(e => { console.error(e); process.exit(1); });
