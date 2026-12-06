import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { BUILDERS } from './environments.js';
import { Character, Props } from './character.js';
import { clearChalk } from './textures.js';

// Tek bir sahne örneği: ortam + iki karakter + kamera + girdi.
export class World {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels-layer';
    container.appendChild(this.labels.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.05, 600);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, maxPolarAngle: Math.PI * 0.47, minPolarAngle: 0.25 });

    this.clock = new THREE.Timer();
    this.keys = new Set();
    this.moveTarget = null;
    this.listeners = {};
    this.running = false;
    this.raycaster = new THREE.Raycaster();

    addEventListener('resize', () => this.resize());
    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    this.bindPointer();
  }

  on(evt, fn) { (this.listeners[evt] ||= []).push(fn); }
  emit(evt, data) { (this.listeners[evt] || []).forEach((fn) => fn(data)); }

  load(envId, me, partner) {
    this.clear();
    const env = BUILDERS[envId]();
    this.env = env; this.envId = envId;
    this.scene.add(env.group);
    this.scene.background = new THREE.Color(env.background);
    this.scene.fog = env.fog;
    this.renderer.toneMappingExposure = env.exposure;
    this.camera.position.set(...env.camera.pos);
    this.controls.target.set(...env.camera.target);
    this.controls.minDistance = env.camera.minDist;
    this.controls.maxDistance = env.camera.maxDist;
    this.camTarget = new THREE.Vector3(...env.camera.target);

    this.me = this.spawn(me.look, me.nick, me.seat, true);
    this.them = this.spawn(partner.look, partner.nick, partner.seat, false, partner.bot);
    this.them.net = { x: this.them.root.position.x, z: this.them.root.position.z, ry: this.them.root.rotation.y };
    this.lastSent = 0;
    this.resize();
    // Dikey (telefon) ekranda iki karakter de kadraja girsin
    if (this.camera.aspect < 1) {
      const off = this.camera.position.clone().sub(this.controls.target).multiplyScalar(1.45);
      this.camera.position.copy(this.controls.target).add(off);
      this.controls.maxDistance = env.camera.maxDist * 1.4;
    }
    if (!this.running) { this.running = true; this.clock.reset?.(); this.loop(); }
  }

  spawn(look, nick, seatIdx, mine, bot = false) {
    const c = new Character(look);
    const seat = this.env.seats[seatIdx];
    c.seat = seat; c.seatIdx = seatIdx; c.mine = mine;
    this.placeOnSeat(c);
    this.scene.add(c.root);

    const tag = document.createElement('div');
    tag.className = 'nametag' + (mine ? ' mine' : '');
    tag.innerHTML = '<span class="bubble"></span><span class="typing"><i></i><i></i><i></i></span><span class="name"></span>';
    tag.querySelector('.name').textContent = nick;
    const label = new CSS2DObject(tag);
    c.labelAnchor.add(label);
    c.tag = tag;
    return c;
  }

  placeOnSeat(c) {
    const s = c.seat;
    const back = s.recline ? 0.02 : 0.06;
    c.root.position.set(s.x - Math.sin(s.ry) * back, 0, s.z - Math.cos(s.ry) * back);
    c.root.rotation.y = s.ry;
    c.setSitting(true, s.y, s.recline ? 'recline' : 'chair');
    c.walking = false;
  }

  clear() {
    if (this.env) this.scene.remove(this.env.group);
    for (const c of [this.me, this.them]) if (c) { c.labelAnchor.clear(); this.scene.remove(c.root); c.dispose(); }
    this.me = this.them = null;
    this.tableProps?.forEach((p) => this.scene.remove(p));
    this.tableProps = [];
    this.effects = [];
    this.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
  }

  stop() { this.running = false; this.clear(); }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 58 : 45;
    this.camera.updateProjectionMatrix();
  }

  // --- girdi -----------------------------------------------------------------
  onKey(e, down) {
    if (!this.me || e.target.closest('input, textarea')) return;
    const k = e.key.toLowerCase();
    const map = { arrowup: 'f', w: 'f', arrowdown: 'b', s: 'b', arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r' };
    if (map[k]) { down ? this.keys.add(map[k]) : this.keys.delete(map[k]); e.preventDefault(); this.moveTarget = null; }
    if (down && k === 'e') this.toggleSit();
  }

  bindPointer() {
    let downAt = null;
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY, performance.now()]));
    el.addEventListener('pointerup', (e) => {
      if (!downAt || !this.me) return;
      const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
      if (moved > 6 || performance.now() - downAt[2] > 400) return; // sürükleme = kamera
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(ndc, this.camera);
      // koltuğa yakın tıklama → otur
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hit = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(plane, hit)) return;
      const seat = this.me.seat;
      if (Math.hypot(hit.x - seat.x, hit.z - seat.z) < 0.6) { this.goSit(); return; }
      if (this.me.sitting) this.standUp();
      this.moveTarget = this.clampToBounds(hit);
    });
  }

  clampToBounds(v) {
    const b = this.env.bounds;
    return new THREE.Vector3(THREE.MathUtils.clamp(v.x, b.minX, b.maxX), 0, THREE.MathUtils.clamp(v.z, b.minZ, b.maxZ));
  }

  toggleSit() { this.me.sitting ? this.standUp() : this.goSit(); }

  standUp() {
    const c = this.me;
    if (!c.sitting) return;
    c.setSitting(false);
    const s = c.seat;
    c.root.position.x += Math.sin(s.ry) * 0.45; c.root.position.z += Math.cos(s.ry) * 0.45;
    if (s.high) { c.root.position.x -= Math.sin(s.ry) * 0.9; c.root.position.z -= Math.cos(s.ry) * 0.9; }
    this.emit('sit', false);
    this.sendMove(true);
  }

  goSit() {
    const c = this.me;
    const s = c.seat;
    const d = Math.hypot(c.root.position.x - s.x, c.root.position.z - s.z);
    if (d > 0.9) { this.moveTarget = new THREE.Vector3(s.x + Math.sin(s.ry) * 0.5, 0, s.z + Math.cos(s.ry) * 0.5); this.sitOnArrive = true; return; }
    this.placeOnSeat(c);
    this.emit('sit', true);
    this.sendMove(true);
  }

  // --- uzak taraf ------------------------------------------------------------
  applyRemote(m) {
    const c = this.them;
    if (!c) return;
    c.net = m;
    if (m.sit && !c.sitting) this.placeOnSeat(c);
    else if (!m.sit && c.sitting) c.setSitting(false);
    c.setWalking(m.walk);
  }

  sendMove(force = false) {
    const now = performance.now();
    if (!force && now - this.lastSent < 90) return;
    this.lastSent = now;
    const p = this.me.root.position;
    this.emit('move', { x: +p.x.toFixed(3), z: +p.z.toFixed(3), ry: +this.me.root.rotation.y.toFixed(3), sit: this.me.sitting, walk: this.me.walking });
  }

  // --- eylemler ----------------------------------------------------------------
  playAction(who, id, pick) {
    const c = who === 'me' ? this.me : this.them;
    if (!c) return;
    const env = this.env;
    switch (id) {
      case 'wave': c.gesture('wave', 2.2); break;
      case 'order': {
        const cup = Props.cup(pick);
        if (env.tableTop) {
          const spot = env.tableTop.spots[c.seatIdx];
          const base = this.tableAnchor();
          cup.position.set(base.x + spot[0], env.tableTop.y + 0.045, base.z + spot[1]);
          cup.scale.setScalar(0.01);
          this.scene.add(cup); this.tableProps.push(cup);
          this.tween(0.5, (k) => cup.scale.setScalar(Math.max(0.01, k)));
          c.cupOnTable?.parent?.remove(c.cupOnTable);
          c.cupOnTable = cup; c.cupKind = pick;
        }
        break;
      }
      case 'sip': {
        const kind = c.cupKind || 'Çay';
        if (c.cupOnTable) c.cupOnTable.visible = false;
        const cup = Props.cup(kind); cup.position.set(0, 0.03, 0.04); cup.rotation.x = -0.3;
        c.attach('cup', cup);
        c.gesture('sip', 2.4);
        setTimeout(() => { c.detach('cup'); if (c.cupOnTable) c.cupOnTable.visible = true; }, 2300);
        break;
      }
      case 'cheers': c.gesture('cheers', 2.5); break;
      case 'dance': this.ensureStanding(c); c.gesture('dance', 8); break;
      case 'danceTogether':
        for (const x of [this.me, this.them]) { this.ensureStanding(x); x.gesture('dance', 10); }
        break;
      case 'jump': this.ensureStanding(c); setTimeout(() => c.gesture('jump', 1.1), 300); break;
      case 'log': c.gesture('throw', 1.2); setTimeout(() => env.fire?.boost(1.2), 500); break;
      case 'fan': c.gesture('fan', 2.2); env.fire?.boost(0.6); break;
      case 'marsh': {
        const stick = Props.stick(); c.attach('stick', stick); c.gesture('hold', 6);
        const m = stick.userData.marsh;
        this.tween(5.5, (k) => m.material.color.setRGB(0.96 - k * 0.45, 0.9 - k * 0.55, 0.82 - k * 0.62), () => c.detach('stick'));
        break;
      }
      case 'fish': {
        c.attach('rod', Props.rod()); c.gesture('rod', 7);
        setTimeout(() => c.detach('rod'), 7000);
        break;
      }
      case 'gull': {
        c.gesture('throw', 1.2);
        const simit = Props.simit();
        const start = c.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
        const end = new THREE.Vector3(c.root.position.x + (Math.random() - 0.5) * 2, 0.05, c.root.position.z + 2.5);
        this.scene.add(simit);
        this.tween(1.0, (k) => { simit.position.lerpVectors(start, end, k); simit.position.y += Math.sin(k * Math.PI) * 1.2; simit.rotation.x += 0.2; }, () => {
          const gull = env.gulls?.[Math.floor(Math.random() * env.gulls.length)];
          if (gull) gull.userData.dive = { t: 0, from: gull.position.clone(), to: end.clone().setY(0.15) };
          setTimeout(() => this.scene.remove(simit), 1600);
        });
        break;
      }
      case 'stars':
        for (const x of [this.me, this.them]) x.gesture('lookUp', 6);
        this.camLook = { t: 6 };
        break;
      case 'walk': {
        const path = env.walkPath;
        if (!path) break;
        [this.me, this.them].forEach((x, i) => {
          this.ensureStanding(x);
          x.script = { pts: [[path[0][0] + i * 0.7, path[0][1]], [path[1][0] + i * 0.7, path[1][1]], [x.seat.x + Math.sin(x.seat.ry) * 0.5, x.seat.z + Math.cos(x.seat.ry) * 0.5]], i: 0, thenSit: true };
        });
        break;
      }
    }
  }

  tableAnchor() {
    const s = this.env.seats;
    return { x: (s[0].x + s[1].x) / 2, z: (s[0].z + s[1].z) / 2 };
  }

  ensureStanding(c) {
    if (!c.sitting) return;
    if (c === this.me) this.standUp();
    else c.setSitting(false);
  }

  tween(d, fn, done) { this.effects.push({ t: 0, d, fn, done }); }

  // --- konuşma balonu ------------------------------------------------------------
  say(who, text) {
    const c = who === 'me' ? this.me : this.them;
    if (!c) return;
    const b = c.tag.querySelector('.bubble');
    b.textContent = text.length > 90 ? text.slice(0, 88) + '…' : text;
    c.tag.classList.add('speaking');
    c.tag.classList.remove('is-typing');
    clearTimeout(c.sayTimer);
    c.sayTimer = setTimeout(() => c.tag.classList.remove('speaking'), 3500 + text.length * 45);
  }

  typing() {
    const c = this.them;
    if (!c) return;
    c.tag.classList.add('is-typing');
    clearTimeout(c.typeTimer);
    c.typeTimer = setTimeout(() => c.tag.classList.remove('is-typing'), 2500);
  }

  // --- tahta ---------------------------------------------------------------------
  setBoard(image) {
    const b = this.env?.board;
    if (!b) return;
    const img = new Image();
    img.onload = () => { clearChalk(b.ctx, b.canvas.width, b.canvas.height); b.ctx.drawImage(img, 0, 0, b.canvas.width, b.canvas.height); b.texture.needsUpdate = true; };
    img.src = image;
  }

  // --- döngü ---------------------------------------------------------------------
  loop = () => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsed();
    if (!this.me) return;

    this.updateLocal(dt);
    this.updateRemote(dt);
    this.me.update(dt); this.them.update(dt);
    this.env.update?.(dt, t);

    for (const e of this.effects) { e.t += dt; e.fn(Math.min(1, e.t / e.d)); if (e.t >= e.d) e.done?.(); }
    this.effects = this.effects.filter((e) => e.t < e.d);

    // kamera iki karakterin ortasını yumuşakça takip eder
    const mid = new THREE.Vector3().addVectors(this.me.root.position, this.them.root.position).multiplyScalar(0.5);
    mid.y = this.camTarget.y;
    const dist = this.me.root.position.distanceTo(this.them.root.position);
    const want = dist > 4 ? this.me.root.position.clone().setY(this.camTarget.y) : mid.lerp(this.camTarget, 0.5);
    if (this.camLook) { this.camLook.t -= dt; want.y += 1.2; if (this.camLook.t < 0) this.camLook = null; }
    this.controls.target.lerp(want, 1 - Math.exp(-dt * 2.5));
    this.controls.update();

    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  };

  updateLocal(dt) {
    const c = this.me;
    const dir = new THREE.Vector3();

    if (c.script) {
      const s = c.script, p = s.pts[s.i];
      dir.set(p[0] - c.root.position.x, 0, p[1] - c.root.position.z);
      if (dir.length() < 0.15) { s.i += 1; if (s.i >= s.pts.length) { c.script = null; if (s.thenSit) this.goSit(); return; } }
    } else if (this.keys.size) {
      if (c.sitting) this.standUp();
      const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      if (this.keys.has('f')) dir.add(fwd);
      if (this.keys.has('b')) dir.sub(fwd);
      if (this.keys.has('r')) dir.add(right);
      if (this.keys.has('l')) dir.sub(right);
    } else if (this.moveTarget) {
      dir.subVectors(this.moveTarget, c.root.position).setY(0);
      if (dir.length() < 0.12) {
        this.moveTarget = null; dir.set(0, 0, 0);
        if (this.sitOnArrive) { this.sitOnArrive = false; this.goSit(); }
      }
    }

    const moving = dir.lengthSq() > 0.0001 && !c.sitting;
    if (moving) {
      dir.normalize();
      const next = c.root.position.clone().addScaledVector(dir, dt * 1.6);
      for (const o of this.env.obstacles || []) {
        const d = Math.hypot(next.x - o.x, next.z - o.z);
        if (d < o.r) { next.x = o.x + ((next.x - o.x) / d) * o.r; next.z = o.z + ((next.z - o.z) / d) * o.r; }
      }
      c.root.position.copy(this.clampToBounds(next));
      const targetRy = Math.atan2(dir.x, dir.z);
      let diff = targetRy - c.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      c.root.rotation.y += diff * (1 - Math.exp(-dt * 12));
    }
    if (moving !== c.walking) { c.setWalking(moving); this.sendMove(true); }
    if (moving) this.sendMove();
  }

  updateRemote(dt) {
    const c = this.them, n = c.net;
    if (!n || c.sitting) return;
    const k = 1 - Math.exp(-dt * 10);
    c.root.position.x += (n.x - c.root.position.x) * k;
    c.root.position.z += (n.z - c.root.position.z) * k;
    let diff = n.ry - c.root.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    c.root.rotation.y += diff * k;
  }
}

