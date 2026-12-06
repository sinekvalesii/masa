import * as THREE from 'three';
import { DEFAULT_LOOK } from '../shared/config.js';

// Prosedürel, eklemli karakter. Harici model gerektirmez; ileride GLB (Mixamo iskeleti)
// ile değiştirilebilmesi için dışarıya aynı arayüzü verir: setState / gesture / update.

const J = ['hips', 'torso', 'neck', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];
const zero = () => Object.fromEntries(J.map((j) => [j, [0, 0, 0]]));

function mat(color, rough = 0.85, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
}

function capsule(r, len, material, segs = 12) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, segs), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function sphere(r, material, w = 24, h = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), material);
  m.castShadow = true;
  return m;
}

export class Character {
  constructor(look = DEFAULT_LOOK) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.joints = {};
    this.cur = zero();
    this.bodyY = 0; this.bodyTilt = 0;
    this.sitW = 0; this.walkW = 0;
    this.sitting = false; this.walking = false; this.seatY = 0.46;
    this.t = Math.random() * 10;
    this.gestures = [];
    this.blinkT = 2 + Math.random() * 3;
    this.props = {};
    this.build(look);
  }

  build(look) {
    const slim = look.body === 'b';
    const skin = mat(look.skin, 0.7);
    const top = mat(look.top, 0.9);
    const bottom = mat(look.bottom, 0.92);
    const shoe = mat('#1a1716', 0.6);
    const hairM = mat(look.hairColor, 0.75);
    this.materials = { skin, top, bottom, hairM };

    const hips = new THREE.Group(); hips.position.y = 0.95; this.body.add(hips);
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), bottom);
    pelvis.scale.set(slim ? 1.05 : 1, 0.62, 0.78); pelvis.castShadow = true; hips.add(pelvis);

    const torso = new THREE.Group(); hips.add(torso);
    const chest = capsule(0.17, 0.3, top, 16);
    chest.position.y = 0.3; chest.scale.set(slim ? 0.92 : 1.12, 1, 0.72);
    torso.add(chest);

    const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck);
    const neckMesh = capsule(0.055, 0.06, skin); neckMesh.position.y = 0.04; neck.add(neckMesh);
    const head = new THREE.Group(); head.position.y = 0.2; neck.add(head);
    const skull = sphere(0.135, skin, 32, 24); skull.scale.set(0.95, 1.08, 1); head.add(skull);
    // yüz
    const eyeM = mat('#16120f', 0.3);
    const eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), eyeM);
      eye.position.set(0.048 * s, 0.015, 0.122); eye.scale.z = 0.6; head.add(eye); eyes.push(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.01), hairM);
      brow.position.set(0.05 * s, 0.055, 0.124); brow.rotation.z = -0.08 * s; head.add(brow);
      const ear = sphere(0.028, skin, 10, 8); ear.position.set(0.128 * s, 0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
    }
    this.eyes = eyes;
    const nose = sphere(0.018, skin, 10, 8); nose.position.set(0, -0.015, 0.135); nose.scale.set(0.9, 1, 1.1); head.add(nose);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), mat('#7a3d33', 0.6));
    mouth.position.set(0, -0.055, 0.118); mouth.rotation.z = Math.PI; head.add(mouth);
    this.buildHair(head, look.hair, hairM);
    this.head = head;

    const shoulderX = slim ? 0.2 : 0.235;
    const arm = (side) => {
      const p = new THREE.Group(); p.position.set(shoulderX * side, 0.5, 0); torso.add(p);
      const sleeve = capsule(slim ? 0.05 : 0.058, 0.2, top); sleeve.position.y = -0.13; p.add(sleeve);
      const fore = new THREE.Group(); fore.position.y = -0.29; p.add(fore);
      const lower = capsule(slim ? 0.04 : 0.045, 0.2, skin); lower.position.y = -0.12; fore.add(lower);
      const hand = sphere(0.045, skin, 12, 10); hand.position.y = -0.27; hand.scale.set(0.8, 1.1, 0.6); fore.add(hand);
      const grip = new THREE.Group(); grip.position.set(0, -0.29, 0.02); fore.add(grip);
      return [p, fore, grip];
    };
    const [armL, foreL, gripL] = arm(1);
    const [armR, foreR, gripR] = arm(-1);

    const leg = (side) => {
      const p = new THREE.Group(); p.position.set(0.095 * side, -0.02, 0); hips.add(p);
      const thigh = capsule(slim ? 0.072 : 0.08, 0.3, bottom); thigh.position.y = -0.22; p.add(thigh);
      const shin = new THREE.Group(); shin.position.y = -0.44; p.add(shin);
      const calf = capsule(slim ? 0.058 : 0.064, 0.3, bottom); calf.position.y = -0.2; shin.add(calf);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), shoe);
      foot.rotation.x = Math.PI / 2; foot.position.set(0, -0.45, 0.05); foot.scale.set(1, 1, 0.75); foot.castShadow = true;
      shin.add(foot);
      return [p, shin];
    };
    const [legL, shinL] = leg(1);
    const [legR, shinR] = leg(-1);

    Object.assign(this.joints, { hips, torso, neck, armL, armR, foreL, foreR, legL, legR, shinL, shinR });
    this.grip = { L: gripL, R: gripR };
    // etiket başı takip eder (oturunca da baş üstünde kalır)
    this.labelAnchor = new THREE.Object3D();
    this.labelAnchor.position.y = 0.36;
    head.add(this.labelAnchor);
  }

  buildHair(head, type, m) {
    const cap = (thetaLen = 1.75, r = 0.145) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, thetaLen), m);
      mesh.castShadow = true; return mesh;
    };
    const g = new THREE.Group();
    g.rotation.x = { bob: -0.5, long: -0.5, bun: -0.3, short: -0.28, buzz: -0.25 }[type] ?? -0.25;
    g.position.set(0, 0.02, -0.01);
    if (type === 'buzz') {
      const c = cap(1.55, 0.139); c.scale.set(0.97, 1.08, 1.02); g.add(c);
    } else if (type === 'short') {
      const c = cap(1.6); c.scale.set(1, 1.12, 1.05); g.add(c);
      const fringe = sphere(0.07, m, 16, 10); fringe.position.set(0.03, 0.1, 0.1); fringe.scale.set(1.5, 0.55, 0.7); g.add(fringe);
    } else if (type === 'bob') {
      const c = cap(2.1, 0.152); c.scale.set(1.02, 1.1, 1.05); g.add(c);
      const back = sphere(0.15, m); back.position.set(0, -0.03, -0.05); back.scale.set(1.05, 0.9, 0.85); head.add(back);
    } else if (type === 'long') {
      const c = cap(2.0, 0.15); c.scale.set(1.02, 1.1, 1.06); g.add(c);
      const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 6, 16), m);
      fall.position.set(0, -0.12, -0.085); fall.scale.set(1.08, 1, 0.48); fall.castShadow = true; head.add(fall);
    } else if (type === 'bun') {
      const c = cap(1.75, 0.146); c.scale.set(1, 1.1, 1.05); g.add(c);
      const bun = sphere(0.07, m); bun.position.set(0, 0.12, -0.12); head.add(bun);
    } else if (type === 'curly') {
      const r = (s => () => ((s = (s * 9301 + 49297) % 233280) / 233280))(4);
      for (let i = 0; i < 34; i++) {
        const th = r() * Math.PI * 2, ph = r() * 1.25;
        const b = sphere(0.05 + r() * 0.02, m, 10, 8);
        b.position.set(Math.sin(ph) * Math.cos(th) * 0.14, Math.cos(ph) * 0.15 + 0.01, Math.sin(ph) * Math.sin(th) * 0.14 - 0.01);
        g.add(b);
      }
    }
    head.add(g);
  }

  // --- durum ---------------------------------------------------------------
  setSitting(on, seatY = 0.46, style = 'chair') { this.sitting = on; this.seatY = seatY; this.sitStyle = style; }
  setWalking(on) { this.walking = on; }

  gesture(name, duration = 2) {
    this.gestures = this.gestures.filter((g) => g.name !== name);
    this.gestures.push({ name, t: 0, d: duration });
  }

  attach(name, object, hand = 'R') {
    this.detach(name);
    this.grip[hand].add(object);
    this.props[name] = object;
  }

  detach(name) {
    const o = this.props[name];
    if (o) { o.parent?.remove(o); delete this.props[name]; }
  }

  has(name) { return !!this.props[name]; }

  // --- animasyon -----------------------------------------------------------
  update(dt) {
    this.t += dt;
    const k = 1 - Math.exp(-dt * 10);
    this.sitW += ((this.sitting ? 1 : 0) - this.sitW) * (1 - Math.exp(-dt * 6));
    this.walkW += ((this.walking && !this.sitting ? 1 : 0) - this.walkW) * (1 - Math.exp(-dt * 8));

    const P = zero();
    const t = this.t;
    let bodyY = 0, bodyTilt = 0;

    // nefes
    P.torso[0] += Math.sin(t * 1.6) * 0.015;
    P.neck[0] += Math.sin(t * 0.7) * 0.03;
    P.neck[1] += Math.sin(t * 0.37) * 0.12;
    P.armL[2] += 0.08; P.armR[2] -= 0.08;

    // yürüme
    const w = this.walkW, ph = t * 8;
    P.legL[0] += Math.sin(ph) * 0.55 * w; P.legR[0] -= Math.sin(ph) * 0.55 * w;
    P.shinL[0] += Math.max(0, -Math.sin(ph + 1)) * 0.8 * w; P.shinR[0] += Math.max(0, Math.sin(ph + 1)) * 0.8 * w;
    P.armL[0] -= Math.sin(ph) * 0.4 * w; P.armR[0] += Math.sin(ph) * 0.4 * w;
    P.foreL[0] -= 0.25 * w; P.foreR[0] -= 0.25 * w;
    bodyY += Math.abs(Math.cos(ph)) * 0.04 * w;

    // oturma
    const s = this.sitW;
    P.legL[0] += -1.5 * s; P.legR[0] += -1.5 * s;
    P.legL[2] += 0.06 * s; P.legR[2] -= 0.06 * s;
    const rec = this.sitStyle === 'recline';
    P.shinL[0] += (rec ? 0.15 : 1.45) * s; P.shinR[0] += (rec ? 0.1 : 1.45) * s;
    if (rec) { P.legL[0] += 0.05 * s; P.torso[0] += -0.55 * s; P.neck[0] += 0.35 * s; }
    P.armL[0] += -0.45 * s; P.armR[0] += -0.45 * s;
    P.foreL[0] += -0.7 * s; P.foreR[0] += -0.7 * s;
    P.torso[0] += 0.06 * s;
    bodyY += (this.seatY + 0.07 - 0.95) * s;

    // jestler
    for (const g of this.gestures) {
      g.t += dt;
      const u = Math.min(1, g.t / 0.35) * Math.min(1, Math.max(0, (g.d - g.t) / 0.35)); // giriş/çıkış ağırlığı
      const gt = g.t;
      switch (g.name) {
        case 'wave':
          P.armR[2] += -2.5 * u; P.armR[0] += -0.2 * u; P.foreR[2] += (Math.sin(gt * 12) * 0.45 - 0.3) * u; break;
        case 'sip':
          P.armR[0] += -1.0 * u; P.armR[2] += 0.25 * u; P.foreR[0] += -1.7 * u; P.neck[0] += -0.18 * u; break;
        case 'hold':
          P.armR[0] += -0.7 * u; P.foreR[0] += -0.9 * u; break;
        case 'cheers':
          P.armR[0] += -1.6 * u; P.foreR[0] += -0.5 * u; break;
        case 'throw':
          P.armR[0] += (gt < 0.5 ? 0.6 : -2.2) * u; P.foreR[0] += -0.4 * u; P.torso[1] += (gt < 0.5 ? 0.3 : -0.3) * u; break;
        case 'fan':
          P.armR[0] += -1.2 * u; P.foreR[2] += Math.sin(gt * 14) * 0.6 * u; P.armL[0] += -0.5 * u; break;
        case 'rod':
          P.armR[0] += -0.9 * u; P.armL[0] += -0.9 * u; P.foreR[0] += -0.6 * u; P.foreL[0] += -0.6 * u; P.armL[2] += -0.35 * u; break;
        case 'lookUp':
          P.neck[0] += -0.6 * u; P.torso[0] += -0.1 * u; break;
        case 'jump': {
          const a = Math.min(1, gt / 1.0);
          bodyY += Math.sin(a * Math.PI) * 0.75 * u; bodyTilt = Math.sin(a * Math.PI) * 0.2 * u;
          P.legL[0] += -0.6 * u; P.legR[0] += -0.3 * u; P.shinL[0] += 1.0 * u; P.shinR[0] += 0.8 * u;
          P.armL[2] += 1.2 * u; P.armR[2] += -1.2 * u; break;
        }
        case 'dance': {
          const b = gt * 7.5;
          bodyY += Math.abs(Math.sin(b)) * 0.06 * u;
          P.hips[1] += Math.sin(b / 2) * 0.35 * u; P.torso[2] += Math.sin(b / 2) * 0.12 * u;
          P.armL[0] += (-1.3 + Math.sin(b) * 0.5) * u; P.armR[0] += (-1.3 - Math.sin(b) * 0.5) * u;
          P.foreL[0] += -1.0 * u; P.foreR[0] += -1.0 * u;
          P.armL[2] += 0.3 * u; P.armR[2] += -0.3 * u;
          P.legL[0] += Math.max(0, Math.sin(b)) * -0.35 * u; P.legR[0] += Math.max(0, -Math.sin(b)) * -0.35 * u;
          P.shinL[0] += Math.max(0, Math.sin(b)) * 0.5 * u; P.shinR[0] += Math.max(0, -Math.sin(b)) * 0.5 * u;
          P.neck[0] += Math.sin(b) * 0.12 * u; break;
        }
      }
    }
    this.gestures = this.gestures.filter((g) => g.t < g.d);

    // uygula
    for (const j of J) {
      const c = this.cur[j], p = P[j], o = this.joints[j].rotation;
      c[0] += (p[0] - c[0]) * k; c[1] += (p[1] - c[1]) * k; c[2] += (p[2] - c[2]) * k;
      o.set(c[0], c[1], c[2]);
    }
    this.bodyY += (bodyY - this.bodyY) * k;
    this.bodyTilt += (bodyTilt - this.bodyTilt) * k;
    this.body.position.y = this.bodyY;
    this.body.rotation.x = this.bodyTilt;

    // göz kırpma
    this.blinkT -= dt;
    const blink = this.blinkT < 0.12 && this.blinkT > 0 ? 0.1 : 1;
    if (this.blinkT < 0) this.blinkT = 2.5 + Math.random() * 3.5;
    this.eyes.forEach((e) => (e.scale.y = blink));
  }

  dispose() {
    this.root.traverse((o) => { o.geometry?.dispose?.(); });
    Object.values(this.materials).forEach((m) => m.dispose());
  }
}

