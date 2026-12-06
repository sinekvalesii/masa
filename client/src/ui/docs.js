// Not: Bu metinler taslaktır; yayına almadan önce bir hukukçuya kontrol ettirilmelidir.
export const DOCS = {
  privacy: `
    <h2>Gizlilik ve KVKK aydınlatma metni</h2>
    <p>masa, kayıt gerektirmeyen anonim bir sohbet hizmetidir. Bu metin, hangi verinin ne kadar süreyle ve neden işlendiğini açıklar.</p>
    <h4>İşlenen veriler</h4>
    <ul>
      <li><b>Takma ad ve görünüş seçimi:</b> Yalnızca oturum boyunca, karşı tarafa göstermek için.</li>
      <li><b>Mesajlar:</b> Kalıcı olarak saklanmaz. Olası bir şikâyet için her kullanıcının son mesajları en fazla 15 dakika sunucu belleğinde tutulur.</li>
      <li><b>IP adresi:</b> Ham hâliyle saklanmaz. Kötüye kullanımı önlemek için tek yönlü, tuzlanmış bir özeti (hash) geçici olarak bellekte tutulur.</li>
    </ul>
    <h4>Bildirim yapıldığında</h4>
    <p>İki tarafın takma adı, IP özeti, bildirim sebebi ve son mesajlar moderasyon incelemesi için kaydedilir. Bu kayıtlara yalnızca site yöneticisi erişebilir.</p>
    <h4>Otomatik denetim</h4>
    <p>Mesajlar gönderilmeden önce küfür ve hakaret içeriği açısından otomatik olarak denetlenir. Tekrarlayan ihlaller geçici uzaklaştırmayla sonuçlanır.</p>
    <h4>Çerezler</h4>
    <p>Görünüş tercihlerin yalnızca kendi tarayıcında (yerel depolama) tutulur. Reklam veya takip çerezi kullanılmaz.</p>
    <h4>Haklarınız</h4>
    <p>6698 sayılı KVKK'nın 11. maddesindeki haklarınızı kullanmak için iletişim kanalından bize ulaşabilirsiniz.</p>`,
  rules: `
    <h2>Masa adabı</h2>
    <ul>
      <li>18 yaşından küçüksen burada olmamalısın.</li>
      <li>Küfür, hakaret, taciz ve cinsel içerik yasak. Filtre mesajı göndermez, üçüncüsünde 24 saat uzaklaştırılırsın.</li>
      <li>Telefon numarası, adres gibi kişisel bilgilerini paylaşma; karşı taraftan da isteme.</li>
      <li>Reklam ve spam yapma.</li>
      <li>Rahatsız olduğunda <b>Bildir</b>'e bas, ardından <b>Yeni</b> ile başka masaya geç.</li>
    </ul>`,
};
