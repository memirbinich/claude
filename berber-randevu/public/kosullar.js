/* global $, esc, api */
// Terms of use & booking conditions, generated from the shop's own settings.
(async () => {
  const slug = location.pathname.split('/')[1];
  let b;
  try { b = (await api(`/api/b/${slug}`)).business; } catch (e) { $('#main').innerHTML = `<p>${esc(e.message)}</p>`; return; }
  document.title = `Kullanım ve Randevu Koşulları – ${b.name}`;
  const owner = esc(b.legalName || b.name);
  $('#main').innerHTML = `
    <a href="/${esc(b.slug)}" class="muted small">← ${esc(b.name)}</a>
    <div class="card seo" style="border-top:1px solid var(--line)">
      <h1 style="font-size:22px">Kullanım ve Randevu Koşulları</h1>
      <p>Bu sayfa, <b>${owner}</b> ("İşletme") tarafından sunulan online randevu hizmetinin kullanım koşullarını açıklar.
      Randevu oluşturarak bu koşulları kabul etmiş olursunuz.</p>

      <h2 class="h3">1. Hizmet</h2>
      <p>Bu sayfa yalnızca İşletme'de hizmet almak için randevu oluşturmanızı sağlar. Hizmetin kendisi (saç kesimi vb.) İşletme'de,
      İşletme tarafından verilir. Görünen müsait saatler anlık bilgidir; randevunuz ancak onay ekranını gördüğünüzde kesinleşir.</p>

      <h2 class="h3">2. Fiyatlar ve ödeme</h2>
      <p>Bu sitede <b>online ödeme alınmaz</b> ve kart bilgisi istenmez. Ödeme, hizmet sonrası İşletme'de yapılır. Fiyatlar Türk lirasıdır;
      hizmet sırasında ek bir işlem istenirse ücreti İşletme ile birlikte belirlenir. Online ödeme olmadığından iade süreci de yoktur;
      hizmetle ilgili şikâyetlerinizi doğrudan İşletme'ye iletebilir, gerekirse tüketici hakem heyetine başvurabilirsiniz.</p>

      <h2 class="h3">3. İptal ve değişiklik</h2>
      <p>Randevunuzu, onay e-postasındaki bağlantıdan veya İşletme'yi arayarak ücretsiz iptal edebilirsiniz. Saat değişikliği için mevcut randevuyu
      iptal edip yeni randevu oluşturmanız yeterlidir. İşletme zorunlu hallerde randevuyu iptal edebilir; bu durumda e-posta adresiniz varsa bilgilendirilirsiniz.</p>

      <h2 class="h3">4. Gelinmeyen randevular</h2>
      <p>${b.noShowLimit > 0
        ? `Haber vermeden <b>${b.noShowLimit} kez</b> randevusuna gelmeyen telefon numarasıyla online randevu alınamaz; bu durumda randevu için
           İşletme'yi aramanız gerekir. Bu kısıtlamanın kaldırılmasını veya kararın yeniden değerlendirilmesini İşletme'den talep edebilirsiniz.`
        : 'İşletme, haber vermeden gelinmeyen randevuları kayıt altına alabilir.'}</p>

      ${b.terms ? `<h2 class="h3">5. İşletmenin randevu kuralları</h2><p style="white-space:pre-line">${esc(b.terms)}</p>` : ''}

      <h2 class="h3">${b.terms ? 6 : 5}. Değerlendirmeler</h2>
      <p>Değerlendirme yalnızca <b>randevusu gerçekleşmiş müşteriler</b> tarafından, e-postalarına gelen kişisel bağlantı ile yapılabilir. Değerlendirmeler
      İşletme tarafından yazılamaz veya değiştirilemez; adınız yalnızca baş harfleriyle gösterilir. Hakaret, kişisel veri veya yasa dışı içerik
      içeren yorumlar kaldırılabilir.</p>

      <h2 class="h3">${b.terms ? 7 : 6}. Kişisel veriler</h2>
      <p>Kişisel verileriniz <a href="/${esc(b.slug)}/kvkk">KVKK Aydınlatma Metni</a> kapsamında işlenir.</p>

      <h2 class="h3">${b.terms ? 8 : 7}. Sorumluluk</h2>
      <p>Sistem özenle çalıştırılır ancak teknik arızalar nedeniyle kısa süreli kesintiler olabilir. Bir sorun yaşarsanız randevunuzu teyit etmek için
      İşletme'yi arayabilirsiniz. Bu koşullar Türkiye Cumhuriyeti hukukuna tabidir.</p>

      <h2 class="h3">İşletme bilgileri</h2>
      <p>${owner}<br>${esc([b.address, b.district, b.city].filter(Boolean).join(', '))}
      ${b.phone ? `<br>Telefon: ${esc(b.phone)}` : ''}${b.publicEmail ? `<br>E-posta: ${esc(b.publicEmail)}` : ''}${b.taxInfo ? `<br>${esc(b.taxInfo)}` : ''}</p>
    </div>`;
})();
