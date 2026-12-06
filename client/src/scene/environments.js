import * as THREE from 'three';
import { woodPlanks, plaster, bricks, sand, forestFloor, chalkboard, glowSprite } from './textures.js';

const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

function at(obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; }

function chair(material) {
  const g = new THREE.Group();
  const seat = mesh(new THREE.BoxGeometry(0.44, 0.05, 0.42), material); seat.position.y = 0.44; g.add(seat);
  for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) {
    const l = mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.44, 8), material); l.position.set(x, 0.22, z); g.add(l);
  }
  for (const x of [-0.19, 0.19]) {
    const p = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), material); p.position.set(x, 0.7, -0.19); g.add(p);
  }
  const back = mesh(new THREE.BoxGeometry(0.42, 0.14, 0.025), material); back.position.set(0, 0.86, -0.19); g.add(back);
  return g;
}

function pendant(color = '#ffcf8a', intensity = 6) {
  const g = new THREE.Group();
  const cord = mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.2, 4), std('#111')); cord.position.y = 0.6; g.add(cord);
  const shade = mesh(new THREE.ConeGeometry(0.2, 0.18, 24, 1, true), std('#1f2a24', 0.5, { side: THREE.DoubleSide, metalness: 0.4 }));
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color }));
  bulb.position.y = -0.06; g.add(bulb);
  const light = new THREE.PointLight(color, intensity, 6, 1.6);
  light.position.y = -0.12; light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.002;
  g.add(light);
  return g;
}

