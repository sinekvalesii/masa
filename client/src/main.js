import './styles.css';
import { io } from 'socket.io-client';
import { ENVIRONMENTS, DEFAULT_LOOK, LIMITS, REPORT_REASONS, sanitizeLook, randomLook } from './shared/config.js';
import { Creator, describeLook } from './ui/creator.js';
import * as audio from './audio.js';
import { DOCS } from './ui/docs.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('masa:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('masa:' + k, JSON.stringify(v)); } catch { /* gizli sekme */ } },
};

const state = {
  nick: store.get('nick', ''),
  look: sanitizeLook(store.get('look', DEFAULT_LOOK)),
  env: store.get('env', 'kafe'),
  partner: null,
  seat: 0,
  sitting: true,
  hasOrder: false,
  sips: 0,
  stats: { online: 0, perEnv: {} },
};

const socket = io({ transports: ['websocket', 'polling'] });
let world = null;
let preview = null;

// ---------------------------------------------------------------- ekranlar
function show(id) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  if (id === 'lobby') document.body.style.overflow = '';
}

function toast(text, ms = 2600) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------------------------------------------------------------- lobi
$('#year').textContent = new Date().getFullYear();
$('#nick').value = state.nick;

function renderEnvs() {
  $('#envList').innerHTML = Object.entries(ENVIRONMENTS).map(([id, e]) => `
    <button type="button" class="env" data-env="${id}" aria-pressed="${id === state.env}">
      <span class="count" data-count="${id}">${state.stats.perEnv[id] ?? 0} kişi</span>
      <b>${e.label}</b><small>${e.blurb}</small>
    </button>`).join('');
}
renderEnvs();
$('#envList').addEventListener('click', (e) => {
  const b = e.target.closest('.env');
  if (!b) return;
  state.env = b.dataset.env;
  store.set('env', state.env);
  $$('.env').forEach((x) => x.setAttribute('aria-pressed', x === b));
});

function setLook(look) {
  state.look = sanitizeLook(look);
  store.set('look', state.look);
  $('#lookSummary').textContent = describeLook(state.look);
  preview?.setLook(state.look);
}
$('#lookSummary').textContent = describeLook(state.look);
$('#shuffleLook').addEventListener('click', () => setLook(randomLook()));

const creator = new Creator({
  screen: $('#creator'), canvas: $('#creatorCanvas'), tabs: $('#creatorTabs'), fields: $('#creatorFields'),
});
$('#openCreator').addEventListener('click', () => { show('creator'); creator.open(state.look); });
$('#creatorDone').addEventListener('click', () => { setLook(creator.look); show('lobby'); });
$('#creatorRandom').addEventListener('click', () => creator.random());
$('#creatorReset').addEventListener('click', () => creator.reset());

// three.js'i lobi ilk boyandıktan sonra yükle
import('./scene/world.js').then(({ Preview }) => {
  preview = new Preview($('#preview'));
  preview.setLook(state.look);
});

$('#joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const nick = $('#nick').value.trim().replace(/\s+/g, ' ');
  const err = $('#formError');
  if (nick.length < LIMITS.nickMin) return (err.textContent = 'Takma ad en az 2 karakter olmalı.');
  if (!$('#consent').checked) return (err.textContent = 'Devam etmek için kuralları onaylaman gerekiyor.');
  err.textContent = '';
  audio.unlock();
  state.nick = nick;
  store.set('nick', nick);
  socket.emit('join', { nick, look: state.look, env: state.env, consent: true });
});

document.addEventListener('click', (e) => { const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close(); });

// ---------------------------------------------------------------- belgeler
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]');
  if (!b) return;
  $('#docBody').innerHTML = DOCS[b.dataset.open];
  $('#dlgDoc').showModal();
});

// ---------------------------------------------------------------- eşleşme
function showMatching() {
  const e = ENVIRONMENTS[state.env];
  $('#matchTitle').textContent = 'Masanı hazırlıyoruz';
  $('#matchSub').textContent = `${e.label} ortamında karşına birinin oturmasını bekliyoruz.`;
  $('#envWaiting').textContent = state.stats.perEnv[state.env] ?? 0;
  show('matching');
}

$('#cancelMatch').addEventListener('click', () => { socket.emit('cancel'); audio.stop(); show('lobby'); });

socket.on('queued', ({ env }) => { state.env = env; showMatching(); });

