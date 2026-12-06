// Ortam sesleri: tamamı Web Audio ile anlık üretilir (ses dosyası yok, lisans derdi yok).
let ctx = null, master = null, current = null;
let enabled = true;
try { enabled = localStorage.getItem('masa:sound') !== '0'; } catch { /* */ }

function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 : 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Kullanıcı etkileşimiyle çağrılmalı (tarayıcılar sesi ancak dokunuştan sonra açar)
export function unlock() { ensure(); }

export function isEnabled() { return enabled; }
export function setEnabled(on) {
  enabled = on;
  try { localStorage.setItem('masa:sound', on ? '1' : '0'); } catch { /* */ }
  if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.2);
}

function noiseBuffer(type = 'white', seconds = 3) {
  const len = ctx.sampleRate * seconds;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}

function loopNoise(type, out) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(type);
  src.loop = true;
  src.connect(out);
  src.start();
  return src;
}

function filter(type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  return f;
}

function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }

function lfo(target, rate, depth, base) {
  const o = ctx.createOscillator(); const g = gain(depth);
  o.frequency.value = rate; o.connect(g); g.connect(target);
  target.value = base; o.start();
  return o;
}

// --- tek seferlik efektler ------------------------------------------------------
function blip(freq, dur, vol, type = 'sine', out = current?.bus, glideTo) {
  if (!current || !out) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); const g = gain(0);
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}

function burst(dur, vol, f, q, out = current?.bus) {
  if (!current || !out) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = current.white;
  const bp = filter('bandpass', f, q); const g = gain(0);
  g.gain.linearRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp); bp.connect(g); g.connect(out);
  src.start(t, Math.random() * 2, dur + 0.05);
}

function every(min, max, fn) {
  let id;
  const tick = () => { fn(); id = setTimeout(tick, min + Math.random() * (max - min)); };
  id = setTimeout(tick, min + Math.random() * (max - min));
  return () => clearTimeout(id);
}

