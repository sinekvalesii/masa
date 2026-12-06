// Sunucu ve istemcinin ortak kullandığı yapılandırma.
// Marka adı tek yerden değişir.
export const BRAND = {
  name: 'masa',
  tagline: 'Bir masaya otur. Karşına kim gelirse.',
  maker: 'selcukyus',
};

export const LIMITS = {
  nickMin: 2,
  nickMax: 16,
  messageMax: 280,
  messagesPer10s: 8,
  sipsPerSession: 5,
  reportBufferMinutes: 15,
  profanityStrikesBeforeBan: 3,
  banHours: 24,
};

// solo: yalnızca kendi karakterin yapar. together: karşı tarafın onayını ister.
export const ENVIRONMENTS = {
  kafe: {
    label: 'Kafe',
    blurb: 'Yağmurlu bir öğleden sonra, köşe masa.',
    seat: '2 kişilik masa',
    actions: [
      { id: 'order', label: 'Bir şey ısmarla', type: 'solo', pick: ['Türk kahvesi', 'Çay', 'Latte', 'Limonata', 'Cheesecake'] },
      { id: 'sip', label: 'Yudumla', type: 'solo', limited: true },
      { id: 'draw', label: 'Tahtaya çiz', type: 'solo' },
      { id: 'cheers', label: 'Kadeh tokuştur', type: 'together' },
      { id: 'wave', label: 'El salla', type: 'solo' },
    ],
  },
  sahil: {
    label: 'Sahil',
    blurb: 'Gün batımı, dalga sesi, bir de simit.',
    seat: 'Kumda iki şezlong',
    actions: [
      { id: 'order', label: 'Bir şey ısmarla', type: 'solo', pick: ['Çay', 'Ayran', 'Soğuk su', 'Mısır'] },
      { id: 'sip', label: 'Yudumla', type: 'solo', limited: true },
      { id: 'gull', label: 'Martıya simit at', type: 'solo' },
      { id: 'fish', label: 'Olta at', type: 'solo' },
      { id: 'walk', label: 'Kıyıda yürüyelim', type: 'together' },
      { id: 'wave', label: 'El salla', type: 'solo' },
    ],
  },
  kamp: {
    label: 'Kamp ateşi',
    blurb: 'Çam kokusu, çıtırdayan odun, yıldızlar.',
    seat: 'Ateş başında kütük',
    actions: [
      { id: 'log', label: 'Ateşe odun at', type: 'solo' },
      { id: 'fan', label: 'Ateşi yelle', type: 'solo' },
      { id: 'marsh', label: 'Marshmallow kızart', type: 'solo' },
      { id: 'jump', label: 'Ateşten atla', type: 'solo' },
      { id: 'stars', label: 'Yıldızlara bakalım', type: 'together' },
      { id: 'wave', label: 'El salla', type: 'solo' },
    ],
  },
  kulup: {
    label: 'Gece kulübü',
    blurb: 'Bas sesi göğsünde, ışıklar loş.',
    seat: 'Bar taburesi',
    actions: [
      { id: 'order', label: 'Bir şey ısmarla', type: 'solo', pick: ['Mocktail', 'Soda', 'Enerji içeceği', 'Su'] },
      { id: 'sip', label: 'Yudumla', type: 'solo', limited: true },
      { id: 'dance', label: 'Dans et', type: 'solo' },
      { id: 'danceTogether', label: 'Birlikte dans', type: 'together' },
      { id: 'wave', label: 'El salla', type: 'solo' },
    ],
  },
};

export const REPORT_REASONS = [
  { id: 'insult', label: 'Hakaret veya küfür' },
  { id: 'harass', label: 'Taciz / rahatsız etme' },
  { id: 'sexual', label: 'Cinsel içerik' },
  { id: 'name', label: 'Uygunsuz takma ad' },
  { id: 'spam', label: 'Spam / reklam' },
  { id: 'minor', label: '18 yaş altı olduğunu düşünüyorum' },
  { id: 'other', label: 'Diğer' },
];

// Karakter özelleştirme seçenekleri (istemci ve sunucu doğrulaması için).
export const LOOK = {
  body: ['a', 'b'], // a: daha geniş omuz, b: daha ince silüet
  skin: ['#f3d2b8', '#e7b796', '#c98e66', '#a46a44', '#6e4429'],
  hair: ['short', 'buzz', 'bob', 'long', 'bun', 'curly'],
  hairColor: ['#1d1611', '#4a2f1d', '#8a5a33', '#c9a26b', '#7a2e22', '#9aa0a6'],
  top: ['#2f3a4a', '#6b2d2d', '#3f5a3a', '#d9cbb3', '#1f1f1f', '#b5653a'],
  bottom: ['#22262e', '#3b3f47', '#5a4a3a', '#2c3e57'],
};

export const DEFAULT_LOOK = { body: 'a', skin: LOOK.skin[1], hair: 'short', hairColor: LOOK.hairColor[1], top: LOOK.top[0], bottom: LOOK.bottom[0] };

export function sanitizeLook(look = {}) {
  const pick = (key) => (LOOK[key].includes(look[key]) ? look[key] : DEFAULT_LOOK[key]);
  return { body: pick('body'), skin: pick('skin'), hair: pick('hair'), hairColor: pick('hairColor'), top: pick('top'), bottom: pick('bottom') };
}
