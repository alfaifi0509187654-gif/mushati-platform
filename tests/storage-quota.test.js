const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const store = { mashati_before_merge: 'x', mashati_before_cloud_restore: 'y', keep: 'k' }; let full = true, calls = 0;
    const orig = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem');
    const fake = { getItem: k => (k in store ? store[k] : null), removeItem: k => { delete store[k]; if (!('mashati_before_merge' in store) && !('mashati_before_cloud_restore' in store)) full = false; }, setItem: (k, v) => { calls++; if (full) throw new Error('quota'); store[k] = v; } };
    const saved = window.localStorage; Object.defineProperty(window, 'localStorage', { value: fake, configurable: true });
    let ok; try { ok = mxSetWithCleanup('main', 'DATA'); } catch (e) { ok = 'threw'; }
    return { ok, main: store.main, keep: store.keep, left: Object.keys(store) };
  });
  assert.strictEqual(r.ok, true); assert.strictEqual(r.main, 'DATA'); assert.strictEqual(r.keep, 'k');
  assert.ok(!r.left.includes('mashati_before_merge'));
  assert.deepStrictEqual(errs, []); await b.close(); console.log('✅ storage-quota');
})().catch(e => { console.error(e); process.exit(1); });
