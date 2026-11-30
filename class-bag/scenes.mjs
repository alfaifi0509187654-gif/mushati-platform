import * as THREE from '../vendor/three/three.module.js';

// Scene-only rendering: the caller owns drawing, roster, selection and persistence.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const modulo = (v, n) => ((v % n) + n) % n;
const abortError = () => new DOMException('تم إيقاف المشهد أو تغيير قائمة الطلاب.', 'AbortError');
const notify = (fn, ...args) => {
  try { fn?.(...args); } catch (error) { console.warn('Class bag scene callback:', error); }
};

function label(root, position) {
  const el = document.createElement('div');
  el.dir = 'rtl';
  Object.assign(el.style, {
    position: 'absolute', [position]: '12px', left: '12px', right: '12px',
    display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap',
    pointerEvents: 'none', fontFamily: 'inherit', fontWeight: '600', color: '#123c43', zIndex: '1'
  });
  root.append(el);
  return el;
}

function badge(parent, text = '') {
  const el = document.createElement('span');
  Object.assign(el.style, {
    background: 'rgba(255,255,255,.94)', border: '1px solid #d4e5e3',
    padding: '5px 14px', borderRadius: '18px', boxShadow: '0 4px 18px #183d4312',
    maxWidth: '100%', overflowWrap: 'anywhere', fontSize: '14px', lineHeight: '1.5'
  });
  el.textContent = text;
  parent.append(el);
  return el;
}

function runtime(container, kind, bounds, cameraTilt = 0) {
  if (!container?.appendChild) throw new TypeError('يلزم عنصر حاوية للمشهد.');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (cause) {
    const error = new Error('تعذر تشغيل WebGL2: استخدم العرض الثنائي الأبعاد على هذا الجهاز.', { cause });
    error.code = 'WEBGL_UNAVAILABLE';
    throw error;
  }
  const root = document.createElement('div');
  root.dataset.classBagScene = kind;
  Object.assign(root.style, {
    position: 'relative', width: '100%', height: '100%', minHeight: '320px',
    overflow: 'hidden', borderRadius: '18px', isolation: 'isolate'
  });
  const element = renderer.domElement;
  element.setAttribute('aria-label', kind === 'board' ? 'لوح كتابة ثلاثي الأبعاد' : 'عجلة الطلاب ثلاثية الأبعاد');
  element.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  root.append(element);
  container.append(root);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#edf5f3');
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 180);
  scene.add(new THREE.HemisphereLight('#f5ffff', '#75908e', 2.3));
  const key = new THREE.DirectionalLight('#fff3dc', 3.2);
  key.position.set(-4, 7, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
  key.shadow.normalBias = 0.035;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#b1e2ee', 1.6);
  fill.position.set(6, 2, -3);
  scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.55;
  floor.receiveShadow = true;
  scene.add(floor);
  const listeners = [];
  let disposed = false, contextLost = false, raf = 0, frames = 0, animate = null;
  const listen = (target, name, fn, options) => {
    target.addEventListener(name, fn, options);
    listeners.push(() => target.removeEventListener(name, fn, options));
  };
  const draw = (time) => {
    raf = 0;
    if (disposed || contextLost || document.hidden) return;
    const again = animate?.(time);
    if (disposed) return;
    renderer.render(scene, camera);
    frames++;
    if (again) invalidate();
  };
  const invalidate = () => {
    if (!disposed && !contextLost && !document.hidden && !raf) raf = requestAnimationFrame(draw);
  };
  const resize = () => {
    if (disposed) return;
    const rect = root.getBoundingClientRect();
    const width = Math.max(1, rect.width || container.clientWidth || 640);
    const height = Math.max(1, rect.height || container.clientHeight || 420);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(bounds[1] / (2 * tangent), bounds[0] / (2 * tangent * camera.aspect)) * 1.09;
    camera.position.set(distance * cameraTilt, distance * cameraTilt * 0.25, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  };
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  listen(window, 'resize', resize);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else invalidate();
  });
  const warning = badge(label(root, 'bottom'));
  warning.hidden = true;
  listen(element, 'webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    cancelAnimationFrame(raf); raf = 0;
    root.dataset.sceneState = 'fallback';
    warning.hidden = false;
    warning.textContent = 'توقف العرض ثلاثي الأبعاد. أغلق الأداة وأعد فتحها أو استخدم العرض الثنائي الأبعاد.';
  });
  listen(element, 'webglcontextrestored', () => {
    contextLost = false; warning.hidden = true; delete root.dataset.sceneState; invalidate();
  });
  resize();
  return {
    root, element, scene, camera, renderer, listen, invalidate, resize,
    get disposed() { return disposed; },
    set animation(fn) { animate = fn; },
    diagnostics() {
      let meshes = 0;
      scene.traverse(object => { if (object.isMesh) meshes++; });
      return { type: '3d', engine: 'Three.js', revision: THREE.REVISION, meshes, meshCount: meshes,
        frameCount: frames, disposed, contextLost, geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures, drawCalls: renderer.info.render.calls };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf); raf = 0; animate = null;
      observer?.disconnect(); listeners.forEach(off => off());
      const geometries = new Set(), materials = new Set(), textures = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!material) continue;
          materials.add(material);
          for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        }
      });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
      renderer.dispose(); renderer.forceContextLoss(); root.remove();
    }
  };
}

