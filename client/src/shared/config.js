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

// --- Karakter şeması --------------------------------------------------------
// Hem editör arayüzü hem sunucu doğrulaması bu tablodan üretilir.
// type: enum (seçenek), range (kaydırıcı), color (renk), bool (aç/kapa)
export const PALETTES = {
  skin: ['#f6dcc6', '#f3d2b8', '#e7b796', '#d9a27c', '#c98e66', '#a46a44', '#865234', '#6e4429', '#4f2f1c'],
  hair: ['#120e0b', '#2b1d14', '#4a2f1d', '#6b4426', '#8a5a33', '#b07a45', '#c9a26b', '#e3c78f', '#7a2e22', '#b4472a', '#9aa0a6', '#e9e6e0', '#3a4f7a', '#8a4f8f'],
  eye: ['#3b2716', '#5a3a1f', '#7a5a2a', '#4a6a3a', '#3f6a8a', '#6a7f8f', '#2a2a2a'],
  cloth: ['#1f1f1f', '#f2efe8', '#2f3a4a', '#22262e', '#3b3f47', '#6b2d2d', '#b5653a', '#d9cbb3', '#3f5a3a', '#2c3e57', '#7a6a9a', '#c9a227', '#d97a8a', '#5a4a3a'],
};

export const LOOK_SCHEMA = {
  gender:     { tab: 'body',   label: 'Cinsiyet',     type: 'enum',  options: { f: 'Kadın', m: 'Erkek' }, def: 'f' },
  height:     { tab: 'body',   label: 'Boy',          type: 'range', min: 0.88, max: 1.1, step: 0.01, def: 1 },
  build:      { tab: 'body',   label: 'Yapı',         type: 'range', min: 0.82, max: 1.25, step: 0.01, def: 1 },
  head:       { tab: 'body',   label: 'Baş boyutu',   type: 'range', min: 0.9, max: 1.15, step: 0.01, def: 1 },
  skin:       { tab: 'body',   label: 'Ten',          type: 'color', palette: 'skin', def: '#e7b796' },

  eyes:       { tab: 'face',   label: 'Göz şekli',    type: 'enum',  options: { round: 'Yuvarlak', almond: 'Badem', sleepy: 'Uykulu', wide: 'Iri' }, def: 'almond' },
  eyeColor:   { tab: 'face',   label: 'Göz rengi',    type: 'color', palette: 'eye', def: '#5a3a1f' },
  brows:      { tab: 'face',   label: 'Kaş',          type: 'enum',  options: { thin: 'İnce', thick: 'Kalın', arched: 'Kemerli', flat: 'Düz' }, def: 'arched' },
  nose:       { tab: 'face',   label: 'Burun',        type: 'enum',  options: { small: 'Küçük', button: 'Kalkık', long: 'Uzun', wide: 'Geniş' }, def: 'small' },
  mouth:      { tab: 'face',   label: 'Ağız',         type: 'enum',  options: { smile: 'Gülümseyen', neutral: 'Düz', smirk: 'Yarım gülüş', open: 'Neşeli' }, def: 'smile' },
  lipColor:   { tab: 'face',   label: 'Dudak rengi',  type: 'color', palette: 'skin', extra: ['#b5525a', '#8a3a3a', '#d97a7a', '#7a3d33'], def: '#a5584a' },
  blush:      { tab: 'face',   label: 'Allık',        type: 'bool',  def: false },
  freckles:   { tab: 'face',   label: 'Çil',          type: 'bool',  def: false },
  facialHair: { tab: 'face',   label: 'Sakal / bıyık', type: 'enum', options: { none: 'Yok', stubble: 'Kirli sakal', mustache: 'Bıyık', goatee: 'Keçi sakal', beard: 'Sakal' }, def: 'none' },

  hair:       { tab: 'hair',   label: 'Saç modeli',   type: 'enum',  options: { bald: 'Kel', buzz: 'Kazınmış', short: 'Kısa', side: 'Yandan ayrık', mohawk: 'Mohikan', curly: 'Kıvırcık', afro: 'Afro', bob: 'Küt', long: 'Uzun', ponytail: 'At kuyruğu', bun: 'Topuz' }, def: 'long' },
  hairColor:  { tab: 'hair',   label: 'Saç rengi',    type: 'color', palette: 'hair', def: '#4a2f1d' },

  top:        { tab: 'outfit', label: 'Üst',          type: 'enum',  options: { tshirt: 'Tişört', tank: 'Atlet', shirt: 'Gömlek', sweater: 'Kazak', hoodie: 'Kapüşonlu' }, def: 'tshirt' },
  topColor:   { tab: 'outfit', label: 'Üst rengi',    type: 'color', palette: 'cloth', def: '#2f3a4a' },
  bottom:     { tab: 'outfit', label: 'Alt',          type: 'enum',  options: { pants: 'Pantolon', shorts: 'Şort', skirt: 'Etek' }, def: 'pants' },
  bottomColor:{ tab: 'outfit', label: 'Alt rengi',    type: 'color', palette: 'cloth', def: '#22262e' },
  shoeColor:  { tab: 'outfit', label: 'Ayakkabı',     type: 'color', palette: 'cloth', def: '#1f1f1f' },

  hat:        { tab: 'extra',  label: 'Şapka',        type: 'enum',  options: { none: 'Yok', beanie: 'Bere', cap: 'Kep', fedora: 'Fötr' }, def: 'none' },
  hatColor:   { tab: 'extra',  label: 'Şapka rengi',  type: 'color', palette: 'cloth', def: '#6b2d2d' },
  glasses:    { tab: 'extra',  label: 'Gözlük',       type: 'enum',  options: { none: 'Yok', round: 'Yuvarlak', square: 'Köşeli', sun: 'Güneş' }, def: 'none' },
  earrings:   { tab: 'extra',  label: 'Küpe',         type: 'bool',  def: false },
};