socket.on('stats', (s) => {
  state.stats = s;
  $('#onlineCount').textContent = s.online;
  for (const [id, n] of Object.entries(s.perEnv)) {
    const el = document.querySelector(`[data-count="${id}"]`);
    if (el) el.textContent = `${n} kişi`;
  }
  $('#envWaiting').textContent = s.perEnv[state.env] ?? 0;
});

socket.on('fail', ({ msg }) => { $('#formError').textContent = msg; show('lobby'); });

socket.on('matched', async ({ env, seat, partner }) => {
  state.env = env; state.partner = partner; state.seat = seat;
  state.sitting = true; state.hasOrder = false; state.sips = 0;
  show('room');
  if (!world) {
    const { World } = await import('./scene/world.js');
    world = new World($('#stage'));
    world.on('move', (m) => socket.emit('move', m));
    world.on('sit', (on) => { state.sitting = on; $('#btnSit').textContent = on ? 'Kalk' : 'Otur'; });
  }
  world.load(env, { look: state.look, nick: state.nick, seat }, partner);
  const e = ENVIRONMENTS[env];
  $('#roomEnv').textContent = e.label;
  $('#roomSeat').textContent = e.seat;
  $('#partnerName').textContent = partner.nick;
  $('.room-partner').classList.toggle('bot', !!partner.bot);
  $('.room-partner').classList.remove('gone');
  $('#btnSit').textContent = 'Kalk';
  $('#log').innerHTML = '';
  renderActions();
  audio.play(env);
  sys(partner.bot
    ? `Şu an bu ortamda boş kimse yok. ${partner.nick} (yapay zekâ) sana eşlik ediyor; gerçek biri gelince masaya o oturur.`
    : `${partner.nick} masana oturdu. Selam ver.`);
  if (!matchMedia('(pointer: coarse)').matches) $('#msg').focus();
});

// ---------------------------------------------------------------- sohbet
const log = $('#log');
function line(cls, who, text) {
  const d = document.createElement('div');
  d.className = 'msg ' + cls;
  if (who) { const b = document.createElement('b'); b.textContent = who; d.append(b); }
  d.append(document.createTextNode(text));
  log.append(d);
  while (log.children.length > 120) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}
const sys = (text) => line('sys', '', text);

$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#msg').value.trim();
  if (!text) return;
  socket.emit('chat', { text });
  $('#msg').value = '';
});

let lastTyping = 0;
$('#msg').addEventListener('input', () => {
  if (Date.now() - lastTyping > 1500) { lastTyping = Date.now(); socket.emit('typing'); }
});

socket.on('chat', ({ mine, text }) => {
  if (!mine) audio.sfx('message');
  line(mine ? 'mine' : '', mine ? state.nick : state.partner?.nick, text);
  world?.say(mine ? 'me' : 'them', text);
});
socket.on('typing', () => world?.typing());
socket.on('move', (m) => world?.applyRemote(m));

// ---------------------------------------------------------------- eylemler
const ACTION_TEXT = {
  order: [(n, p) => `${n} bir ${p.toLocaleLowerCase('tr')} ısmarladı.`, (p) => `Bir ${p.toLocaleLowerCase('tr')} ısmarladın.`],
  sip: [(n) => `${n} bir yudum aldı.`, () => 'Bir yudum aldın.'],
  wave: [(n) => `${n} el salladı.`, () => 'El salladın.'],
  gull: [(n) => `${n} martıya simit attı.`, () => 'Martıya simit attın.'],
  fish: [(n) => `${n} oltayı denize salladı.`, () => 'Oltayı denize salladın.'],
  log: [(n) => `${n} ateşe bir odun attı.`, () => 'Ateşe bir odun attın.'],
  fan: [(n) => `${n} ateşi yelledi, alevler büyüdü.`, () => 'Ateşi yelledin, alevler büyüdü.'],
  marsh: [(n) => `${n} bir marshmallow kızartıyor.`, () => 'Bir marshmallow kızartıyorsun.'],
  jump: [(n) => `${n} ateşin üstünden atladı.`, () => 'Ateşin üstünden atladın.'],
  dance: [(n) => `${n} dans etmeye başladı.`, () => 'Dans etmeye başladın.'],
};

function renderActions() {
  const e = ENVIRONMENTS[state.env];
  $('#actionsList').innerHTML = e.actions.map((a) => {
    const tag = a.type === 'together' ? 'davet' : a.limited ? `<span data-sips>${LIMITS.sipsPerSession - state.sips}/${LIMITS.sipsPerSession}</span>` : '';
    return `<button class="action" data-id="${a.id}" data-type="${a.type}" ${a.id === 'sip' && !state.hasOrder ? 'disabled title="Önce bir şey ısmarla"' : ''}><span>${a.label}</span><span class="tag">${tag}</span></button>`;
  }).join('');
}

