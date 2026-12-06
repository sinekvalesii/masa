# masa

Kayıt gerektirmeyen, anonim, 3D sohbet sitesi. Takma ad seç, görünüşünü ayarla, bir ortama gir; o an orada bekleyen gerçek biriyle aynı masada sohbet et.

Yapan: **selcukyus** (M. Selçuk)

## Özellikler

- **4 ortam:** Kafe (yağmurlu pencere, tahta), Sahil (gün batımı, dalgalar, martılar), Kamp ateşi (canlı alev, kıvılcım, yıldızlar), Gece kulübü (hareketli spotlar, ışıklı pist)
- **Karakter oluşturma ekranı:** cinsiyet, boy, yapı, baş boyutu, ten; göz şekli ve rengi, kaş, burun, ağız, dudak rengi, allık, çil, sakal/bıyık; 11 saç modeli ve serbest renk; 5 üst, 3 alt, ayakkabı; şapka, gözlük, küpe. Yüz yakın çekimi, döndürme, rastgele ve sıfırla
- **Ortam sesleri:** yağmur ve kafe uğultusu, dalga ve martı, ateş çıtırtısı ve cırcır böceği, kulüp ritmi — hepsi Web Audio ile anlık üretilir, dosya yok. Eylemlere ses geri bildirimi, aç/kapa düğmesi
- **Ortam bazlı eşleşme:** sıra, iptal, "Yeni" ile başka masaya geçiş, karşı taraf ayrılınca otomatik yeniden arama
- **Sohbet:** baş üstünde konuşma balonu, yazıyor göstergesi, sohbet geçmişi
- **Masa eylemleri:** bir şey ısmarla, yudumla (5 hak), martıya simit at, olta at, ateşe odun at, yelle, marshmallow, ateşten atla, dans
- **Ortak eylemler (onaylı davet):** kadeh tokuşturma, kıyıda yürüyüş, yıldızlara bakma, birlikte dans
- **Yapay zekâ masa arkadaşı (Gemini):** ortamda kimse yoksa 7 sn sonra her girişte farklı ad ve görünüşle bir masa arkadaşı oturur; "yapay zekâ" etiketlidir, gerçek biri gelince masayı ona bırakır. `GEMINI_API_KEY` yoksa hazır cevaplarla çalışır
- **Kafe tahtası:** çizim yap, 3D sahnedeki tahtaya as
- **Moderasyon:** Türkçe küfür filtresi (harf harf yazım ve leetspeak dahil), 10 saniyelik uyarı ekranı, 3 ihlalde 24 saat uzaklaştırma, bildir (7 kategori, son 15 dakikalık mesajlar kaydedilir), hız sınırı
- **Gizlilik:** mesajlar kalıcı tutulmaz, ham IP saklanmaz (tuzlu hash), takip çerezi yok
- **Mobil:** dokunarak yürüme, açılır eylem menüsü

## Teknoloji

| Katman | Kullanılan |
|---|---|
| Sunucu | Node.js 20+, Express 5, Socket.IO 4 |
| İstemci | Vite, Three.js (prosedürel modeller, harici asset yok) |
| Güvenlik | Helmet (CSP), hız sınırı, girdi doğrulama |

## Kurulum

```bash
npm install
npm run dev        # sunucu :3000 + arayüz :5173
```

Tarayıcıda `http://localhost:5173` adresini aç. Tek bilgisayarda test etmek için iki farklı sekme aç.

## Yayına alma (tek tık)

[![Render'a yükle](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/sinekvalesii/masa)

Butona bas, GitHub ile giriş yap, **Apply** de. `render.yaml` her şeyi ayarlar; site `https://masa-xxxx.onrender.com` adresinde yayına girer ve her `git push` sonrası kendini günceller.

Not: GitHub Pages yalnızca statik dosya sunar; eşleşme ve sohbet için Node sunucusu gerekir, bu yüzden Render kullanılıyor. Ücretsiz planda 15 dakika ziyaretçi gelmezse sunucu uyur, ilk açılış ~30 sn sürer. Docker destekleyen her yerde (Railway, Fly.io, VPS) `Dockerfile` ile de çalışır.

## Elle yayına alma

```bash
npm run build
ADMIN_KEY=gizli-anahtar npm start      # http://localhost:3000
```

Ayarlar için `.env.example` dosyasına bak. Nginx veya Cloudflare arkasında `TRUST_PROXY=1` yap; WebSocket yönlendirmesini açmayı unutma.

Bildirimler `data/reports.jsonl` dosyasına yazılır ve `/admin/reports?key=ADMIN_KEY` adresinden görülür.

## Dosya yapısı

```
server/
  index.js          eşleşme, odalar, sohbet, eylemler
  moderation.js     küfür filtresi, ban, hız sınırı, bildirimler
client/
  index.html        lobi, eşleşme, oda, modallar
  src/main.js       arayüz denetleyicisi ve soket olayları
  src/styles.css
  src/shared/config.js   ortamlar, eylemler, limitler (sunucu da kullanır)
  src/scene/world.js     sahne, kamera, girdi, eylem efektleri
  src/scene/character.js eklemli karakter + eşyalar
  src/scene/environments.js  4 ortam
  src/scene/textures.js  prosedürel dokular
data/
  profanity.txt     ek yasaklı kelimeler (her satıra bir tane)
```

## Yol haritası

- [ ] GLB karakter desteği (Mixamo iskeletli, `Character` arayüzü hazır)
- [ ] Ortam sesleri (yağmur, dalga, çıtırtı, bas)
- [ ] Yönetici paneli arayüzü
- [ ] Ban ve bildirimleri Redis/SQLite'a taşıma (çoklu sunucu)
- [ ] Gizlilik metninin hukukçuya kontrol ettirilmesi
