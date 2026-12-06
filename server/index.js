import express from 'express';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import compression from 'compression';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { ENVIRONMENTS, LIMITS, REPORT_REASONS, sanitizeLook } from '../client/src/shared/config.js';
import {
  containsProfanity, isNickAllowed, hashIp, isBanned, addStrike, makeRateLimiter, saveReport, readReports,
} from './moderation.js';
import { BOTS_ENABLED, makePersona, reply as botReply, greeting, typingDelay } from './bots.js';

const BOT_WAIT_MS = Number(process.env.BOT_WAIT_MS || 7000);

const PORT = Number(process.env.PORT || 3000);
const PROD = process.env.NODE_ENV === 'production';
const ADMIN_KEY = process.env.ADMIN_KEY || '';
// Aynı IP'den iki kişinin eşleşmesini engelle (test için ALLOW_SAME_IP=1).
const STRICT_IP = PROD && process.env.ALLOW_SAME_IP !== '1';

const app = express();
app.set('trust proxy', process.env.TRUST_PROXY === '1');
app.use(compression());
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
    },
  },
}));

const VERSION = process.env.RENDER_GIT_COMMIT?.slice(0, 7) || 'dev';
app.get('/health', (_req, res) => res.json({ ok: true, version: VERSION, bots: BOTS_ENABLED, gemini: !!process.env.GEMINI_API_KEY, rooms: rooms.size, waiting: Object.values(queues).reduce((n, q) => n + q.length, 0) }));

// Basit moderasyon görünümü: /admin/reports?key=ADMIN_KEY
app.get('/admin/reports', (req, res) => {
  if (!ADMIN_KEY || req.query.key !== ADMIN_KEY) return res.status(404).end();
  res.json(readReports());
});

if (PROD) {
  const dist = path.resolve('dist');
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: PROD ? undefined : { origin: true },
  maxHttpBufferSize: 400_000, // tahta çizimi için
});

// --- Durum ---------------------------------------------------------------
const users = new Map(); // socket.id -> user
const queues = Object.fromEntries(Object.keys(ENVIRONMENTS).map((k) => [k, []]));
const rooms = new Map(); // roomId -> { env, members: [id, id], private: bool }

function broadcastStats() {
  const perEnv = Object.fromEntries(Object.keys(ENVIRONMENTS).map((k) => [k, 0]));
  let online = 0;
  for (const u of users.values()) {
    online += 1;
    if (u.env && u.state !== 'lobby') perEnv[u.env] += 1;
  }
  io.emit('stats', { online, perEnv });
}
setInterval(broadcastStats, 5000);
setInterval(() => {
  for (const env of Object.keys(queues)) {
    tryMatch(env);
    // Belirli süre bekleyen herkese yapay zekâ masa arkadaşı (zamanlayıcı kaçırsa da yakalar)
    if (!BOTS_ENABLED) continue;
    for (const id of [...queues[env]]) {
      const u = users.get(id);
      if (u && u.state === 'queue' && Date.now() - u.queuedAt >= BOT_WAIT_MS) startBotRoom(u);
    }
  }
}, 2000);

const botRoomOf = (user) => { const r = user.room && rooms.get(user.room); return r?.bot ? r : null; };

function partnerOf(user) {
  const room = user.room && rooms.get(user.room);
  if (!room || room.bot) return null;
  const otherId = room.members.find((id) => id !== user.id);
  return users.get(otherId) || null;
}

function removeFromQueue(user) {
  if (!user.env) return;
  const q = queues[user.env];
  const i = q.indexOf(user.id);
  if (i >= 0) q.splice(i, 1);
}

function leaveRoom(user, reason = 'left') {
  const room = user.room && rooms.get(user.room);
  user.room = null;
  if (!room) return;
  rooms.delete(room.id);
  for (const id of room.members) {
    const s = io.sockets.sockets.get(id);
    s?.leave(room.id);
    if (id !== user.id) {
      const other = users.get(id);
      if (other) { other.room = null; other.state = 'idle'; }
      s?.emit('partner:left', { reason });
    }
  }
}