$('#actionsToggle').addEventListener('click', () => {
  const a = $('#actions');
  a.classList.toggle('open');
  $('#actionsToggle').setAttribute('aria-expanded', a.classList.contains('open'));
});

$('#actionsList').addEventListener('click', (e) => {
  const b = e.target.closest('.action');
  if (!b || b.disabled) return;
  const id = b.dataset.id;
  const def = ENVIRONMENTS[state.env].actions.find((a) => a.id === id);
  if (matchMedia('(max-width: 640px)').matches) $('#actions').classList.remove('open');
  if (def.type === 'together') { socket.emit('invite', { id }); toast('Davetin iletildi, cevap bekleniyor.'); return; }
  if (id === 'order') {
    $('#orderList').innerHTML = def.pick.map((p) => `<button data-pick="${p}">${p}</button>`).join('');
    $('#dlgOrder').showModal();
    return;
  }
  if (id === 'draw') { openDraw(); return; }
  socket.emit('action', { id });
});

$('#orderList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick]');
  if (!b) return;
  socket.emit('action', { id: 'order', pick: b.dataset.pick });
  $('#dlgOrder').close();
});

socket.on('action', ({ id, pick, mine, sips }) => {
  const who = mine ? 'me' : 'them';
  const name = mine ? 'Sen' : state.partner?.nick;
  world?.playAction(who, id, pick);
  audio.sfx(id);
  const txt = ACTION_TEXT[id];
  if (txt) sys(mine ? txt[1](pick || '') : txt[0](name, pick || ''));
  if (mine && id === 'order') { state.hasOrder = true; renderActions(); }
  if (mine && id === 'sip') { state.sips = sips; renderActions(); }
});

socket.on('warn', ({ kind, left }) => {
  if (kind === 'slow') return toast('Biraz yavaş. Mesajların arka arkaya gidiyor.');
  if (kind === 'sips') return toast('Bardağın bitti. Bu masada yeterince içtin.');
  if (kind === 'profanity') {
    $('#warnText').textContent = `Bu masada küfür ve hakarete yer yok, mesajın gönderilmedi. ${left} uyarı hakkın kaldı; sonrasında 24 saat uzaklaştırılırsın.`;
    const btn = $('#warnClose');
    let n = 10;
    btn.disabled = true; btn.textContent = `Anladım (${n})`;
    $('#dlgWarn').showModal();
    const iv = setInterval(() => {
      n -= 1;
      btn.textContent = n > 0 ? `Anladım (${n})` : 'Anladım';
      if (n <= 0) { clearInterval(iv); btn.disabled = false; }
    }, 1000);
  }
});
$('#warnClose').addEventListener('click', () => $('#dlgWarn').close());
$('#dlgWarn').addEventListener('cancel', (e) => { if ($('#warnClose').disabled) e.preventDefault(); });

socket.on('banned', ({ until }) => {
  const d = new Date(until);
  $('#bannedText').textContent = `Kuralları tekrar tekrar ihlal ettiğin için ${d.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })} tarihine kadar masalara oturamazsın.`;
  $$('dialog[open]').forEach((x) => x.close());
  $('#dlgBanned').showModal();
  $('#dlgBanned').addEventListener('cancel', (e) => e.preventDefault());
});

// ---------------------------------------------------------------- davetler
let pendingInvite = null;
socket.on('invite', ({ id, label }) => {
  pendingInvite = id;
  $('#inviteTitle').textContent = label;
  $('#inviteText').textContent = `${state.partner?.nick} seninle "${label.toLocaleLowerCase('tr')}" istiyor.`;
  $('#dlgInvite').showModal();
});
const answer = (accept) => { socket.emit('invite:answer', { id: pendingInvite, accept }); $('#dlgInvite').close(); };
$('#inviteYes').addEventListener('click', () => answer(true));
$('#inviteNo').addEventListener('click', () => answer(false));

socket.on('invite:result', ({ id, accept }) => {
  const label = ENVIRONMENTS[state.env].actions.find((a) => a.id === id)?.label;
  if (!accept) { sys(`"${label}" daveti geri çevrildi.`); return; }
  sys(`${label}.`);
  if (id === 'cheers') { world?.playAction('me', 'cheers'); world?.playAction('them', 'cheers'); audio.sfx('cheers'); }
  else world?.playAction('me', id);
});