function box(parent, size, position, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const metal = (color, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: 0.72, roughness });
const canvasTexture = canvas => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

/** onStroke streams short connected segments; it never mutates the supplied canvas. */
export async function createBoardScene(container, { canvas, onStroke, onViewChange } = {}) {
  if (!canvas?.getContext || !canvas.width || !canvas.height) throw new TypeError('يلزم لوح رسم Canvas صالح.');
  const r = runtime(container, 'board', [10.2, 8.2]);
  const board = new THREE.Group();
  r.scene.add(board);
  const dark = metal('#184a53', 0.38), gold = metal('#d4b671'), chrome = metal('#c9d7d7');
  box(board, [8.48, 4.98, 0.26], [0, 0.55, 0], dark);
  box(board, [8.48, 0.14, 0.34], [0, 3.02, 0.04], gold);
  box(board, [8.48, 0.14, 0.34], [0, -1.92, 0.04], chrome);
  for (const x of [-4.17, 4.17]) box(board, [0.14, 4.84, 0.34], [x, 0.55, 0.04], chrome);
  for (const x of [-2.8, 2.8]) {
    box(board, [0.16, 1.52, 0.18], [x, -2.67, -0.07], chrome);
    box(board, [1.1, 0.15, 1.4], [x, -3.43, 0], dark);
  }
  box(board, [6.9, 0.13, 0.46], [0, -1.94, 0.34], dark);
  box(board, [0.8, 0.09, 0.13], [2.3, -1.82, 0.4], gold);
  const texture = canvasTexture(canvas);
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), new THREE.MeshBasicMaterial({ map: texture }));
  surface.position.set(0, 0.55, 0.151);
  board.add(surface);
  const header = label(r.root, 'top');
  const teacherLabel = badge(header), studentLabel = badge(header);
  teacherLabel.hidden = studentLabel.hidden = true;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let mode = 'pen', color = '#123c43', width = 4, pointer = null, previous = null, drag = null;
  const view = () => notify(onViewChange, { mode, isFrontal: mode !== 'rotate',
    rotation: { x: board.rotation.x, y: board.rotation.y, z: board.rotation.z } });
  const hit = event => {
    const rect = r.element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    board.updateMatrixWorld(true);
    raycaster.setFromCamera(ndc, r.camera);
    const intersection = raycaster.intersectObject(surface, false)[0];
    return intersection?.uv ? [clamp(intersection.uv.x, 0, 1), clamp(1 - intersection.uv.y, 0, 1)] : null;
  };
  const emit = points => {
    if (!points.length || r.disposed) return;
    notify(onStroke, { kind: 'stroke', points, color, width, mode });
    texture.needsUpdate = true; r.invalidate();
  };
  const finish = () => {
    const id = pointer;
    pointer = previous = drag = null;
    if (id !== null && r.element.hasPointerCapture?.(id)) r.element.releasePointerCapture(id);
  };
  r.listen(r.element, 'pointerdown', event => {
    if (pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const point = mode === 'rotate' ? null : hit(event);
    if (mode !== 'rotate' && !point) return;
    event.preventDefault(); pointer = event.pointerId;
    try { r.element.setPointerCapture(pointer); } catch { /* Synthetic events have no active pointer. */ }
    if (mode === 'rotate') drag = [event.clientX, event.clientY];
    else { previous = point; emit([point]); }
  });
  r.listen(r.element, 'pointermove', event => {
    if (pointer !== event.pointerId) return;
    event.preventDefault();
    if (mode === 'rotate') {
      board.rotation.y = clamp(board.rotation.y + (event.clientX - drag[0]) * 0.006, -0.7, 0.7);
      board.rotation.x = clamp(board.rotation.x + (event.clientY - drag[1]) * 0.004, -0.3, 0.3);
      drag = [event.clientX, event.clientY]; view(); r.invalidate(); return;
    }
    let points = previous ? [previous] : [];
    let added = 0;
    const events = event.getCoalescedEvents?.() || [];
    for (const sample of events.length ? events : [event]) {
      const point = hit(sample);
      if (!point) { if (added) emit(points); points = []; previous = null; added = 0; continue; }
      if (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 0.0002) continue;
      points.push(point); previous = point; added++;
      if (points.length === 1500) { emit(points); points = [point]; added = 0; }
    }
    if (added) emit(points);
  });
  r.listen(r.element, 'pointerup', event => {
    if (event.pointerId === pointer) { event.preventDefault(); finish(); }
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    r.listen(r.element, name, event => { if (event.pointerId === pointer) finish(); });
  }
  const resetView = () => {
    if (r.disposed) return;
    finish(); board.rotation.set(0, 0, 0); view(); r.invalidate();
  };
  r.element.style.cursor = 'crosshair';
  return {
    type: '3d',
    setMode(next) {
      if (r.disposed) return;
      if (!['pen', 'eraser', 'rotate'].includes(next)) throw new TypeError('وضع اللوح غير صالح.');
      finish(); mode = next;
      if (mode !== 'rotate') board.rotation.set(0, 0, 0);
      r.element.style.cursor = mode === 'rotate' ? 'grab' : 'crosshair'; view(); r.invalidate();
    },
    setPen(nextColor, nextWidth = width) {
      if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(nextColor)) color = nextColor;
      if (Number.isFinite(Number(nextWidth))) width = clamp(Number(nextWidth), 0.5, 100);
    },
    refresh() { if (!r.disposed) { texture.needsUpdate = true; r.invalidate(); } },
    resetView,
    setLabels(teacher, student) {
      teacherLabel.textContent = teacher ? `المعلم: ${teacher}` : '';
      studentLabel.textContent = student ? `الطالب: ${student}` : '';
      teacherLabel.hidden = !teacher; studentLabel.hidden = !student;
    },
    resize: r.resize,
    dispose() { finish(); r.dispose(); },
    getDiagnostics() { return { ...r.diagnostics(), mode, frontal: board.rotation.x === 0 && board.rotation.y === 0 }; }
  };
}

