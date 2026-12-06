import * as THREE from 'three';
import { DEFAULT_LOOK, sanitizeLook } from '../shared/config.js';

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
    look = sanitizeLook(look);
    this.look = look;
    const fem = look.gender === 'f';
    const b = look.build;
    this.h = look.height;
    this.root.scale.setScalar(look.height);

    const skin = mat(look.skin, 0.68);
    const top = mat(look.topColor, look.top === 'sweater' ? 0.98 : 0.88);
    const bottom = mat(look.bottomColor, 0.9);
    const shoe = mat(look.shoeColor, 0.55);
    const hairM = mat(look.hairColor, 0.72);
    this.materials = { skin, top, bottom, shoe, hairM };

    const longSleeve = ['shirt', 'sweater', 'hoodie'].includes(look.top);
    const sleeveM = look.top === 'tank' ? skin : top;
    const foreM = longSleeve ? top : skin;
    const legUpperM = look.bottom === 'skirt' ? skin : bottom;
    const legLowerM = look.bottom === 'pants' ? bottom : skin;

    // --- gövde
    const hips = new THREE.Group(); hips.position.y = 0.95; this.body.add(hips);
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), bottom);
    pelvis.scale.set((fem ? 1.1 : 1) * b, 0.62, 0.8 * (0.9 + 0.1 * b)); pelvis.castShadow = true; hips.add(pelvis);

    const torso = new THREE.Group(); hips.add(torso);
    const chest = capsule(0.17, 0.3, top, 18);
    chest.position.y = 0.3; chest.scale.set((fem ? 0.94 : 1.12) * b, 1, 0.72 * (0.9 + 0.1 * b));
    torso.add(chest);
    if (fem) {
      const waist = capsule(0.15, 0.08, top, 16); waist.position.y = 0.16; waist.scale.set(0.9 * b, 1, 0.7); torso.add(waist);
    }
    if (look.top === 'shirt') {
      for (const s of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.05), top);
        c.position.set(0.035 * s, 0.57, 0.08); c.rotation.set(0.5, 0, -0.5 * s); torso.add(c);
      }
      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.3, 0.01), mat('#ffffff', 0.6, { transparent: true, opacity: 0.25 }));
      placket.position.set(0, 0.32, 0.12 * (0.9 + 0.1 * b)); torso.add(placket);
    }
    if (look.top === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 10, 20), top);
      hood.position.set(0, 0.58, -0.05); hood.rotation.x = 1.2; hood.castShadow = true; torso.add(hood);
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), mat('#eeeeee')); st.position.set(0.03 * s, 0.47, 0.115); torso.add(st); }
    }
    if (look.top === 'sweater') {
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 24), top); hem.rotation.x = Math.PI / 2; hem.position.y = 0.1; hem.scale.set((fem ? 0.94 : 1.12) * b, 0.72, 1); torso.add(hem);
      const neckband = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16), top); neckband.rotation.x = Math.PI / 2; neckband.position.y = 0.58; torso.add(neckband);
    }
    if (look.bottom === 'skirt') {
      const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * b, 0.27 * b, 0.32, 24, 1, true), mat(look.bottomColor, 0.9, { side: THREE.DoubleSide }));
      sk.position.y = -0.13; sk.scale.z = 0.85; sk.castShadow = true; hips.add(sk);
    }

    // --- baş
    const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck);
    const neckMesh = capsule(fem ? 0.048 : 0.058, 0.06, skin); neckMesh.position.y = 0.04; neck.add(neckMesh);
    const head = new THREE.Group(); head.position.y = 0.2; head.scale.setScalar(look.head); neck.add(head);
    const skull = sphere(0.135, skin, 32, 24); skull.scale.set(fem ? 0.93 : 0.97, 1.08, 1); head.add(skull);
    if (!fem) { const jaw = sphere(0.1, skin, 20, 12); jaw.position.set(0, -0.06, 0.03); jaw.scale.set(1.05, 0.7, 0.9); head.add(jaw); }
    for (const s of [-1, 1]) {
      const ear = sphere(0.028, skin, 10, 8); ear.position.set(0.128 * s, 0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
      if (look.earrings) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), mat('#d4af37', 0.25, { metalness: 0.9 })); e.position.set(0.13 * s, -0.03, 0.005); head.add(e); }
    }
    this.buildFace(head, look, skin, hairM);
    this.buildHair(head, look.hair, hairM, look.hat !== 'none');
    this.buildHat(head, look);
    this.head = head;

    // --- kollar
    const shoulderX = (fem ? 0.2 : 0.235) * b;
    const armR0 = (fem ? 0.048 : 0.058) * (0.85 + 0.15 * b);
    const arm = (side) => {
      const p = new THREE.Group(); p.position.set(shoulderX * side, 0.5, 0); torso.add(p);
      const upper = capsule(armR0, 0.2, sleeveM); upper.position.y = -0.13; p.add(upper);
      if (look.top === 'tshirt') { const cuff = capsule(armR0 + 0.008, 0.05, top); cuff.position.y = -0.06; p.add(cuff); }
      const fore = new THREE.Group(); fore.position.y = -0.29; p.add(fore);
      const lower = capsule(armR0 * 0.8, 0.2, foreM); lower.position.y = -0.12; fore.add(lower);
      const hand = sphere(fem ? 0.04 : 0.046, skin, 12, 10); hand.position.y = -0.27; hand.scale.set(0.8, 1.1, 0.6); fore.add(hand);
      const grip = new THREE.Group(); grip.position.set(0, -0.29, 0.02); fore.add(grip);
      return [p, fore, grip];
    };
    const [armL, foreL, gripL] = arm(1);
    const [armR, foreR, gripR] = arm(-1);

    // --- bacaklar
    const legR0 = (fem ? 0.074 : 0.08) * (0.85 + 0.15 * b);
    const leg = (side) => {
      const p = new THREE.Group(); p.position.set((fem ? 0.09 : 0.095) * side * b, -0.02, 0); hips.add(p);
      const thigh = capsule(legR0, 0.3, legUpperM); thigh.position.y = -0.22; p.add(thigh);
      if (look.bottom === 'shorts') { const sh = capsule(legR0 + 0.01, 0.14, bottom); sh.position.y = -0.1; p.add(sh); }
      const shin = new THREE.Group(); shin.position.y = -0.44; p.add(shin);
      const calf = capsule(legR0 * 0.8, 0.3, legLowerM); calf.position.y = -0.2; shin.add(calf);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), shoe);
      foot.rotation.x = Math.PI / 2; foot.position.set(0, -0.45, 0.05); foot.scale.set(fem ? 0.85 : 1, 1, 0.75); foot.castShadow = true;
      shin.add(foot);
      return [p, shin];
    };
    const [legL, shinL] = leg(1);
    const [legR, shinR] = leg(-1);

    Object.assign(this.joints, { hips, torso, neck, armL, armR, foreL, foreR, legL, legR, shinL, shinR });
    this.grip = { L: gripL, R: gripR };
    // etiket başı takip eder (oturunca da baş üstünde kalır)
    this.labelAnchor = new THREE.Object3D();
    this.labelAnchor.position.y = look.hat === 'fedora' || look.hair === 'afro' ? 0.42 : 0.36;
    head.add(this.labelAnchor);
  }

  buildFace(head, look, skin, hairM) {
    // gözler: beyaz + renkli iris + bebek
    const white = mat('#f7f4ef', 0.3), iris = mat(look.eyeColor, 0.25), pupil = mat('#0b0908', 0.2);
    const shape = { round: [1, 1], almond: [1.25, 0.78], sleepy: [1.15, 0.9], wide: [1.3, 1.3] }[look.eyes];
    this.eyes = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0.047 * s, 0.012, 0.113);
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), white); sc.scale.set(shape[0], shape[1], 0.55); g.add(sc);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), iris); ir.position.z = 0.006; ir.scale.set(1, 1, 0.5); g.add(ir);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), pupil); pu.position.z = 0.0105; pu.scale.z = 0.4; g.add(pu);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(0.004, 0.004, 0.013); g.add(shine);
      if (look.eyes === 'sleepy') {
        const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0215, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), skin);
        lid.scale.set(shape[0], shape[1], 0.62); lid.rotation.x = 0.35; g.add(lid);
      }
      if (look.gender === 'f') { // kirpik
        const lash = new THREE.Mesh(new THREE.TorusGeometry(0.021 * shape[0], 0.0025, 4, 12, Math.PI * 0.8), mat('#120e0b'));
        lash.rotation.z = Math.PI * 0.1; lash.position.z = 0.004; lash.scale.y = shape[1]; g.add(lash);
      }
      head.add(g); this.eyes.push(g);

      // kaş
      let brow;
      if (look.brows === 'arched') {
        brow = new THREE.Mesh(new THREE.TorusGeometry(0.028, look.gender === 'f' ? 0.0035 : 0.005, 4, 12, Math.PI * 0.6), hairM);
        brow.rotation.z = Math.PI * 0.2; brow.position.set(0.048 * s, 0.03, 0.122);
      } else {
        const t = { thin: 0.005, thick: 0.013, flat: 0.009 }[look.brows];
        brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, t, 0.01), hairM);
        brow.position.set(0.05 * s, 0.056, 0.124); brow.rotation.z = look.brows === 'flat' ? 0 : -0.1 * s;
      }
      head.add(brow);

      if (look.blush) {
        const bl = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: '#e37a7a', transparent: true, opacity: 0.35, depthWrite: false }));
        bl.position.set(0.075 * s, -0.025, 0.112); bl.rotation.y = 0.5 * s; head.add(bl);
      }
      if (look.freckles) {
        for (let i = 0; i < 5; i++) {
          const f = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 6), new THREE.MeshBasicMaterial({ color: '#8a5a3a' }));
          f.position.set((0.05 + (i % 3) * 0.012) * s, -0.012 - Math.floor(i / 3) * 0.01, 0.124 - (i % 3) * 0.004); f.rotation.y = 0.35 * s; head.add(f);
        }
      }
    }

    // burun
    let nose;
    if (look.nose === 'long') { nose = capsule(0.013, 0.03, skin); nose.position.set(0, -0.012, 0.13); nose.rotation.x = -0.3; }
    else {
      nose = sphere(look.nose === 'wide' ? 0.02 : 0.017, skin, 12, 8);
      nose.position.set(0, -0.018, 0.133);
      nose.scale.set(look.nose === 'wide' ? 1.4 : 0.9, look.nose === 'button' ? 0.8 : 1, look.nose === 'button' ? 1.3 : 1.1);
      if (look.nose === 'button') nose.rotation.x = -0.4;
    }
    head.add(nose);

    // ağız
    const lip = mat(look.lipColor, 0.5);
    let mouth;
    if (look.mouth === 'neutral') { mouth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.006, 0.008), lip); }
    else if (look.mouth === 'open') {
      mouth = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16, Math.PI, Math.PI), mat('#4a1a1a', 0.6)); mouth.add(m);
      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.006, 0.002), mat('#ffffff', 0.4)); teeth.position.set(0, -0.003, 0.001); mouth.add(teeth);
    } else {
      mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, look.gender === 'f' ? 0.005 : 0.004, 6, 14, Math.PI), lip);
      mouth.rotation.z = Math.PI + (look.mouth === 'smirk' ? 0.35 : 0);
    }
    mouth.position.set(0, -0.055, look.facialHair === 'beard' ? 0.132 : 0.12);
    head.add(mouth);

    // sakal / bıyık
    const fh = look.facialHair;
    if (fh === 'stubble' || fh === 'beard') {
      // çene hattını saran kabuk; ağız açıkta kalır
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.139, 28, 12, 0.15, 2.84, Math.PI * 0.6, Math.PI * 0.32),
        fh === 'stubble' ? mat(look.hairColor, 0.95, { transparent: true, opacity: 0.28, depthWrite: false }) : hairM);
      shell.scale.set(0.99, 1.08, 1.03);
      if (fh === 'beard') { shell.scale.set(1.01, 1.14, 1.06); const chin = sphere(0.045, hairM, 14, 10); chin.position.set(0, -0.12, 0.085); chin.scale.set(1.3, 0.9, 0.8); head.add(chin); }
      shell.castShadow = false;
      head.add(shell);
    }
    if (fh === 'mustache' || fh === 'beard' || fh === 'goatee') {
      const mu = capsule(0.008, 0.045, hairM); mu.rotation.z = Math.PI / 2; mu.position.set(0, -0.04, 0.128); mu.castShadow = false; head.add(mu);
    }
    if (fh === 'goatee') { const g = sphere(0.022, hairM, 12, 8); g.position.set(0, -0.1, 0.105); g.scale.set(1, 1.3, 0.8); head.add(g); }

    // gözlük
    if (look.glasses !== 'none') {
      const frameM = mat(look.glasses === 'sun' ? '#111111' : '#2a2420', 0.3, { metalness: 0.3 });
      const square = look.glasses === 'square';
      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0035, 6, square ? 4 : 20), frameM);
        rim.position.set(0.048 * s, 0.012, 0.135); if (square) { rim.rotation.z = Math.PI / 4; rim.scale.set(1.15, 0.85, 1); }
        head.add(rim);
        if (look.glasses === 'sun') {
          const lens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 20), new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.88 }));
          lens.position.set(0.048 * s, 0.012, 0.134); head.add(lens);
        }
        const temple = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.12), frameM); temple.position.set(0.128 * s, 0.015, 0.075); head.add(temple);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.004), frameM); bridge.position.set(0, 0.018, 0.138); head.add(bridge);
    }
  }

  buildHair(head, type, m, hatOn) {
    const cap = (thetaLen = 1.75, r = 0.145) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, thetaLen), m);
      mesh.castShadow = true; return mesh;
    };
    const g = new THREE.Group();
    g.rotation.x = { bob: -0.5, long: -0.5, ponytail: -0.32, bun: -0.3, short: -0.28, side: -0.28, buzz: -0.25 }[type] ?? -0.25;
    g.position.set(0, 0.02, -0.01);
    const seeded = (s) => () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    if (type === 'buzz') {
      const c = cap(1.55, 0.139); c.scale.set(0.97, 1.08, 1.02); g.add(c);
    } else if (type === 'short') {
      const c = cap(1.6); c.scale.set(1, 1.12, 1.05); g.add(c);
      const fringe = sphere(0.07, m, 16, 10); fringe.position.set(0.03, 0.1, 0.1); fringe.scale.set(1.5, 0.55, 0.7); g.add(fringe);
    } else if (type === 'side') {
      const c = cap(1.62, 0.147); c.scale.set(1, 1.14, 1.05); g.add(c);
      const sweep = sphere(0.08, m, 16, 10); sweep.position.set(-0.05, 0.11, 0.08); sweep.scale.set(1.7, 0.6, 0.9); sweep.rotation.z = 0.35; g.add(sweep);
    } else if (type === 'mohawk') {
      if (!hatOn) { const strip = sphere(0.09, m, 16, 12); strip.position.set(0, 0.12, -0.01); strip.scale.set(0.28, 0.75, 1.45); g.add(strip); }
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.138, 24, 12, 0, Math.PI * 2, 0, 1.5), mat(m.color.getStyle(), 0.9, { transparent: true, opacity: 0.35, depthWrite: false })); g.add(c);
    } else if (type === 'bob') {
      const c = cap(2.1, 0.152); c.scale.set(1.02, 1.1, 1.05); g.add(c);
      const back = sphere(0.15, m); back.position.set(0, -0.03, -0.05); back.scale.set(1.05, 0.9, 0.85); head.add(back);
    } else if (type === 'long') {
      const c = cap(2.0, 0.15); c.scale.set(1.02, 1.1, 1.06); g.add(c);
      const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 6, 16), m);
      fall.position.set(0, -0.12, -0.085); fall.scale.set(1.08, 1, 0.48); fall.castShadow = true; head.add(fall);
    } else if (type === 'ponytail') {
      const c = cap(1.85, 0.147); c.scale.set(1, 1.1, 1.05); g.add(c);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 12), mat('#222')); band.position.set(0, 0.04, -0.15); head.add(band);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 6, 10), m); tail.position.set(0, -0.08, -0.17); tail.rotation.x = 0.25; tail.castShadow = true; head.add(tail);
    } else if (type === 'bun') {
      const c = cap(1.75, 0.146); c.scale.set(1, 1.1, 1.05); g.add(c);
      const bun = sphere(0.07, m); bun.position.set(0, 0.12, -0.12); head.add(bun);
    } else if (type === 'curly' || type === 'afro') {
      const r = seeded(type === 'afro' ? 9 : 4);
      const big = type === 'afro';
      const base = cap(big ? 2.0 : 1.7, big ? 0.17 : 0.145); g.add(base);
      for (let i = 0; i < (big ? 60 : 34); i++) {
        const th = r() * Math.PI * 2, ph = r() * (big ? 1.7 : 1.25);
        const rad = big ? 0.19 : 0.14;
        const bl = sphere((big ? 0.06 : 0.05) + r() * 0.02, m, 10, 8);
        bl.position.set(Math.sin(ph) * Math.cos(th) * rad, Math.cos(ph) * (rad + 0.01) + (big ? 0.03 : 0.01), Math.sin(ph) * Math.sin(th) * rad - (big ? 0.03 : 0.01));
        g.add(bl);
      }
    }
    head.add(g);
  }

  buildHat(head, look) {
    if (look.hat === 'none') return;
    const m = mat(look.hatColor, 0.85);
    const g = new THREE.Group();
    const big = look.hair === 'afro' ? 1.3 : look.hair === 'curly' ? 1.1 : 1;
    if (look.hat === 'beanie') {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.158, 28, 14, 0, Math.PI * 2, 0, 1.6), m); c.scale.set(1, 1.15, 1.05); g.add(c);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 8, 28), m); rim.rotation.x = Math.PI / 2; rim.position.y = 0.0; rim.scale.set(1, 1.05, 1); g.add(rim);
      const pom = sphere(0.035, m, 10, 8); pom.position.y = 0.18; g.add(pom);
      g.rotation.x = -0.2; g.position.y = 0.035;
    } else if (look.hat === 'cap') {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.153, 28, 14, 0, Math.PI * 2, 0, 1.45), m); c.scale.set(1, 1.05, 1.05); g.add(c);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 20, 1, false, -Math.PI / 2, Math.PI), m);
      brim.position.set(0, 0.03, 0.12); brim.scale.set(1, 1, 0.9); brim.rotation.x = 0.12; g.add(brim);
      g.rotation.x = -0.15; g.position.y = 0.035;
    } else if (look.hat === 'fedora') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.13, 24), m); crown.position.y = 0.15; g.add(crown);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.012, 32), m); brim.position.y = 0.09; g.add(brim);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 6, 24), mat('#1a1410', 0.6)); band.rotation.x = Math.PI / 2; band.position.y = 0.11; g.add(band);
      g.rotation.x = -0.12;
    }
    g.scale.setScalar(big);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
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
    bodyY += (this.seatY / this.h + 0.07 - 0.95) * s;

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
    this.root.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
    });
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