// Lobi önizlemesi: tek karakter, dönen platform.
export class Preview {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.camera.position.set(0, 1.35, 4.1);
    const key = new THREE.DirectionalLight('#fff1df', 2.6); key.position.set(2, 4, 3); key.castShadow = true; this.scene.add(key);
    const rim = new THREE.DirectionalLight('#9fb6ff', 1.2); rim.position.set(-3, 2, -3); this.scene.add(rim);
    this.scene.add(new THREE.HemisphereLight('#f5e6d3', '#2a2420', 0.8));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 48), new THREE.ShadowMaterial({ opacity: 0.25 }));
    disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; this.scene.add(disc);
    this.clock = new THREE.Timer();
    this.angle = -0.4; this.drag = null;
    this.view = { y: 0.95, dist: 4.7, camY: 1.3 };
    this.want = { ...this.view };
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.want.dist = THREE.MathUtils.clamp(this.want.dist + e.deltaY * 0.003, 1.0, 5); }, { passive: false });
    canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (this.drag !== null) { this.angle += (e.clientX - this.drag) * 0.01; this.drag = e.clientX; } });
    canvas.addEventListener('pointerup', () => (this.drag = null));
    this.loop();
  }

  setLook(look, { wave = true } = {}) {
    if (this.char) { this.scene.remove(this.char.root); this.char.dispose(); }
    this.char = new Character(look);
    this.char.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(this.char.root);
    if (wave) this.char.gesture('wave', 2);
  }

  // 'full' tüm beden, 'face' yüze yakın çekim
  focus(mode) {
    const h = this.char?.h || 1;
    this.want = mode === 'face' ? { y: 1.74 * h, dist: 2.1, camY: 1.78 * h } : { y: 0.95 * h, dist: 4.7, camY: 1.3 * h };
    if (mode === 'face') this.angle = Math.round(this.angle / (Math.PI * 2)) * Math.PI * 2;
    this.autoSpin = mode !== 'face';
  }

  loop = () => {
    requestAnimationFrame(this.loop);
    const c = this.renderer.domElement;
    if (!c.offsetParent) return; // görünmüyorsa çizme
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.floor(w * this.renderer.getPixelRatio())) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.drag === null && this.autoSpin !== false) this.angle += dt * 0.25;
    for (const k of ['y', 'dist', 'camY']) this.view[k] += (this.want[k] - this.view[k]) * (1 - Math.exp(-dt * 6));
    this.camera.position.set(0, this.view.camY, this.view.dist);
    this.camera.lookAt(0, this.view.y, 0);
    if (this.char) { this.char.root.rotation.y = this.angle; this.char.update(dt); }
    this.renderer.render(this.scene, this.camera);
  };
}