function normalizeStudents(students) {
  if (!Array.isArray(students)) throw new TypeError('قائمة الطلاب يجب أن تكون مصفوفة.');
  const seen = new Set();
  return students.map(student => {
    const rawId = student?.id ?? student?.studentId;
    if (rawId === undefined || rawId === null || String(rawId) === '') throw new TypeError('يلزم معرّف ثابت لكل طالب.');
    const id = String(rawId);
    if (seen.has(id)) throw new TypeError('معرّفات الطلاب يجب أن تكون فريدة.');
    seen.add(id);
    return { id, rawId, name: String(student.name ?? student.fullName ?? student.full_name ?? student.label ?? '') };
  });
}

export async function createWheelScene(container, { students = [], onPick, onSpinState, reducedMotion = false } = {}) {
  let roster = normalizeStudents(students);
  const r = runtime(container, 'wheel', [7.1, 7.9], 0.12);
  const wheel = new THREE.Group();
  wheel.position.y = 0.3; r.scene.add(wheel);
  const gold = metal('#cfac61'), teal = metal('#164c57', 0.36);
  box(r.scene, [0.44, 4.8, 0.48], [0, -0.8, -0.44], teal);
  box(r.scene, [3.8, 0.24, 1.9], [0, -3.4, -0.1], teal);
  box(r.scene, [3.2, 0.06, 1.65], [0, -3.25, -0.1], gold);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.42, 96), gold);
  drum.rotation.x = Math.PI / 2; drum.castShadow = true; wheel.add(drum);
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = faceCanvas.height = 2048;
  const ctx = faceCanvas.getContext('2d');
  const texture = canvasTexture(faceCanvas);
  const face = new THREE.Mesh(new THREE.CircleGeometry(2.63, 96), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.221; wheel.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.67, 0.055, 12, 96), gold);
  rim.position.z = 0.24; wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.18, 40), teal);
  hub.rotation.x = Math.PI / 2; hub.position.z = 0.36; wheel.add(hub);
  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), gold);
  jewel.position.z = 0.5; wheel.add(jewel);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 3),
    new THREE.MeshStandardMaterial({ color: '#dc394b', metalness: 0.2, roughness: 0.32 }));
  pointer.rotation.z = Math.PI;
  pointer.position.set(0, 3.03, 0.46); pointer.castShadow = true; r.scene.add(pointer);
  const status = badge(label(r.root, 'bottom'));
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const colors = ['#125c69', '#a56737', '#6c4d91', '#226c5d', '#974957', '#386197', '#74612b', '#3e737f'];
  let active = null, selectedId = null;
  const paint = () => {
    const center = 1024, radius = 1018, step = TAU / Math.max(1, roster.length);
    ctx.clearRect(0, 0, 2048, 2048);
    if (!roster.length) {
      ctx.fillStyle = '#d8e9e5'; ctx.beginPath(); ctx.arc(center, center, radius, 0, TAU); ctx.fill();
      ctx.fillStyle = '#255963'; ctx.font = '600 62px sans-serif'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.fillText('لا توجد أسماء في هذا الفصل', center, center - 150);
    }
    roster.forEach((student, index) => {
      const start = -Math.PI / 2 + index * step, angle = start + step / 2;
      ctx.beginPath(); ctx.moveTo(center, center); ctx.arc(center, center, radius, start, start + step); ctx.closePath();
      ctx.fillStyle = colors[index % colors.length]; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff1d9'; ctx.stroke();
      ctx.save(); ctx.translate(center + Math.cos(angle) * radius * 0.61, center + Math.sin(angle) * radius * 0.61);
      ctx.rotate(angle + (Math.cos(angle) < 0 ? Math.PI : 0));
      ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
      const size = clamp(1800 / Math.max(1, roster.length), 18, 62);
      ctx.font = `700 ${size}px sans-serif`;
      ctx.shadowColor = '#0005'; ctx.shadowBlur = 3;
      ctx.fillText(student.name, 0, 0, radius * 0.65); ctx.restore();
    });
    texture.needsUpdate = true;
    status.textContent = roster.length ? 'جاهزة للاختيار • المؤشر الأحمر يحدد الفائز' : 'أضف طلاب الفصل لبدء الاختيار';
    r.invalidate();
  };
  const cancelSpin = () => {
    if (!active) return;
    const pending = active; active = null;
    pending.reject(abortError()); notify(onSpinState, false);
  };
  const complete = () => {
    const pending = active;
    if (!pending || r.disposed) return;
    wheel.rotation.z = modulo(pending.to, TAU);
    active = null; selectedId = pending.id;
    status.textContent = `الطالب المختار: ${pending.name}`;
    pending.resolve(pending.rawId);
    notify(onSpinState, false); notify(onPick, pending.rawId); r.invalidate();
  };
  r.animation = time => {
    if (!active) return false;
    const progress = active.duration ? clamp((time - active.start) / active.duration, 0, 1) : 1;
    wheel.rotation.z = active.from + (active.to - active.from) * (1 - (1 - progress) ** 4);
    if (progress >= 1) complete();
    return !!active;
  };
  paint();
  return {
    type: '3d',
    spinTo(studentId, { duration = 3800 } = {}) {
      if (r.disposed) return Promise.reject(abortError());
      if (active) return Promise.reject(new DOMException('العجلة تدور بالفعل.', 'InvalidStateError'));
      const index = roster.findIndex(student => student.id === String(studentId));
      if (index < 0) return Promise.reject(new RangeError('الطالب المختار غير موجود في القائمة الحالية.'));
      const student = roster[index], from = modulo(wheel.rotation.z, TAU);
      // Canvas sectors start at twelve o'clock clockwise. Positive Z rotation
      // brings sector i's centre under the fixed top pointer: (i + 1/2) * step.
      const desired = (index + 0.5) * TAU / roster.length;
      const to = from + 5 * TAU + modulo(desired - from, TAU);
      return new Promise((resolve, reject) => {
        active = { ...student, from, to, start: performance.now(),
          duration: reducedMotion ? 0 : clamp(Number(duration) || 0, 0, 15000), resolve, reject };
        selectedId = null; status.textContent = 'العجلة تدور…'; notify(onSpinState, true);
        if (active?.duration === 0) complete(); else r.invalidate();
      });
    },
    updateStudents(next) {
      if (r.disposed) return;
      const validated = normalizeStudents(next);
      cancelSpin(); roster = validated; selectedId = null; wheel.rotation.z = 0; paint();
    },
    resize: r.resize,
    dispose() { if (!r.disposed) { cancelSpin(); r.dispose(); } },
    getDiagnostics() {
      const pointerIndex = roster.length ? Math.floor(modulo(wheel.rotation.z, TAU) / (TAU / roster.length)) % roster.length : -1;
      return { ...r.diagnostics(), students: roster.length, spinning: !!active, selectedId,
        rotation: wheel.rotation.z, pointerIndex, pointerStudentId: roster[pointerIndex]?.id ?? null };
    }
  };
}
