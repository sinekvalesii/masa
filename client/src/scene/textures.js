import * as THREE from 'three';

// Prosedürel dokular: harici dosya yok, lisans derdi yok, hızlı yükleme.
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export function woodPlanks(base = '#7a5236', repeat = [4, 4]) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rand(7);
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      const y = (i * h) / rows;
      let x = -r() * 200;
      while (x < w) {
        const len = 180 + r() * 220;
        const shade = 0.82 + r() * 0.3;
        g.fillStyle = shadeHex(base, shade);
        g.fillRect(x, y, len, h / rows);
        // damar
        g.globalAlpha = 0.12;
        for (let k = 0; k < 9; k++) {
          g.strokeStyle = shadeHex(base, 0.55);
          g.lineWidth = 1 + r() * 1.5;
          g.beginPath();
          const yy = y + r() * (h / rows);
          g.moveTo(x, yy);
          g.bezierCurveTo(x + len * 0.3, yy + (r() - 0.5) * 8, x + len * 0.6, yy + (r() - 0.5) * 8, x + len, yy);
          g.stroke();
        }
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x, y, 2, h / rows);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(0, y, w, 2);
    }
  }, { repeat });
}

export function plaster(base = '#cdbfa8', repeat = [3, 2]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rand(3);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4);
    }
  }, { repeat });
}

export function bricks(repeat = [4, 2]) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#5b4a40'; g.fillRect(0, 0, w, h);
    const r = rand(11);
    const bh = 32, bw = 96;
    for (let row = 0; row < h / bh; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -off; x < w; x += bw) {
        g.fillStyle = shadeHex('#9a5b43', 0.75 + r() * 0.4);
        g.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
      }
    }
  }, { repeat });
}

export function sand(repeat = [20, 20]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9b98c'; g.fillRect(0, 0, w, h);
    const r = rand(5);
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '120,90,55'},${r() * 0.18})`;
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  }, { repeat });
}

export function forestFloor(repeat = [16, 16]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2a2a1c'; g.fillRect(0, 0, w, h);
    const r = rand(9);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = ['#3b3a24', '#4b3a24', '#22301c', '#5a4a2c'][Math.floor(r() * 4)];
      g.globalAlpha = 0.4 + r() * 0.5;
      g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.28);
      g.fillRect(-3, -0.8, 6 + r() * 6, 1.6);
      g.restore();
    }
    g.globalAlpha = 1;
  }, { repeat });
}

export function chalkboard() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  clearChalk(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { texture: t, canvas: c, ctx: g };
}

export function clearChalk(g, w, h) {
  g.fillStyle = '#26302b'; g.fillRect(0, 0, w, h);
  const r = rand(21);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.035})`;
    g.beginPath(); g.ellipse(r() * w, r() * h, 60 + r() * 140, 20 + r() * 50, r() * 3, 0, 6.28); g.fill();
  }
}

export function glowSprite(color = '#ffb35c') {
  return canvasTex(128, 128, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, color);
    grd.addColorStop(0.35, color + '88');
    grd.addColorStop(1, color + '00');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

export function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