export const LOOK_TABS = { body: 'Beden', face: 'Yüz', hair: 'Saç', outfit: 'Kıyafet', extra: 'Aksesuar' };

export const DEFAULT_LOOK = Object.fromEntries(Object.entries(LOOK_SCHEMA).map(([k, v]) => [k, v.def]));

const HEX = /^#[0-9a-f]{6}$/i;
export function sanitizeLook(look = {}) {
  const out = {};
  for (const [k, d] of Object.entries(LOOK_SCHEMA)) {
    const v = look?.[k];
    if (d.type === 'enum') out[k] = Object.hasOwn(d.options, v) ? v : d.def;
    else if (d.type === 'range') out[k] = Number.isFinite(+v) ? Math.min(d.max, Math.max(d.min, +v)) : d.def;
    else if (d.type === 'color') out[k] = typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d.def;
    else if (d.type === 'bool') out[k] = typeof v === 'boolean' ? v : d.def;
  }
  return out;
}

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
export function randomLook(gender) {
  const g = gender || rnd(['f', 'm']);
  const f = g === 'f';
  return sanitizeLook({
    gender: g,
    height: +(f ? 0.93 + Math.random() * 0.08 : 0.97 + Math.random() * 0.1).toFixed(2),
    build: +(0.88 + Math.random() * 0.25).toFixed(2),
    head: +(0.95 + Math.random() * 0.12).toFixed(2),
    skin: rnd(PALETTES.skin), eyes: rnd(['round', 'almond', 'sleepy', 'wide']), eyeColor: rnd(PALETTES.eye),
    brows: rnd(f ? ['thin', 'arched'] : ['thick', 'flat', 'arched']), nose: rnd(['small', 'button', 'long', 'wide']),
    mouth: rnd(['smile', 'neutral', 'smirk', 'open']), lipColor: f ? rnd(['#b5525a', '#d97a7a', '#a5584a']) : '#a5584a',
    blush: f && Math.random() < 0.5, freckles: Math.random() < 0.15,
    facialHair: f ? 'none' : rnd(['none', 'none', 'stubble', 'mustache', 'goatee', 'beard']),
    hair: rnd(f ? ['bob', 'long', 'ponytail', 'bun', 'curly', 'afro', 'side'] : ['buzz', 'short', 'side', 'curly', 'mohawk', 'bald', 'afro']),
    hairColor: rnd(PALETTES.hair.slice(0, 11)),
    top: rnd(['tshirt', 'shirt', 'sweater', 'hoodie', 'tank']), topColor: rnd(PALETTES.cloth),
    bottom: f ? rnd(['pants', 'skirt', 'shorts']) : rnd(['pants', 'pants', 'shorts']), bottomColor: rnd(PALETTES.cloth), shoeColor: rnd(['#1f1f1f', '#f2efe8', '#5a4a3a']),
    hat: Math.random() < 0.2 ? rnd(['beanie', 'cap', 'fedora']) : 'none', hatColor: rnd(PALETTES.cloth),
    glasses: Math.random() < 0.2 ? rnd(['round', 'square', 'sun']) : 'none', earrings: f && Math.random() < 0.5,
  });
}