// --- elde tutulan küçük nesneler ----------------------------------------
export const Props = {
  cup(kind = 'Çay') {
    const g = new THREE.Group();
    const glassy = ['Limonata', 'Soğuk su', 'Mocktail', 'Soda', 'Su', 'Ayran'].includes(kind);
    const color = { 'Türk kahvesi': '#f1ece4', Latte: '#efe7da', Çay: '#c64a1d', Limonata: '#f3e27a', Ayran: '#f6f4ee', Mocktail: '#e0476a', 'Enerji içeceği': '#2b5fb8' }[kind] || '#ddd';
    if (kind === 'Çay') {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.08, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 0.9, roughness: 0.05, thickness: 0.01, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.023, 0.065, 16), mat('#9b2f0c', 0.2));
      tea.position.y = -0.005;
      g.add(glass, tea);
    } else if (kind === 'Cheesecake' || kind === 'Mısır') {
      const m = new THREE.Mesh(kind === 'Mısır' ? new THREE.CapsuleGeometry(0.025, 0.12, 4, 10) : new THREE.CylinderGeometry(0.05, 0.05, 0.04, 3), mat(kind === 'Mısır' ? '#e8c341' : '#f2e3c2'));
      g.add(m);
    } else {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.09, 18), glassy
        ? new THREE.MeshPhysicalMaterial({ color, transmission: 0.6, roughness: 0.1, transparent: true, opacity: 0.85 })
        : mat(color, 0.4));
      g.add(cup);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.scale.setScalar(1.35);
    return g;
  },
  rod() {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 1.6, 6), mat('#3a2a1a', 0.5));
    rod.position.set(0, 0.6, 0.45); rod.rotation.x = 0.95; g.add(rod);
    return g;
  },
  stick() {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 5), mat('#6b4a2a'));
    s.rotation.x = 1.2; s.position.set(0, 0.08, 0.38); g.add(s);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.045, 12), mat('#f4e6d2', 0.9));
    m.position.set(0, 0.24, 0.74); m.rotation.x = 1.2; g.add(m);
    g.userData.marsh = m;
    return g;
  },
  simit() {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 18), mat('#a8642c', 0.8));
    m.castShadow = true; return m;
  },
};