function recentlyPaired(a, b) {
  return (a.lastPartner === b.id || b.lastPartner === a.id) && Date.now() - Math.max(a.queuedAt, b.queuedAt) < 15_000;
}

function tryMatch(env) {
  const q = queues[env];
  while (q.length >= 2) {
    const a = users.get(q.shift());
    // Aynı IP ile kendi kendine eşleşmeyi ve az önce ayrıldığı kişiyle tekrar eşleşmeyi engelle.
    const idx = q.findIndex((id) => {
      const b = users.get(id);
      return b && !(STRICT_IP && b.ipHash === a.ipHash) && !recentlyPaired(a, b);
    });
    if (!a) continue;
    if (idx < 0) { q.unshift(a.id); break; }
    const b = users.get(q.splice(idx, 1)[0]);
    const id = crypto.randomUUID();
    rooms.set(id, { id, env, members: [a.id, b.id] });
    [a, b].forEach((u, seat) => {
      u.room = id; u.state = 'room'; u.sips = 0; u.lastPartner = (seat === 0 ? b : a).id;
      const s = io.sockets.sockets.get(u.id);
      s.join(id);
      const p = seat === 0 ? b : a;
      s.emit('matched', { env, seat, partner: { nick: p.nick, look: p.look, seat: 1 - seat } });
    });
  }
}

function enqueue(user) {
  removeFromQueue(user);
  user.state = 'queue';
  user.queuedAt = Date.now();
  queues[user.env].push(user.id);
  io.sockets.sockets.get(user.id)?.emit('queued', { env: user.env });
  // Gerçek kişi her zaman önceliklidir: bu ortamda yapay zekâyla oturan biri varsa o masaya geçer.
  if (queues[user.env].length === 1) {
    for (const room of rooms.values()) {
      if (!room.bot || room.env !== user.env) continue;
      const human = users.get(room.members[0]);
      if (!human || (STRICT_IP && human.ipHash === user.ipHash)) continue;
      endBotRoom(room, 'yield');
      queues[user.env].push(human.id);
      break;
    }
  }
  tryMatch(user.env);
  scheduleBot(user);
  broadcastStats();
}

// --- Yapay zekâ masa arkadaşı ------------------------------------------------
function scheduleBot(user) {
  if (!BOTS_ENABLED) return;
  clearTimeout(user.botTimer);
  const since = user.queuedAt;
  user.botTimer = setTimeout(() => {
    if (user.state !== 'queue' || user.queuedAt !== since || !users.has(user.id)) return;
    try { startBotRoom(user); } catch (err) { console.error('bot başlatılamadı', err); }
  }, BOT_WAIT_MS);
}

function startBotRoom(user) {
  removeFromQueue(user);
  const persona = makePersona(user.env);
  const id = crypto.randomUUID();
  const room = { id, env: user.env, members: [user.id], bot: persona, history: [], busy: false };
  rooms.set(id, room);
  user.room = id; user.state = 'room'; user.sips = 0;
  const s = io.sockets.sockets.get(user.id);
  s?.join(id);
  s?.emit('matched', { env: user.env, seat: 0, partner: { nick: persona.nick, look: persona.look, seat: 1, bot: true } });
  setTimeout(() => botSay(room, greeting(persona)), 1800);
  const order = ENVIRONMENTS[user.env].actions.find((a) => a.id === 'order');
  if (order) setTimeout(() => rooms.has(id) && s?.emit('action', { id: 'order', pick: order.pick[Math.floor(Math.random() * order.pick.length)], mine: false }), 5000);
  broadcastStats();
}

function botSay(room, text) {
  if (!rooms.has(room.id)) return;
  room.history.push({ bot: true, text });
  io.to(room.id).emit('chat', { mine: false, text, at: Date.now() });
}

