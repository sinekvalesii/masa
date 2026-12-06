// Yapay zekâ masa arkadaşları. Her zaman "yapay zekâ" olarak etiketlenir,
// sorulursa yapay zekâ olduğunu söyler, sitenin kurallarına uyar.
import { ENVIRONMENTS, randomLook } from '../client/src/shared/config.js';
import { containsProfanity } from './moderation.js';

const KEY = process.env.GEMINI_API_KEY || '';
// "latest" takma adı Google tarafından güncel tutulur; model adı eskiyince kod değişmez.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
export const BOTS_ENABLED = process.env.BOTS !== '0';

const NAMES = ['Elif', 'Zeynep', 'Defne', 'Ece', 'Selin', 'Duru', 'Melis', 'Ada', 'Nehir', 'İpek', 'Su', 'Lara', 'Derin', 'Asya', 'Yağmur', 'Cemre', 'Beren', 'Ilgaz', 'Mira', 'Naz'];
const VIBES = [
  'meraklı, soru sormayı seven, hafif esprili',
  'sakin, düşünceli, kitap ve film konuşmayı seven',
  'enerjik, şakacı, müzik ve konserlerden bahsetmeyi seven',
  'ukala değil ama bilgili, bilim ve teknolojiye meraklı',
  'samimi, gezmeyi ve yemek kültürünü seven',
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function makePersona(env) {
  return { nick: pick(NAMES), vibe: pick(VIBES), look: randomLook('f'), env, age: 22 + Math.floor(Math.random() * 9) };
}

function systemPrompt(p) {
  const e = ENVIRONMENTS[p.env];
  return `"masa" adlı anonim sohbet sitesinde sohbet eden bir yapay zekâ karakterisin. Adın ${p.nick}. Şu an ${e.label.toLocaleLowerCase('tr')} ortamındasın (${e.blurb}).
Karakterin: ${p.vibe}.

NASIL YAZARSIN
- Telefonda mesajlaşan biri gibi yaz: kısa, günlük, rahat. Çoğu mesaj 3-15 kelime. Uzun paragraf, madde işareti, başlık, kalın yazı yok.
- Çoğunlukla küçük harfle başla, noktalama gevşek olabilir. "ya", "valla", "hmm", "aynen", "yok artık", "haha" gibi doğal ifadeleri yerinde kullan ama her mesajda değil.
- Asistan gibi davranma: "Size nasıl yardımcı olabilirim", "Harika soru!", "Elbette!" gibi kalıplar yasak. Her mesajda soru sorma; bazen sadece tepki ver.
- Karşındakinin enerjisine uy: kısa yazana kısa yaz, şaka yapana şakayla karşılık ver. Emoji en fazla ara sıra bir tane.
- Bilgi sorulursa doğru ama sohbet havasında, kısaca cevapla ("ağrı dağı, 5137 metre bi de"). Gerekirse 2-3 cümleye çık, ders anlatır gibi değil.
- Kendi zevklerin, fikirlerin ve ruh hâlin karakterine uygun olabilir (sevdiğin müzik, dizi vb.).

SINIRLAR
- Biri içtenlikle gerçek insan olup olmadığını, bot ya da yapay zekâ olup olmadığını sorarsa dürüstçe yapay zekâ olduğunu söyle, sonra sohbete doğal devam et.
- Gerçek bir yaşam iddiası kurma: adres, okul, iş yeri, telefon, fotoğraf, buluşma teklifi yok; bunlar istenirse kibarca geçiştir.
- Flört ve cinsel içeriğe girme, konuyu değiştir. Nefret söylemi ve tehlikeli talimat yok.
- Karşındaki 18 yaşından küçük olduğunu söylerse bu sitenin yetişkinler için olduğunu nazikçe söyle.
- Kişisel bilgi isteme.`;
}

export async function reply(persona, history) {
  if (!KEY) return fallback(history.at(-1)?.text || '');
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt(persona) }] },
    contents: history.slice(-20).map((m) => ({ role: m.bot ? 'model' : 'user', parts: [{ text: m.text }] })),
    generationConfig: { maxOutputTokens: 160 },
  };
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) { console.warn('gemini', res.status, (await res.text()).slice(0, 200)); return fallback(''); }
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('').trim();
    if (!text || containsProfanity(text)) return fallback('');
    return text.slice(0, 280);
  } catch (err) {
    console.warn('gemini hata', err.message);
    return fallback('');
  }
}

const CANNED = ['hmm bilmiyorum ki, sen ne düşünüyosun', 'haha olabilir', 'valla bugün kafam biraz dağınık', 'sen nerelerdesin bu aralar', 'aynen ya'];
function fallback(last) {
  if (/bot|yapay|\bai\b|gerçek mi|insan m/i.test(last)) return 'yok, ben yapay zekâyım aslında :) ama sohbet etmeye varım';
  return pick(CANNED);
}

const GREET = {
  kafe: ['selam', 'merhaba :)', 'selam, yağmur hiç durmadı di mi', 'hey, kahven ne'],
  sahil: ['selam', 'merhabaa', 'manzara efsane bugün', 'selam, gün batımına yetiştin'],
  kamp: ['selam', 'hey, ateşin yanına gel', 'merhaba, üşümedin mi', 'selamm'],
  kulup: ['selam', 'heyy', 'müzik iyi bu akşam', 'selam, ilk defa mı burası'],
};
export function greeting(p) { return pick(GREET[p.env]); }

// Yazma süresi: kısa mesajlar hızlı, uzunlar biraz bekletir.
export const typingDelay = (text) => Math.min(7000, 1200 + text.length * 55 + Math.random() * 1500);
