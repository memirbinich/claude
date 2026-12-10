/* global $, esc, api */
// Generates the KVKK (Law No. 6698) Article 10 information notice from the shop's own details.
(async () => {
  const slug = location.pathname.split('/')[1];
  let b;
  try { b = (await api(`/api/b/${slug}`)).business; } catch (e) { $('#main').innerHTML = `<p>${esc(e.message)}</p>`; return; }
  document.title = `KVKK Aydınlatma Metni – ${b.name}`;
  const owner = esc(b.legalName || b.name);
  const addr = esc([b.address, b.district, b.city].filter(Boolean).join(', '));
  const contact = [b.phone && `telefon: <b>${esc(b.phone)}</b>`, b.publicEmail && `e-posta: <b>${esc(b.publicEmail)}</b>`, addr && `adres: <b>${addr}</b>`].filter(Boolean).join(', ');
  $('#main').innerHTML = `
    <a href="/${esc(b.slug)}" class="muted small">← ${esc(b.name)}</a>
    <div class="card seo" style="border-top:1px solid var(--line)">
      <h1 style="font-size:22px">Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni</h1>
      <p>6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") m.10 uyarınca, veri sorumlusu sıfatıyla <b>${owner}</b>
      ${addr ? `(${addr})` : ''}${b.taxInfo ? `, ${esc(b.taxInfo)}` : ''} olarak online randevu sistemi üzerinden işlenen kişisel verileriniz hakkında sizi bilgilendiririz.</p>

      <h2 class="h3">1. İşlenen kişisel veriler</h2>
      <p>Ad soyad, cep telefonu numarası, e-posta adresi (isteğe bağlı), randevu notunuz (isteğe bağlı), seçtiğiniz hizmet, randevu tarihi ve saati,
      yaptığınız değerlendirme ve yorum, güvenlik amacıyla kısa süreli tutulan IP adresi bilgisi.</p>

      <h2 class="h3">2. İşleme amaçları</h2>
      <p>Randevunuzun oluşturulması, yönetilmesi ve iptali; randevu onayı, hatırlatma ve değişiklik bildirimlerinin gönderilmesi; gerektiğinde sizinle
      iletişime geçilmesi; hizmet kalitesinin ölçülmesi (değerlendirme); sistemin kötüye kullanımının ve sahte randevuların önlenmesi.</p>

      <h2 class="h3">3. Hukuki sebepler</h2>
      <p>KVKK m.5/2-c (bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması: randevu hizmeti) ve m.5/2-f (temel hak ve özgürlüklerinize zarar
      vermemek kaydıyla meşru menfaatimiz: güvenlik ve hizmet kalitesi). Size reklam/pazarlama iletisi gönderilmez.</p>

      <h2 class="h3">4. Aktarım</h2>
      <p>Verileriniz satılmaz ve pazarlama amacıyla üçüncü kişilerle paylaşılmaz. Yalnızca sistemin çalışması için gerekli hizmet sağlayıcılara
      (sunucu/barındırma ve e-posta gönderim hizmeti) bu amaçlarla sınırlı olarak aktarılabilir. Bu sağlayıcıların sunucuları yurt dışında bulunabilir;
      bu durumda aktarım KVKK m.9'daki şartlara uygun olarak yapılır. Yasal zorunluluk halinde yetkili kamu kurumlarıyla paylaşılabilir.</p>

      <h2 class="h3">5. Toplama yöntemi</h2>
      <p>Verileriniz, bu internet sayfasındaki randevu formunu doldurmanız yoluyla elektronik ortamda otomatik olarak toplanır.</p>

      <h2 class="h3">6. Saklama süresi</h2>
      <p>Randevu kayıtlarınız randevu tarihinden itibaren <b>${b.retentionMonths} ay</b> saklanır; bu sürenin sonunda kimliğinizi belirleyen bilgiler
      (ad, telefon, e-posta, not) otomatik olarak anonim hale getirilir. Değerlendirmelerde adınız yalnızca baş harfleriyle gösterilir.</p>

      <h2 class="h3">7. Haklarınız (KVKK m.11)</h2>
      <p>Kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, işleme amacını ve amacına uygun kullanılıp kullanılmadığını
      öğrenme, aktarıldığı üçüncü kişileri bilme, eksik/yanlış işlenmişse düzeltilmesini, KVKK m.7 çerçevesinde silinmesini veya yok edilmesini
      isteme, bu işlemlerin aktarılan üçüncü kişilere bildirilmesini isteme, münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhinize bir
      sonuç çıkmasına itiraz etme ve kanuna aykırı işleme nedeniyle zarara uğramanız halinde zararın giderilmesini talep etme haklarına sahipsiniz.</p>

      <h2 class="h3">8. Otomatik karar</h2>
      <p>${b.noShowLimit > 0 ? `Haber vermeden ${b.noShowLimit} kez randevusuna gelinmeyen telefon numarasıyla online randevu alınması sistem tarafından otomatik olarak
      engellenir. Bu sonuca itiraz edebilir, kısıtlamanın kaldırılmasını isteyebilirsiniz (aşağıdaki başvuru yoluyla).` : 'Hakkınızda otomatik karar verilmez.'}</p>

      <h2 class="h3">9. Başvuru</h2>
      <p>Taleplerinizi ${contact || 'işletmeye'} üzerinden, kimliğinizi doğrulayacak bilgilerle (ad soyad ve randevuda kullandığınız telefon numarası)
      iletebilirsiniz. Başvurunuz en geç 30 gün içinde ücretsiz olarak sonuçlandırılır.</p>

      <h2 class="h3">10. Çerez politikası</h2>
      <p>Bu sayfa <b>reklam, takip veya analiz çerezi kullanmaz</b>; bu yüzden çerez onayı istenmez. Kullanılanlar yalnızca şunlardır:</p>
      <ul>
        <li><b>Tema tercihi</b> (açık/koyu mod) – tarayıcınızda saklanır.</li>
        <li><b>Form bilgileri</b> – yalnızca "Bilgilerimi bu cihazda hatırla" kutusunu işaretlerseniz, ad/telefon/e-posta tarayıcınızda saklanır.</li>
        <li><b>Harita</b> – OpenStreetMap haritası siz "Haritayı göster"e basmadan yüklenmez; bastığınızda IP adresiniz OpenStreetMap Vakfı'na iletilir.
          "Bu tercihi hatırla" seçeneği yalnızca tarayıcınızda saklanır.</li>
        <li><b>İşletme paneli oturum çerezi</b> – yalnızca işletme sahibinin girişi içindir, zorunludur.</li>
      </ul>
      <p>Bu bilgileri tarayıcınızın site verilerini temizleyerek dilediğiniz zaman silebilirsiniz.</p>
      <p class="small muted">Ayrıca bkz. <a href="/${esc(b.slug)}/kosullar">Kullanım ve Randevu Koşulları</a>.</p>
    </div>`;
})();