async function botRespond(room) {
  if (room.busy) { room.again = true; return; }
  room.busy = true;
  const s = io.sockets.sockets.get(room.members[0]);
  setTimeout(() => s?.emit('typing'), 400);
  const text = await botReply(room.bot, room.history);
  const wait = typingDelay(text);
  const iv = setInterval(() => s?.emit('typing'), 2000);
  setTimeout(() => {
    clearInterval(iv);
    botSay(room, text);
    room.busy = false;
    if (room.again) { room.again = false; botRespond(room); }
  }, wait);
}

function endBotRoom(room, reason) {
  rooms.delete(room.id);
  const human = users.get(room.members[0]);
  if (!human) return;
  const s = io.sockets.sockets.get(human.id);
  s?.leave(room.id);
  human.room = null; human.state = 'queue'; human.queuedAt = Date.now();
  s?.emit('partner:left', { reason });
}

function pushHistory(user, text) {
  const cutoff = Date.now() - LIMITS.reportBufferMinutes * 60_000;
  user.history.push({ text, at: Date.now() });
  user.history = user.history.filter((m) => m.at > cutoff).slice(-30);
}

// --- Bağlantı ------------------------------------------------------------
io.on('connection', (socket) => {
  const ip = socket.handshake.headers['x-forwarded-for']?.split(',')[0].trim() || socket.handshake.address;
  const ipHash = hashIp(ip);
  const bannedUntil = isBanned(ipHash);
  if (bannedUntil) { socket.emit('banned', { until: bannedUntil }); socket.disconnect(true); return; }

  const user = {
    id: socket.id, ipHash, nick: null, look: null, env: null, room: null, state: 'lobby',
    history: [], sips: 0, lastPartner: null,
    chatLimit: makeRateLimiter(LIMITS.messagesPer10s, 10_000),
    eventLimit: makeRateLimiter(40, 1_000),
  };
  users.set(socket.id, user);
  broadcastStats();

  const guard = (fn) => (...args) => { if (user.eventLimit()) fn(...args); };
  const fail = (msg) => socket.emit('fail', { msg });

  socket.on('join', guard((payload = {}) => {
    const nick = String(payload.nick || '').trim().replace(/\s+/g, ' ');
    if (!payload.consent) return fail('Devam etmek için gizlilik metnini onaylaman gerekiyor.');
    if (nick.length < LIMITS.nickMin || nick.length > LIMITS.nickMax) return fail(`Takma ad ${LIMITS.nickMin}-${LIMITS.nickMax} karakter olmalı.`);
    if (!isNickAllowed(nick)) return fail('Bu takma adı kullanamazsın.');
    if (!ENVIRONMENTS[payload.env]) return fail('Geçersiz ortam.');
    if (user.room) leaveRoom(user);
    user.nick = nick;
    user.look = sanitizeLook(payload.look);
    user.env = payload.env;
    enqueue(user);
  }));

  socket.on('cancel', guard(() => { removeFromQueue(user); user.state = 'lobby'; broadcastStats(); }));

  socket.on('next', guard(() => {
    if (!user.nick) return;
    leaveRoom(user, 'next');
    enqueue(user);
  }));

  socket.on('switchEnv', guard(({ env } = {}) => {
    if (!user.nick || !ENVIRONMENTS[env]) return;
    leaveRoom(user, 'left');
    removeFromQueue(user);
    user.env = env;
    enqueue(user);
  }));

  socket.on('leave', guard(() => {
    leaveRoom(user);
    removeFromQueue(user);
    user.state = 'lobby';
    broadcastStats();
  }));

  socket.on('chat', guard(({ text } = {}) => {
    const p = partnerOf(user);
    const botRoom = botRoomOf(user);
    if (!p && !botRoom) return;
    const clean = String(text || '').replace(/[\u0000-\u001f​-‏]/g, '').trim().slice(0, LIMITS.messageMax);
    if (!clean) return;
    if (!user.chatLimit()) return socket.emit('warn', { kind: 'slow' });
    if (containsProfanity(clean)) {
      const r = addStrike(ipHash);
      if (r.banned) {
        socket.emit('banned', { until: r.until });
        leaveRoom(user, 'left');
        socket.disconnect(true);
      } else {
        socket.emit('warn', { kind: 'profanity', left: r.left });
      }
      return;
    }
    pushHistory(user, clean);
    const at = Date.now();
    socket.emit('chat', { mine: true, text: clean, at });
    if (botRoom) { botRoom.history.push({ bot: false, text: clean }); botRespond(botRoom); return; }
    io.sockets.sockets.get(p.id)?.emit('chat', { mine: false, text: clean, at });
  }));

  socket.on('typing', guard(() => {
    const p = partnerOf(user);
    if (p) io.sockets.sockets.get(p.id)?.emit('typing');
  }));

  socket.on('move', guard((m = {}) => {
    const p = partnerOf(user);
    if (!p) return;
    const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
    io.sockets.sockets.get(p.id)?.volatile.emit('move', {
      x: num(m.x, 30), z: num(m.z, 30), ry: num(m.ry, 10), sit: !!m.sit, walk: !!m.walk,
    });
  }));

  socket.on('action', guard(({ id, pick } = {}) => {
    const p = partnerOf(user);
    if (!p && !botRoomOf(user)) return;
    const def = ENVIRONMENTS[user.env].actions.find((a) => a.id === id && a.type === 'solo');
    if (!def) return;
    if (def.limited) {
      if (user.sips >= LIMITS.sipsPerSession) return socket.emit('warn', { kind: 'sips' });
      user.sips += 1;
    }
    const safePick = def.pick?.includes(pick) ? pick : undefined;
    const payload = { id, pick: safePick, sips: user.sips };
    socket.emit('action', { ...payload, mine: true });
    if (p) io.sockets.sockets.get(p.id)?.emit('action', { ...payload, mine: false });
  }));

  socket.on('invite', guard(({ id } = {}) => {
    const p = partnerOf(user);
    const botRoom = botRoomOf(user);
    if (!p && !botRoom) return;
    const def = ENVIRONMENTS[user.env].actions.find((a) => a.id === id && a.type === 'together');
    if (!def) return;
    if (botRoom) { setTimeout(() => rooms.has(botRoom.id) && socket.emit('invite:result', { id, accept: true }), 1500); return; }
    user.pendingInvite = id;
    io.sockets.sockets.get(p.id)?.emit('invite', { id, label: def.label });
  }));

  socket.on('invite:answer', guard(({ id, accept } = {}) => {
    const p = partnerOf(user);
    if (!p || p.pendingInvite !== id) return;
    p.pendingInvite = null;
    const result = { id, accept: !!accept };
    io.to(user.room).emit('invite:result', result);
  }));

  socket.on('board', guard(({ image } = {}) => {
    if ((!partnerOf(user) && !botRoomOf(user)) || user.env !== 'kafe') return;
    if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,') || image.length > 350_000) return;
    io.to(user.room).emit('board', { image, by: user.nick });
  }));

  socket.on('report', guard(({ reason, note } = {}) => {
    const botRoom = botRoomOf(user);
    const p = botRoom ? { nick: botRoom.bot.nick + ' (yapay zekâ)', ipHash: '-', history: botRoom.history.filter((m) => m.bot).slice(-10) }
      : partnerOf(user) || (user.lastPartner && users.get(user.lastPartner));
    if (!p || !REPORT_REASONS.some((r) => r.id === reason)) return;
    saveReport({
      reason,
      note: String(note || '').slice(0, 300),
      reporter: { nick: user.nick, ip: user.ipHash, last: user.history },
      reported: { nick: p.nick, ip: p.ipHash, last: p.history },
      env: user.env,
    });
    socket.emit('reported');
  }));

  socket.on('disconnect', () => {
    leaveRoom(user, 'left');
    removeFromQueue(user);
    users.delete(socket.id);
    broadcastStats();
  });
});

server.listen(PORT, () => console.log(`masa → http://localhost:${PORT}${PROD ? '' : ' (API; arayüz için vite: http://localhost:5173)'}`));