function plant(scale = 1) {
  const g = new THREE.Group();
  const pot = mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.3, 16), std('#a0583a', 0.9)); pot.position.y = 0.15; g.add(pot);
  const leafM = std('#3d6b3a', 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const leaf = mesh(new THREE.SphereGeometry(0.16, 10, 6), leafM);
    const a = (i / 9) * Math.PI * 2;
    leaf.scale.set(0.35, 1, 0.12);
    leaf.position.set(Math.cos(a) * 0.12, 0.55 + (i % 3) * 0.08, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.6, -a, Math.cos(a) * 0.6);
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

// ============================================================================
export function buildKafe() {
  const group = new THREE.Group();
  const W = 9, D = 8, H = 3.4;

  const floor = mesh(new THREE.PlaneGeometry(W, D), std('#ffffff', 0.62, { map: woodPlanks('#6e4a30', [3, 3]) }), { cast: false });
  floor.rotation.x = -Math.PI / 2; group.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(W, D), std('#2b2420', 0.95), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

  const plasterM = std('#ffffff', 0.95, { map: plaster('#cbbb9f') });
  const back = mesh(new THREE.PlaneGeometry(W, H), plasterM, { cast: false }); back.position.set(0, H / 2, -D / 2); group.add(back);
  const right = mesh(new THREE.PlaneGeometry(D, H), std('#ffffff', 0.9, { map: bricks([3, 2]) }), { cast: false });
  right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, 0); group.add(right);
  const front = mesh(new THREE.PlaneGeometry(W, H), plasterM, { cast: false }); front.rotation.y = Math.PI; front.position.set(0, H / 2, D / 2); group.add(front);

  // sol duvar: büyük pencere
  const wallM = std('#b9aa90', 0.95);
  const lw = (w, h, z, y) => { const m = mesh(new THREE.BoxGeometry(0.2, h, w), wallM); m.position.set(-W / 2, y, z); group.add(m); };
  lw(D, 0.9, 0, 0.45); lw(D, 0.6, 0, H - 0.3); lw(1.2, H, -D / 2 + 0.6, H / 2); lw(1.2, H, D / 2 - 0.6, H / 2);
  const frameM = std('#2a221d', 0.6);
  for (const z of [-1.4, 0, 1.4]) { const f = mesh(new THREE.BoxGeometry(0.12, 1.9, 0.06), frameM); f.position.set(-W / 2 + 0.05, 1.85, z); group.add(f); }
  const sill = mesh(new THREE.BoxGeometry(0.4, 0.06, D - 2.4), std('#3b2d24', 0.5)); sill.position.set(-W / 2 + 0.15, 0.92, 0); group.add(sill);
  // dışarısı: soğuk yağmurlu ışık
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(D, H), new THREE.MeshBasicMaterial({ color: '#5d7488' }));
  outside.rotation.y = Math.PI / 2; outside.position.set(-W / 2 - 1.2, H / 2, 0); group.add(outside);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(D - 2.4, 1.9), new THREE.MeshPhysicalMaterial({ color: '#a9c1d6', transparent: true, opacity: 0.18, roughness: 0.05 }));
  glass.rotation.y = Math.PI / 2; glass.position.set(-W / 2 + 0.02, 1.85, 0); group.add(glass);

  // yağmur damlaları pencerenin dışında
  const rainN = 600;
  const rainGeo = new THREE.BufferGeometry();
  const rp = new Float32Array(rainN * 3);
  for (let i = 0; i < rainN; i++) { rp[i * 3] = -W / 2 - 0.3 - Math.random() * 0.8; rp[i * 3 + 1] = Math.random() * H; rp[i * 3 + 2] = (Math.random() - 0.5) * (D - 2.4); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: '#c8d8e8', size: 0.025, transparent: true, opacity: 0.6 }));
  group.add(rain);

  // masa
  const woodDark = std('#ffffff', 0.45, { map: woodPlanks('#4a3121', [1, 1]) });
  const table = new THREE.Group();
  const top = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 40), woodDark); top.position.y = 0.74; table.add(top);
  const stem = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 12), std('#1d1b1a', 0.4, { metalness: 0.6 })); stem.position.y = 0.37; table.add(stem);
  const foot = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 24), std('#1d1b1a', 0.4, { metalness: 0.6 })); foot.position.y = 0.015; table.add(foot);
  group.add(table);

  const chairM = std('#3b2a1f', 0.55);
  group.add(at(chair(chairM), 0, 0, -0.82, 0));
  group.add(at(chair(chairM), 0, 0, 0.82, Math.PI));

  // arka plan: tezgâh, raflar, diğer masalar
  const counter = mesh(new THREE.BoxGeometry(3.4, 1.05, 0.6), std('#2f241d', 0.5)); counter.position.set(1.6, 0.525, -3.3); group.add(counter);
  const counterTop = mesh(new THREE.BoxGeometry(3.5, 0.05, 0.7), std('#d8d2c8', 0.25)); counterTop.position.set(1.6, 1.07, -3.3); group.add(counterTop);
  const machine = mesh(new THREE.BoxGeometry(0.6, 0.45, 0.4), std('#b8b8b8', 0.25, { metalness: 0.9 })); machine.position.set(2.6, 1.32, -3.35); group.add(machine);
  for (let i = 0; i < 2; i++) {
    const shelf = mesh(new THREE.BoxGeometry(2.6, 0.04, 0.25), std('#3b2a1f', 0.6)); shelf.position.set(1.6, 1.9 + i * 0.5, -3.87); group.add(shelf);
    for (let j = 0; j < 9; j++) {
      const jar = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18 + (j % 3) * 0.04, 10), std(['#7a5a3a', '#d9cbb3', '#55402c', '#a8865a'][j % 4], 0.5));
      jar.position.set(0.5 + j * 0.27, 2.02 + i * 0.5, -3.87); group.add(jar);
    }
  }
  group.add(at(plant(1.4), 3.8, 0, 3.2));
  group.add(at(plant(1.1), -3.9, 0.95, 0.6));
  group.add(at(plant(1.2), 3.9, 0, -2.4));
  for (const [x, z] of [[-2.5, 2.3], [-2.4, -2.0]]) {
    const t2 = table.clone(); t2.position.set(x, 0, z); group.add(t2);
    group.add(at(chair(chairM), x, 0, z - 0.82, 0));
    group.add(at(chair(chairM), x, 0, z + 0.82, Math.PI));
  }

  // tahta
  const board = chalkboard();
  board.ctx.fillStyle = 'rgba(243,239,230,0.85)';
  board.ctx.font = 'italic 64px Georgia, serif';
  board.ctx.fillText('Bugün', 80, 140);
  board.ctx.font = '40px Georgia, serif';
  ['Türk kahvesi', 'Demleme çay', 'Limonata', 'Limonlu cheesecake'].forEach((t, i) => board.ctx.fillText('· ' + t, 100, 230 + i * 70));
  board.ctx.font = 'italic 30px Georgia, serif';
  board.ctx.fillText('tahtaya sen de bir şey çiz →', 520, 580);
  board.texture.needsUpdate = true;
  const boardFrame = mesh(new THREE.BoxGeometry(2.1, 1.35, 0.06), std('#3a2b20', 0.6)); boardFrame.position.set(-1.6, 1.85, -3.97); group.add(boardFrame);
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.22), new THREE.MeshStandardMaterial({ map: board.texture, roughness: 0.95 }));
  boardMesh.position.set(-1.6, 1.85, -3.935); group.add(boardMesh);

  // ışıklar
  const p1 = pendant('#ffc98a', 7); p1.position.set(0, 1.85, 0); group.add(p1);
  const p2 = pendant('#ffc98a', 4); p2.position.set(-2.5, 1.85, 2.3); p2.children.at(-1).castShadow = false; group.add(p2);
  const p3 = pendant('#ffc98a', 4); p3.position.set(1.6, 2.2, -3.0); p3.children.at(-1).castShadow = false; group.add(p3);
  const win = new THREE.DirectionalLight('#9fb6cc', 1.4); win.position.set(-8, 4, 1); win.castShadow = true;
  win.shadow.mapSize.set(2048, 2048); Object.assign(win.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); win.shadow.bias = -0.0005;
  group.add(win);
  group.add(new THREE.HemisphereLight('#f3dcc0', '#3a2a20', 0.55));

  return {
    group,
    background: '#1c1612',
    fog: null,
    exposure: 1.05,
    seats: [{ x: 0, z: -0.9, ry: 0, y: 0.47 }, { x: 0, z: 0.9, ry: Math.PI, y: 0.47 }],
    tableTop: { y: 0.76, spots: [[0.12, -0.25], [-0.12, 0.25]] },
    bounds: { minX: -4.1, maxX: 4.1, minZ: -2.8, maxZ: 3.6 },
    camera: { pos: [3.4, 2.4, 2.6], target: [0, 0.95, 0], minDist: 2.2, maxDist: 7 },
    board: { ...board, mesh: boardMesh },
    update(dt) {
      const a = rain.geometry.attributes.position;
      for (let i = 0; i < rainN; i++) { let y = a.getY(i) - dt * 7; if (y < 0) y = H; a.setY(i, y); }
      a.needsUpdate = true;
      p1.children.at(-1).intensity = 7 + Math.sin(performance.now() * 0.002) * 0.08;
    },
  };
}