// ---------------------------------------------------------------- tahta
const draw = { canvas: $('#drawCanvas'), color: '#f3efe6', drawing: false };
draw.ctx = draw.canvas.getContext('2d');
const CHALKS = ['#f3efe6', '#f2c14e', '#e46b5a', '#7fc4d8', '#9bd17a'];
$('#chalks').innerHTML = CHALKS.map((c, i) => `<button style="background:${c}" data-c="${c}" aria-pressed="${i === 0}"></button>`).join('');
$('#chalks').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  draw.color = b.dataset.c;
  $$('#chalks button').forEach((x) => x.setAttribute('aria-pressed', x === b));
});
function clearDraw() { draw.ctx.fillStyle = '#26302b'; draw.ctx.fillRect(0, 0, 1024, 640); }
function openDraw() { if (!draw.dirty) clearDraw(); $('#dlgDraw').showModal(); }
const pt = (e) => { const r = draw.canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1024, ((e.clientY - r.top) / r.height) * 640]; };
draw.canvas.addEventListener('pointerdown', (e) => { draw.drawing = true; draw.last = pt(e); draw.canvas.setPointerCapture(e.pointerId); });
draw.canvas.addEventListener('pointermove', (e) => {
  if (!draw.drawing) return;
  const p = pt(e);
  const g = draw.ctx;
  g.strokeStyle = draw.color; g.lineWidth = +$('#chalkSize').value; g.lineCap = 'round'; g.globalAlpha = 0.9;
  g.beginPath(); g.moveTo(...draw.last); g.lineTo(...p); g.stroke();
  draw.last = p; draw.dirty = true;
});
draw.canvas.addEventListener('pointerup', () => (draw.drawing = false));
$('#drawClear').addEventListener('click', () => { clearDraw(); draw.dirty = false; });
$('#drawClose').addEventListener('click', () => $('#dlgDraw').close());
$('#drawSend').addEventListener('click', () => {
  // ağ yükünü azaltmak için yarı çözünürlükte gönder
  const small = document.createElement('canvas'); small.width = 512; small.height = 320;
  small.getContext('2d').drawImage(draw.canvas, 0, 0, 512, 320);
  socket.emit('board', { image: small.toDataURL('image/png') });
  $('#dlgDraw').close();
});
socket.on('board', ({ image, by }) => { world?.setBoard(image); sys(`${by === state.nick ? 'Tahtaya' : by + ' tahtaya'} bir şey çizdi.`); });

// ---------------------------------------------------------------- araç çubuğu
$('#btnSit').addEventListener('click', () => world?.toggleSit());
$('#btnNext').addEventListener('click', () => { world?.stop(); socket.emit('next'); });
$('#btnLeave').addEventListener('click', () => { world?.stop(); audio.stop(); socket.emit('leave'); show('lobby'); });
$('#btnSound').setAttribute('aria-pressed', audio.isEnabled());
$('#btnSound').addEventListener('click', () => {
  audio.unlock();
  const on = !audio.isEnabled();
  audio.setEnabled(on);
  $('#btnSound').setAttribute('aria-pressed', on);
});

$('#reportReasons').innerHTML = REPORT_REASONS.map((r, i) => `<label><input type="radio" name="reason" value="${r.id}" ${i === 0 ? 'checked' : ''}/> ${r.label}</label>`).join('');
$('#btnReport').addEventListener('click', () => { $('#reportNote').value = ''; $('#dlgReport').showModal(); });
$('#reportForm').addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'ok') return;
  const reason = new FormData(e.target).get('reason');
  socket.emit('report', { reason, note: $('#reportNote').value });
});
socket.on('reported', () => toast('Bildirimin alındı. İstersen Yeni ile başka masaya geçebilirsin.', 3800));

socket.on('partner:left', ({ reason }) => {
  const n = state.partner?.nick || 'Karşındaki';
  $('.room-partner').classList.add('gone');
  if (reason === 'yield') { sys(`${n} masadan kalktı: gerçek biri geliyor.`); return; }
  sys(reason === 'next' ? `${n} başka bir masaya geçti.` : `${n} masadan kalktı.`);
  toast('Yeni birini arıyoruz…');
  setTimeout(() => { if ($('#room').classList.contains('active') && $('.room-partner').classList.contains('gone')) { world?.stop(); socket.emit('next'); } }, 2500);
});

socket.on('disconnect', () => toast('Bağlantı koptu, yeniden bağlanılıyor…', 4000));
socket.io.on('reconnect', () => { if (!$('#lobby').classList.contains('active')) { world?.stop(); show('lobby'); toast('Yeniden bağlandın. Tekrar masaya oturabilirsin.'); } });
