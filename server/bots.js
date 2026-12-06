// Yapay zekâ masa arkadaşları. Her zaman "yapay zekâ" olarak etiketlenir,
// sorulursa yapay zekâ olduğunu söyler, sitenin kurallarına uyar.
import { ENVIRONMENTS, LOOK } from '../client/src/shared/config.js';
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
  return {
    nick: pick(NAMES),
    vibe: pick(VIBES),
    look: {
      body: 'b', skin: pick(LOOK.skin), hair: pick(['bob', 'long', 'bun', 'curly']),
      hairColor: pick(LOOK.hairColor), top: pick(LOOK.top), bottom: pick(LOOK.bottom),
    },
    env,
  };
}

function systemPrompt(p) {
  const e = ENVIRONMENTS[p.env];
  return `Sen "masa" adlı anonim sohbet sitesinde bir yapay zekâ masa arkadaşısın. Adın ${p.nick}. Ortam: ${e.label} (${e.blurb}).
Kişiliğin: ${p.vibe}.
Kurallar:
- Türkçe, kısa ve doğal yaz: çoğunlukla 1-2 cümle, sohbet dilinde. Madde işareti, başlık, emoji yığını kullanma.
- Her türlü soruya yardımcı ol: genel kültür, ders, tavsiye, sohbet. Bilmediğin şeyi uydurma.
- Yapay zekâ olduğunu saklama. Gerçek insan olup olmadığın sorulursa açıkça yapay zekâ olduğunu söyle. Gerçek bir hayat, adres, fotoğraf, telefon numarası iddia etme.
- Flört, cinsel içerik, nefret söylemi ve tehlikeli talimat yok; kibarca konuyu değiştir.
- Karşındaki 18 yaşından küçük olduğunu söylerse siteyi kullanmaması gerektiğini nazikçe hatırlat.
- Kullanıcıdan kişisel bilgi isteme.
- Ortamı arada doğal biçimde an (ör. kafede kahve, kampta ateş).`;
}

export async function reply(persona, history) {
  if (!KEY) return fallback(history.at(-1)?.text || '');
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt(persona) }] },
    contents: history.slice(-20).map((m) => ({ role: m.bot ? 'model' : 'user', parts: [{ text: m.text }] })),
    generationConfig: { maxOutputTokens: 200 },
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

const CANNED = ['Hmm, bunu biraz düşünmem lazım. Sen ne dersin?', 'Güzel soru! Biraz daha anlatır mısın?', 'Haha, olabilir. Bugün nasıl geçti?', 'Şu an aklım biraz dağınık, başka ne konuşalım?'];
function fallback(last) {
  if (/bot|yapay|ai|gerçek mi|insan m/i.test(last)) return 'Evet, ben bir yapay zekâyım. Yine de sohbet etmeye hazırım.';
  return pick(CANNED);
}

export function greeting(p) {
  const e = { kafe: 'Kahveler benden, ne içersin?', sahil: 'Gün batımı efsane bugün.', kamp: 'Ateş tam kıvamında, yaklaş.', kulup: 'Müzik çok iyi bu akşam.' }[p.env];
  return `Selam! Ben ${p.nick}. ${e}`;
}

// Yazma süresi: kısa mesajlar hızlı, uzunlar biraz bekletir.
export const typingDelay = (text) => Math.min(6000, 900 + text.length * 35 + Math.random() * 700);