// --- ortamlar ---------------------------------------------------------------------
const SCENES = {
  kafe(bus, nodes, timers) {
    // pencereye vuran yağmur
    const rain = gain(0.16); const hp = filter('highpass', 900); const lp = filter('lowpass', 7000);
    nodes.push(loopNoise('white', hp)); hp.connect(lp); lp.connect(rain); rain.connect(bus);
    // oda uğultusu ve uzak konuşma mırıltısı
    const room = gain(0.22); const rl = filter('lowpass', 380);
    nodes.push(loopNoise('brown', rl)); rl.connect(room); room.connect(bus);
    const murmur = filter('bandpass', 500, 1.2); const mg = gain(0.05);
    nodes.push(loopNoise('brown', murmur)); murmur.connect(mg); mg.connect(bus);
    nodes.push(lfo(murmur.frequency, 0.6, 180, 520));
    // fincan tıkırtısı, kahve makinesi
    timers.push(every(5000, 14000, () => { blip(2600 + Math.random() * 900, 0.35, 0.05); setTimeout(() => blip(3400, 0.2, 0.02), 90); }));
    timers.push(every(25000, 50000, () => { burst(2.2, 0.05, 3200, 0.6); }));
    // tek tük büyük damlalar
    timers.push(every(200, 900, () => burst(0.03, 0.06 + Math.random() * 0.05, 2500 + Math.random() * 3000, 3)));
  },
  sahil(bus, nodes, timers) {
    // dalgalar: kabaran ve çekilen kahverengi gürültü
    const wl = filter('lowpass', 700); const wg = gain(0.2);
    nodes.push(loopNoise('brown', wl)); wl.connect(wg); wg.connect(bus);
    nodes.push(lfo(wg.gain, 0.11, 0.17, 0.22));
    nodes.push(lfo(wl.frequency, 0.11, 450, 900));
    const foam = filter('highpass', 2500); const fg = gain(0.04);
    nodes.push(loopNoise('white', foam)); foam.connect(fg); fg.connect(bus);
    nodes.push(lfo(fg.gain, 0.11, 0.035, 0.035));
    // rüzgâr
    const wind = filter('bandpass', 400, 0.5); const wig = gain(0.05);
    nodes.push(loopNoise('white', wind)); wind.connect(wig); wig.connect(bus);
    nodes.push(lfo(wind.frequency, 0.05, 200, 450));
    // martılar
    timers.push(every(6000, 16000, () => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) setTimeout(() => blip(1900 + Math.random() * 300, 0.32, 0.035, 'triangle', bus, 1250), i * 260);
    }));
  },
  kamp(bus, nodes, timers) {
    // ateşin gürlemesi
    const rl = filter('lowpass', 260); const rg = gain(0.3);
    nodes.push(loopNoise('brown', rl)); rl.connect(rg); rg.connect(bus);
    nodes.push(lfo(rg.gain, 0.7, 0.08, 0.3));
    // çıtırtılar
    timers.push(every(40, 260, () => burst(0.008 + Math.random() * 0.02, 0.08 + Math.random() * 0.25, 1500 + Math.random() * 4000, 2)));
    timers.push(every(1500, 5000, () => { for (let i = 0; i < 4; i++) setTimeout(() => burst(0.015, 0.25, 2500 + Math.random() * 2500, 3), i * 40); }));
    // cırcır böcekleri
    timers.push(every(900, 2200, () => { for (let i = 0; i < 3; i++) setTimeout(() => blip(4300, 0.05, 0.012, 'sine', bus), i * 70); }));
    // uzak baykuş
    timers.push(every(20000, 45000, () => { blip(420, 0.35, 0.03, 'sine', bus, 380); setTimeout(() => blip(400, 0.55, 0.03, 'sine', bus, 360), 420); }));
  },
  kulup(bus, nodes, timers) {
    // duvarın arkasından gelen müzik hissi: alçak geçiren filtre
    const muffle = filter('lowpass', 1800); muffle.connect(bus);
    const crowd = filter('bandpass', 700, 0.8); const cg = gain(0.05);
    nodes.push(loopNoise('brown', crowd)); crowd.connect(cg); cg.connect(bus);
    const bpm = 124, beat = 60 / bpm;
    let next = ctx.currentTime + 0.1, step = 0;
    const bassNotes = [55, 55, 65.4, 49];
    const schedule = () => {
      if (!current) return;
      while (next < ctx.currentTime + 0.25) {
        const t = next;
        if (step % 2 === 0) { // kick
          const o = ctx.createOscillator(); const g = gain(0);
          o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
          g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          o.connect(g); g.connect(muffle); o.start(t); o.stop(t + 0.32);
        } else { // offbeat bas + hi-hat
          const n = bassNotes[Math.floor(step / 8) % 4];
          const o = ctx.createOscillator(); const lp = filter('lowpass', 300); const g = gain(0);
          o.type = 'sawtooth'; o.frequency.value = n;
          g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + beat / 2);
          o.connect(lp); lp.connect(g); g.connect(muffle); o.start(t); o.stop(t + beat / 2 + 0.02);
          const h = ctx.createBufferSource(); h.buffer = current.white;
          const hp = filter('highpass', 7000); const hg = gain(0);
          hg.gain.setValueAtTime(0.05, t); hg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          h.connect(hp); hp.connect(hg); hg.connect(bus); h.start(t, Math.random(), 0.08);
        }
        next += beat / 2; step++;
      }
    };
    const id = setInterval(schedule, 50);
    timers.push(() => clearInterval(id));
  },
};

export function play(env) {
  ensure();
  if (current?.env === env) return;
  stop();
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(master);
  bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  current = { env, bus, nodes: [], timers: [], white: noiseBuffer('white', 2) };
  SCENES[env]?.(bus, current.nodes, current.timers);
}

export function stop() {
  if (!current) return;
  const c = current; current = null;
  c.timers.forEach((t) => t());
  c.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  setTimeout(() => { c.nodes.forEach((n) => { try { n.stop(); } catch { /* */ } }); c.bus.disconnect(); }, 1500);
}

// Eylemlere küçük ses geri bildirimleri
export function sfx(id) {
  if (!ctx || !current) return;
  const map = {
    order: () => blip(1200, 0.25, 0.05, 'sine', current.bus, 1500),
    sip: () => burst(0.25, 0.05, 900, 1),
    cheers: () => { blip(3100, 0.6, 0.06); blip(3900, 0.5, 0.04); },
    log: () => { burst(0.3, 0.2, 400, 0.8); for (let i = 0; i < 8; i++) setTimeout(() => burst(0.015, 0.3, 3000 + Math.random() * 2000, 3), 200 + i * 60); },
    fan: () => burst(0.8, 0.12, 600, 0.5),
    gull: () => { for (let i = 0; i < 3; i++) setTimeout(() => blip(2000, 0.3, 0.05, 'triangle', current.bus, 1300), 900 + i * 250); },
    fish: () => blip(800, 0.5, 0.04, 'sine', current.bus, 300),
    jump: () => burst(0.4, 0.1, 500, 0.6),
    message: () => blip(880, 0.12, 0.025),
  };
  map[id]?.();
}
