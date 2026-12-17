const { chromium } = require('playwright'); const path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('mashati_auth', 't'); } catch (e) {} });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    state.classes = { k1: [{ id: 'mv6ioq2osz31', name: 'بوت' }, { id: 'x1', name: 'فراس' }, { id: 'x2', name: 'فارس' }], k2: [{ id: 'mv6ioq2oih7s' }, { id: 'mv6ioq3gd8rt' }, { id: 'y1' }] };
    const n = mxPurgeRoster(), n2 = mxPurgeRoster();
    return { n, n2, k1: state.classes.k1.map(s => s.id), k2: state.classes.k2.map(s => s.id) };
  });
  assert.strictEqual(r.n, 3); assert.strictEqual(r.n2, 0);
  assert.deepStrictEqual(r.k1, ['x1', 'x2']); assert.deepStrictEqual(r.k2, ['y1']);
  const r2 = await p.evaluate(() => { state.classes = { k3: [{ id: 'mv6ioq3tfxj0' }, { id: 'mv6ioq2q177h' }, { id: 'mv6ioq2xe8si' }, { id: 'mv6ioq32luft' }, { id: 'mv6ioq34onaj' }, { id: 'mxodjfukdjh1' }, { id: 'mvqastl74vss' }] }; const n = mxPurgeRoster(); return { n, k3: state.classes.k3.map(s => s.id) }; });
  assert.strictEqual(r2.n, 5); assert.deepStrictEqual(r2.k3, ['mxodjfukdjh1', 'mvqastl74vss']);
  assert.deepStrictEqual(errs, []); await b.close(); console.log('✅ purge-roster');
})().catch(e => { console.error(e); process.exit(1); });