// ============================================================================
export function buildSahil() {
  const group = new THREE.Group();

  // gökyüzü
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#2c3f66') }, mid: { value: new THREE.Color('#e08a5a') }, low: { value: new THREE.Color('#f6c27a') } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vp;
      void main(){ float h = vp.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.12, h)); c = mix(c, top, smoothstep(0.1, 0.55, h));
      float sun = smoothstep(0.995, 0.999, dot(vp, normalize(vec3(0.0, 0.05, 1.0)))); float halo = pow(max(dot(vp, normalize(vec3(0.0,0.05,1.0))),0.), 60.)*0.6;
      gl_FragColor = vec4(c + vec3(1.0,0.85,0.6)*(sun+halo), 1.0); }`,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat));

  // kum
  const sandGeo = new THREE.PlaneGeometry(80, 40, 80, 40);
  const pos = sandGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 0.3) * 0.08 + Math.cos(y * 0.45 + x * 0.1) * 0.06 + - Math.max(0, -y - 16) * 0.09);
  }
  sandGeo.computeVertexNormals();
  const sandMesh = mesh(sandGeo, std('#ffffff', 0.98, { map: sand() }), { cast: false });
  sandMesh.rotation.x = -Math.PI / 2; sandMesh.position.z = -10; group.add(sandMesh);

  // deniz
  const seaGeo = new THREE.PlaneGeometry(400, 200, 160, 60);
  const seaMat = new THREE.MeshStandardMaterial({ color: '#3f7392', emissive: '#3a2418', roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.94 });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.05, 107); sea.receiveShadow = true; group.add(sea);
  const seaBase = Float32Array.from(seaGeo.attributes.position.array);
  // köpük şeridi
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(80, 0.6), new THREE.MeshBasicMaterial({ color: '#f4efe6', transparent: true, opacity: 0.55 }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.0, 7.2); group.add(foam);

  // şezlonglar
  const fabric = (c) => std(c, 0.9, { side: THREE.DoubleSide });
  function lounger(color) {
    const g = new THREE.Group();
    const wood = std('#8a6a48', 0.7);
    for (const x of [-0.27, 0.27]) {
      const rail = mesh(new THREE.BoxGeometry(0.04, 0.04, 1.7), wood); rail.position.set(x, 0.3, 0.1); g.add(rail);
      for (const z of [-0.6, 0.8]) { const l = mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), wood); l.position.set(x, 0.15, z); g.add(l); }
    }
    const seat = mesh(new THREE.BoxGeometry(0.56, 0.03, 1.0), fabric(color)); seat.position.set(0, 0.33, 0.45); g.add(seat);
    const backrest = mesh(new THREE.BoxGeometry(0.56, 0.03, 0.8), fabric(color)); backrest.position.set(0, 0.62, -0.28); backrest.rotation.x = -1.0; g.add(backrest);
    return g;
  }
  group.add(at(lounger('#2f6f7a'), -0.85, 0, -0.1, 0.22));
  group.add(at(lounger('#c0563c'), 0.85, 0, -0.1, -0.22));

  // şemsiye ve sehpa
  const umb = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8), std('#e9e2d4')); pole.position.y = 1.3; umb.add(pole);
  const canopyGeo = new THREE.ConeGeometry(1.25, 0.4, 12, 1, true);
  const cc = new Float32Array(canopyGeo.attributes.position.count * 3);
  for (let i = 0; i < canopyGeo.attributes.position.count; i++) {
    const x = canopyGeo.attributes.position.getX(i), z = canopyGeo.attributes.position.getZ(i);
    const seg = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 12);
    const c = new THREE.Color(seg % 2 ? '#f2ece0' : '#c44d36'); cc.set([c.r, c.g, c.b], i * 3);
  }
  canopyGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const canopy = mesh(canopyGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }));
  canopy.position.y = 2.45; umb.add(canopy);
  umb.position.set(0, 0, -0.7); umb.rotation.z = 0.06; group.add(umb);
  const side = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 20), std('#e9e2d4', 0.6)); side.position.set(0, 0.42, 0.25); group.add(side);
  const sideLeg = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), std('#e9e2d4')); sideLeg.position.set(0, 0.21, 0.25); group.add(sideLeg);

  // iskele
  const pierM = std('#6d5038', 0.85);
  for (let i = 0; i < 18; i++) { const plank = mesh(new THREE.BoxGeometry(1.6, 0.06, 0.28), pierM); plank.position.set(-7, 0.45, 6 + i * 0.32); group.add(plank); }
  for (let i = 0; i < 7; i++) for (const x of [-7.7, -6.3]) { const p = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 8), pierM); p.position.set(x, 0, 6 + i * 0.95); group.add(p); }

  // martılar
  const gulls = [];
  const gullM = std('#f5f5f2', 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const bodyM = mesh(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8), gullM, { cast: false }); bodyM.rotation.x = Math.PI / 2; g.add(bodyM);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), gullM); w.position.x = 0.21 * s; w.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group(); pivot.add(w); g.add(pivot); wings.push({ pivot, s });
    }
    g.userData = { r: 5 + Math.random() * 6, h: 4 + Math.random() * 3, sp: 0.2 + Math.random() * 0.2, ph: Math.random() * 6, wings, cx: (Math.random() - 0.5) * 8, cz: 9 + Math.random() * 5 };
    group.add(g); gulls.push(g);
  }

  const sun = new THREE.DirectionalLight('#ffbb80', 2.4); sun.position.set(-4, 6, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.bias = -0.0005;
  group.add(sun);
  group.add(new THREE.HemisphereLight('#f0b48a', '#5a4632', 0.9));

  return {
    group,
    background: '#e08a5a',
    fog: new THREE.Fog('#e3a27a', 30, 160),
    exposure: 1.0,
    seats: [{ x: -0.85, z: 0.12, ry: 0.22, y: 0.36, recline: true }, { x: 0.85, z: 0.12, ry: -0.22, y: 0.36, recline: true }],
    tableTop: { y: 0.45, spots: [[-0.1, 0.1], [0.1, 0.16]] },
    bounds: { minX: -9, maxX: 9, minZ: -6, maxZ: 6.8 },
    camera: { pos: [4.3, 1.6, -0.9], target: [0, 0.75, 1.3], minDist: 2.5, maxDist: 9 },
    walkPath: [[-3, 5.8], [3, 5.8]],
    gulls,
    update(dt, t) {
      const a = seaGeo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = seaBase[i * 3], y = seaBase[i * 3 + 1];
        a.setZ(i, Math.sin(x * 0.25 + t * 1.2) * 0.06 + Math.sin(y * 0.4 + t * 0.9) * 0.08);
      }
      a.needsUpdate = true; seaGeo.computeVertexNormals();
      foam.position.z = 7.2 + Math.sin(t * 0.6) * 0.35;
      foam.material.opacity = 0.35 + Math.sin(t * 0.6 + 1) * 0.2;
      for (const g of gulls) {
        const u = g.userData;
        if (u.dive) {
          u.dive.t += dt;
          const k = Math.min(1, u.dive.t / 1.6);
          g.position.lerpVectors(u.dive.from, u.dive.to, k < 0.5 ? k * 2 : 2 - k * 2);
          g.lookAt(u.dive.to);
          if (u.dive.t > 3.2) u.dive = null;
        } else {
          const a2 = t * u.sp + u.ph;
          g.position.set(u.cx + Math.cos(a2) * u.r, u.h + Math.sin(t * 0.7 + u.ph) * 0.3, u.cz + Math.sin(a2) * u.r);
          g.rotation.set(0, -a2, 0.25);
        }
        u.wings.forEach(({ pivot, s }) => (pivot.rotation.z = Math.sin(t * 9 + u.ph) * 0.5 * s));
      }
    },
  };
}

// ============================================================================
export function buildKamp() {
  const group = new THREE.Group();
  const ground = mesh(new THREE.CircleGeometry(40, 64), std('#ffffff', 1, { map: forestFloor() }), { cast: false });
  ground.rotation.x = -Math.PI / 2; group.add(ground);

  // yıldızlar
  const starN = 1500, sp = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.35;
    sp.set([Math.sin(ph) * Math.cos(th) * 150, Math.cos(ph) * 150, Math.sin(ph) * Math.sin(th) * 150], i * 3);
  }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#dfe6ff', size: 0.6, sizeAttenuation: true, fog: false }));
  group.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#f1ead6', fog: false }));
  moon.position.set(-60, 70, -90); group.add(moon);

  // ağaçlar
  const trunkM = std('#3a2a1e', 0.95), needleM = std('#1f3326', 0.9, { flatShading: true });
  const r = (s => () => ((s = (s * 16807) % 2147483647) / 2147483647))(42);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = 6.5 + r() * 18;
    const s = 0.8 + r() * 0.9;
    const tree = new THREE.Group();
    const trunk = mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 7), trunkM); trunk.position.y = 0.6; tree.add(trunk);
    for (let k = 0; k < 4; k++) {
      const cone = mesh(new THREE.ConeGeometry(1.5 - k * 0.3, 1.6, 8), needleM);
      cone.position.y = 1.4 + k * 0.85; tree.add(cone);
    }
    tree.scale.setScalar(s); tree.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); tree.rotation.y = r() * 6;
    group.add(tree);
  }

  // kütükler (oturak)
  const barkM = std('#5a3e2a', 0.95), ringM = std('#c9a77a', 0.9);
  function seatLog(len = 1.4) {
    const g = new THREE.Group();
    const l = mesh(new THREE.CylinderGeometry(0.2, 0.22, len, 14), barkM); l.rotation.z = Math.PI / 2; l.position.y = 0.2; g.add(l);
    for (const s of [-1, 1]) { const c = mesh(new THREE.CircleGeometry(0.2, 14), ringM); c.position.set((len / 2 + 0.001) * s, 0.2, 0); c.rotation.y = (Math.PI / 2) * s; g.add(c); }
    return g;
  }
  group.add(at(seatLog(), -1.6, 0, 0, Math.PI / 2));
  group.add(at(seatLog(), 1.6, 0, 0, Math.PI / 2));
  group.add(at(seatLog(1.2), 0, 0, -1.8, 0));

  // ateş
  const fire = new THREE.Group();
  const stoneM = std('#5d5b57', 0.95, { flatShading: true });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const st = mesh(new THREE.DodecahedronGeometry(0.13 + Math.random() * 0.04), stoneM);
    st.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55); st.scale.y = 0.7; fire.add(st);
  }
  for (let i = 0; i < 5; i++) {
    const lg = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 7), barkM);
    lg.rotation.set(1.1, (i / 5) * Math.PI * 2, 0); lg.position.y = 0.18;
    const pivot = new THREE.Group(); pivot.rotation.y = (i / 5) * Math.PI * 2; lg.rotation.set(0.0, 0, 1.15); lg.position.set(0.15, 0.2, 0);
    pivot.add(lg); fire.add(pivot);
  }
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.35, 20), new THREE.MeshBasicMaterial({ color: '#ff6a1f' }));
  ember.rotation.x = -Math.PI / 2; ember.position.y = 0.03; fire.add(ember);
  group.add(fire);

  const flameTex = glowSprite('#ff9a3c');
  const flames = [];
  for (let i = 0; i < 46; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: i % 3 ? '#ffb04a' : '#ff5a1a' }));
    s.userData = { life: Math.random(), speed: 0.8 + Math.random() * 0.8, x: (Math.random() - 0.5) * 0.35, z: (Math.random() - 0.5) * 0.35 };
    group.add(s); flames.push(s);
  }
  const sparkTex = glowSprite('#ffd27a');
  const sparks = [];
  for (let i = 0; i < 24; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(0.05); s.userData = { life: Math.random() * 2, vx: 0, vz: 0 }; group.add(s); sparks.push(s);
  }
  const fireLight = new THREE.PointLight('#ff8a3a', 14, 14, 1.5);
  fireLight.position.y = 0.7; fireLight.castShadow = true; fireLight.shadow.mapSize.set(1024, 1024); fireLight.shadow.bias = -0.003;
  group.add(fireLight);

  // çadır
  const tent = mesh(new THREE.ConeGeometry(1.3, 1.6, 4, 1), std('#7a6a3a', 0.95, { flatShading: true }));
  tent.position.set(-2.8, 0.8, -3.6); tent.rotation.y = 0.5; group.add(tent);
  const lantern = new THREE.PointLight('#ffd9a0', 1.5, 5); lantern.position.set(-2.2, 0.4, -2.8); group.add(lantern);
  const lanternM = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe2b0' })); lanternM.position.copy(lantern.position); group.add(lanternM);

  const moonLight = new THREE.DirectionalLight('#7e93c7', 0.35); moonLight.position.set(-6, 10, -8); group.add(moonLight);
  group.add(new THREE.HemisphereLight('#1c2a48', '#0b0a08', 0.4));

  let boost = 0;
  return {
    group,
    background: '#070b16',
    fog: new THREE.FogExp2('#0a0f1c', 0.045),
    exposure: 1.1,
    seats: [{ x: -1.6, z: 0, ry: Math.PI / 2, y: 0.4 }, { x: 1.6, z: 0, ry: -Math.PI / 2, y: 0.4 }],
    bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 },
    obstacles: [{ x: 0, z: 0, r: 0.75 }],
    camera: { pos: [0.2, 2.3, 4.4], target: [0, 0.8, 0], minDist: 2.5, maxDist: 8 },
    fire: { boost: (v) => (boost = Math.min(2.5, boost + v)) },
    update(dt, t) {
      boost = Math.max(0, boost - dt * 0.35);
      const h = 1 + boost * 0.6;
      fireLight.intensity = (12 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 2) * (1 + boost * 0.35);
      for (const f of flames) {
        const u = f.userData;
        u.life += dt * u.speed * (1 + boost * 0.3);
        if (u.life > 1) { u.life = 0; u.x = (Math.random() - 0.5) * 0.35; u.z = (Math.random() - 0.5) * 0.35; }
        const k = u.life;
        f.position.set(u.x * (1 - k), 0.15 + k * 0.9 * h, u.z * (1 - k));
        f.scale.setScalar((0.55 - k * 0.4) * (1 + boost * 0.25));
        f.material.opacity = Math.sin(k * Math.PI) * 0.9;
      }
      for (const s of sparks) {
        const u = s.userData;
        u.life += dt;
        if (u.life > 2) { u.life = 0; u.vx = (Math.random() - 0.5) * 0.4; u.vz = (Math.random() - 0.5) * 0.4; }
        s.position.set(u.vx * u.life, 0.4 + u.life * (0.7 + boost * 0.3), u.vz * u.life);
        s.material.opacity = Math.max(0, 1 - u.life / 2) * (0.4 + boost * 0.3);
      }
      stars.rotation.y = t * 0.002;
    },
  };
}

// ============================================================================
export function buildKulup() {
  const group = new THREE.Group();
  const W = 14, D = 12, H = 4.2;

  const floor = mesh(new THREE.PlaneGeometry(W, D), std('#0e0d10', 0.25, { metalness: 0.4 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; group.add(floor);
  const wallM = std('#1c1824', 0.9);
  const walls = [
    [W, H, 0, H / 2, -D / 2, 0], [W, H, 0, H / 2, D / 2, Math.PI], [D, H, -W / 2, H / 2, 0, Math.PI / 2], [D, H, W / 2, H / 2, 0, -Math.PI / 2],
  ];
  for (const [w, h, x, y, z, ry] of walls) { const m = mesh(new THREE.PlaneGeometry(w, h), wallM, { cast: false }); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); }
  const ceil = mesh(new THREE.PlaneGeometry(W, D), std('#070608'), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

  // dans pisti
  const tiles = [];
  const tileGeo = new THREE.BoxGeometry(0.78, 0.04, 0.78);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
    const m = new THREE.Mesh(tileGeo, new THREE.MeshStandardMaterial({ color: '#111', emissive: '#000', roughness: 0.3 }));
    m.position.set(-2.4 + i * 0.8 + 0.4, 0.02, 1.4 + j * 0.8); m.receiveShadow = true; group.add(m); tiles.push(m);
  }

  // bar
  const bar = mesh(new THREE.BoxGeometry(5, 1.1, 0.7), std('#18141a', 0.4)); bar.position.set(1.5, 0.55, -4.6); group.add(bar);
  const barTop = mesh(new THREE.BoxGeometry(5.1, 0.05, 0.85), std('#2a2a2e', 0.15, { metalness: 0.7 })); barTop.position.set(1.5, 1.12, -4.6); group.add(barTop);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(5, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ff3d7f' })); neon.position.set(1.5, 0.05, -4.24); group.add(neon);
  const backNeon = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.025, 8, 48), new THREE.MeshBasicMaterial({ color: '#4de1ff' })); backNeon.position.set(-3.4, 2.4, -5.95); group.add(backNeon);
  for (let i = 0; i < 14; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), new THREE.MeshStandardMaterial({ color: ['#3a6b4a', '#7a4a2a', '#4a4a7a', '#8a8a8a'][i % 4], roughness: 0.1, metalness: 0.3 }));
    b.position.set(-0.3 + i * 0.27, 1.8, -5.85); group.add(b);
  }
  const shelf = mesh(new THREE.BoxGeometry(4.2, 0.04, 0.3), std('#222')); shelf.position.set(1.5, 1.64, -5.85); group.add(shelf);
  const barGlow = new THREE.PointLight('#ff3d7f', 3, 5); barGlow.position.set(1.5, 0.4, -3.9); group.add(barGlow);

  // yüksek masa + tabureler
  const metal = std('#2b2b30', 0.3, { metalness: 0.8 });
  const ht = new THREE.Group();
  const htTop = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 32), std('#1d1d22', 0.2, { metalness: 0.5 })); htTop.position.y = 1.05; ht.add(htTop);
  const htStem = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 10), metal); htStem.position.y = 0.525; ht.add(htStem);
  const htFoot = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 20), metal); htFoot.position.y = 0.015; ht.add(htFoot);
  ht.position.set(0, 0, -1.2); group.add(ht);
  function stool() {
    const g = new THREE.Group();
    const seat = mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.07, 20), std('#5a1a2a', 0.5)); seat.position.y = 0.76; g.add(seat);
    const stem = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8), metal); stem.position.y = 0.38; g.add(stem);
    const ring = mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), metal); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
    const base = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 20), metal); base.position.y = 0.012; g.add(base);
    return g;
  }
  group.add(at(stool(), -0.62, 0, -1.2));
  group.add(at(stool(), 0.62, 0, -1.2));

  // DJ kabini
  const dj = mesh(new THREE.BoxGeometry(2, 1.1, 0.8), std('#0d0d10', 0.4)); dj.position.set(0, 0.55, 5.4); group.add(dj);
  const djGlow = new THREE.Mesh(new THREE.BoxGeometry(2, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: '#7a5cff' })); djGlow.position.set(0, 1.1, 5.0); group.add(djGlow);
  for (const x of [-1.6, 1.6]) { const sp = mesh(new THREE.BoxGeometry(0.6, 1.4, 0.5), std('#0a0a0a', 0.5)); sp.position.set(x, 0.7, 5.5); group.add(sp); }

  // hareketli spotlar + görünür ışık konileri
  const spots = [];
  const colors = ['#ff3d7f', '#4de1ff', '#7a5cff', '#ffb84d'];
  for (let i = 0; i < 4; i++) {
    const sl = new THREE.SpotLight(colors[i], 40, 14, 0.32, 0.5, 1.4);
    sl.position.set(-3 + i * 2, H - 0.1, 2.5);
    sl.target.position.set(0, 0, 2.5); group.add(sl, sl.target);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, H, 24, 1, true), new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    group.add(cone);
    spots.push({ sl, cone, ph: i * 1.7 });
  }
  const tableLight = new THREE.SpotLight('#ffd8b0', 18, 6, 0.5, 0.6, 1.2);
  tableLight.position.set(0, H - 0.2, -1.2); tableLight.target.position.set(0, 0, -1.2); tableLight.castShadow = true;
  tableLight.shadow.mapSize.set(1024, 1024); tableLight.shadow.bias = -0.001;
  group.add(tableLight, tableLight.target);
  group.add(new THREE.HemisphereLight('#6a5a8a', '#1a0f20', 1.6));
  const warm = new THREE.PointLight('#ffb27a', 6, 6, 1.4); warm.position.set(0, 2.2, -0.6); group.add(warm);

  const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  return {
    group,
    background: '#050407',
    fog: new THREE.FogExp2('#0a0710', 0.035),
    exposure: 1.15,
    seats: [{ x: -0.68, z: -1.2, ry: Math.PI / 2, y: 0.8, high: true }, { x: 0.68, z: -1.2, ry: -Math.PI / 2, y: 0.8, high: true }],
    tableTop: { y: 1.08, spots: [[-0.15, 0.05], [0.15, -0.05]] },
    bounds: { minX: -6.5, maxX: 6.5, minZ: -3.9, maxZ: 4.6 },
    danceFloor: { x: 0, z: 3.0 },
    camera: { pos: [0.3, 2.0, 2.2], target: [0, 1.1, -1.1], minDist: 2.2, maxDist: 9 },
    update(dt, t) {
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * (124 / 60) / 2)), 8);
      tiles.forEach((m, i) => {
        const on = (Math.floor(t * 2.07) + i * 7) % 5 === 0;
        m.material.emissive.set(on ? colors[(i + Math.floor(t)) % 4] : '#000');
        m.material.emissiveIntensity = on ? 0.6 + beat * 0.8 : 0;
      });
      for (const s of spots) {
        const tx = Math.sin(t * 0.7 + s.ph) * 3, tz = 2.6 + Math.cos(t * 0.53 + s.ph) * 2;
        s.sl.target.position.set(tx, 0, tz);
        const dir = tmp.set(tx, 0, tz).sub(s.sl.position);
        const len = dir.length(); dir.normalize();
        s.cone.position.copy(s.sl.position).addScaledVector(dir, len / 2);
        s.cone.quaternion.setFromUnitVectors(up, dir.clone().negate());
        s.cone.scale.set(1, len / H, 1);
        s.sl.intensity = 30 + beat * 40;
      }
      backNeon.material.color.setHSL((t * 0.05) % 1, 0.9, 0.6);
    },
  };
}

export const BUILDERS = { kafe: buildKafe, sahil: buildSahil, kamp: buildKamp, kulup: buildKulup };
