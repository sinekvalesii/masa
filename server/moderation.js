import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { LIMITS } from '../client/src/shared/config.js';

// --- Küfür / hakaret filtresi -------------------------------------------
// Kökler normalize edilmiş metinde aranır. Liste data/profanity.txt ile genişletilebilir.
const BASE_ROOTS = [
  'amk', 'aq', 'amq', 'amına', 'amina', 'aminako', 'orospu', 'orsp', 'oruspu', 'piç', 'pic', 'yarrak', 'yarak', 'yarram',
  'sik', 'sikerim', 'siktir', 'sikik', 'sikiyim', 'göt', 'got', 'götveren', 'ibne', 'ipne', 'kahpe', 'pezevenk', 'gavat',
  'yavşak', 'yavsak', 'serefsiz', 'şerefsiz', 'dalyarak', 'amcık', 'amcik', 'kaltak', 'fahişe', 'fahise', 'puşt', 'pust',
  'oç', 'mk', 'mq',
];

// "mk", "aq", "oç", "got" gibi kısa kökler yalnızca tam kelime olarak eşleşir (aqua, mkt, gotik yanlış pozitifini önler).
const WHOLE_WORD_ONLY = new Set(['amk', 'aq', 'amq', 'mk', 'mq', 'oç', 'oc', 'got', 'göt', 'sik', 'pic', 'piç', 'pust', 'yarak']);

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };

export function normalize(text) {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[0-9@$!]/g, (c) => LEET[c] || c)
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/([a-z])\1{2,}/g, '$1') // siiiiik -> sik
    .replace(/[^a-z\s]/g, ' ');
}

function loadRoots() {
  const roots = new Set(BASE_ROOTS.map((r) => normalize(r).trim()));
  const extra = path.resolve('data/profanity.txt');
  if (fs.existsSync(extra)) {
    for (const line of fs.readFileSync(extra, 'utf8').split('\n')) if (line.trim() && !line.startsWith('#')) roots.add(normalize(line).trim());
  }
  return [...roots].filter(Boolean);
}

const ROOTS = loadRoots();
const WHOLE = new Set([...WHOLE_WORD_ONLY].map((w) => normalize(w).trim()));

export function containsProfanity(text) {
  const norm = normalize(text);
  const words = norm.split(/\s+/).filter(Boolean);
  // "s i k t i r" gibi harf harf yazımlar için tek harfli kelimeleri birleştir
  const spaced = words.filter((w) => w.length === 1).length >= 3;
  const joined = spaced ? words.join('') : '';
  for (const root of ROOTS) {
    if (WHOLE.has(root)) {
      if (words.includes(root)) return true;
    } else if (words.some((w) => w.startsWith(root)) || (spaced && root.length >= 4 && joined.includes(root))) {
      return true;
    }
  }
  return false;
}

export function isNickAllowed(nick) {
  return !containsProfanity(nick) && !/(admin|moderat|yonetici|yönetici)/i.test(nick);
}

// --- Kimlik: IP'nin tuzlu özeti, ham IP saklanmaz -----------------------
const SALT = process.env.IP_SALT || crypto.randomBytes(16).toString('hex');
export const hashIp = (ip) => crypto.createHash('sha256').update(SALT + ip).digest('hex').slice(0, 24);

// --- Ban ve uyarı sayacı -------------------------------------------------
const bans = new Map(); // ipHash -> bitiş zamanı (ms)
const strikes = new Map(); // ipHash -> { count, last }

export function isBanned(ipHash) {
  const until = bans.get(ipHash);
  if (!until) return false;
  if (Date.now() > until) { bans.delete(ipHash); return false; }
  return until;
}

export function ban(ipHash, hours = LIMITS.banHours) {
  const until = Date.now() + hours * 3600_000;
  bans.set(ipHash, until);
  return until;
}

// Küfür tespitinde çağrılır; sınır aşılırsa ban döner.
export function addStrike(ipHash) {
  const s = strikes.get(ipHash) || { count: 0, last: 0 };
  if (Date.now() - s.last > 3600_000) s.count = 0; // bir saatte sıfırlanır
  s.count += 1; s.last = Date.now();
  strikes.set(ipHash, s);
  if (s.count >= LIMITS.profanityStrikesBeforeBan) { strikes.delete(ipHash); return { banned: true, until: ban(ipHash) }; }
  return { banned: false, count: s.count, left: LIMITS.profanityStrikesBeforeBan - s.count };
}

// --- Hız sınırı ---------------------------------------------------------
export function makeRateLimiter(max, windowMs) {
  const hits = [];
  return () => {
    const now = Date.now();
    while (hits.length && now - hits[0] > windowMs) hits.shift();
    if (hits.length >= max) return false;
    hits.push(now);
    return true;
  };
}

// --- Bildirimler --------------------------------------------------------
const REPORT_FILE = path.resolve('data/reports.jsonl');
export function saveReport(report) {
  fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
  fs.appendFileSync(REPORT_FILE, JSON.stringify({ ...report, at: new Date().toISOString() }) + '\n');
}

export function readReports(limit = 200) {
  if (!fs.existsSync(REPORT_FILE)) return [];
  return fs.readFileSync(REPORT_FILE, 'utf8').trim().split('\n').filter(Boolean).slice(-limit).map((l) => JSON.parse(l)).reverse();
}
