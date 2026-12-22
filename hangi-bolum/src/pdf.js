// PDF'i tarayıcının içinde okur. Dosya hiçbir yere gönderilmez. Kütüphane yalnızca dosya seçilince yüklenir.
import { satirlaraAyir, tabloyuCoz } from './rapor.js';

const EN_BUYUK = 10 * 1024 * 1024; const EN_COK_SAYFA = 40; const SURE = 30000; const EN_COK_YAZI = 300000;
export class PdfHatasi extends Error {}

/** isci: verilirse çağıran kapatır, böylece takılan dosya zorla durdurulabilir. */
export async function sayfalariAl(veri, kitaplik, isci) {
  const yukleme = kitaplik.getDocument({ data: veri, worker: isci, disableFontFace: true, enableXfa: false, verbosity: 0 });
  let yazi = 0;
  try {
    const belge = await yukleme.promise;
    if (belge.numPages > EN_COK_SAYFA) throw new PdfHatasi(`Bu dosya ${belge.numPages} sayfa. En çok ${EN_COK_SAYFA} sayfa okuyoruz.`);
    const sayfalar = [];
    for (let i = 1; i <= belge.numPages; i++) {
      const sayfa = await belge.getPage(i);
      const [a, b, c, d, e, f] = sayfa.getViewport({ scale: 1 }).transform;
      const { items } = await sayfa.getTextContent();
      yazi += items.reduce((n, x) => n + (x.str?.length ?? 0), 0);
      if (yazi > EN_COK_YAZI) throw new PdfHatasi('Bu dosyada çok fazla yazı var. Yalnızca tahlil sonucunu içeren PDF’i seç.');
      const parcalar = items.filter((x) => x.str).map(({ str, transform: t, width }) => {
        const yatik = Math.abs(a * t[0] + c * t[1]) >= Math.abs(b * t[0] + d * t[1]);
        return yatik && { s: str, x: a * t[4] + c * t[5] + e, y: b * t[4] + d * t[5] + f, w: width, h: Math.hypot(t[2], t[3]) || 10 };
      }).filter(Boolean); // Dikey yazı (filigran, kenar notu) okunmaz.
      sayfalar.push(satirlaraAyir(parcalar));
    }
    return sayfalar;
  } finally { yukleme.destroy().catch(() => {}); }
}

export async function pdfOku(dosya) {
  if (dosya.size > EN_BUYUK) throw new PdfHatasi('Dosya 10 MB’tan büyük. Yalnızca tahlil sonucunu içeren PDF’i seç.');
  const veri = new Uint8Array(await dosya.arrayBuffer());
  if (!new TextDecoder('latin1').decode(veri.subarray(0, 1024)).includes('%PDF-')) throw new PdfHatasi('Bu bir PDF dosyası değil. Fotoğraf okuyamıyoruz; değerleri elle girebilirsin.');
  let sayac; let isci;
  try {
    const kitaplik = await import('../vendor/pdfjs/pdf.min.js');
    kitaplik.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;
    isci = new kitaplik.PDFWorker();
    const sayfalar = await Promise.race([sayfalariAl(veri, kitaplik, isci), new Promise((_, r) => { sayac = setTimeout(() => r(new PdfHatasi('Dosyayı okumak çok uzun sürdü. Sonuçları kopyalayıp yapıştırmayı dene.')), SURE); })]);
    const sonuc = tabloyuCoz(sayfalar);
    if (sonuc.metin.replace(/\s/g, '').length < 30) throw new PdfHatasi('Bu PDF taranmış bir görüntü, içinde okunacak yazı yok. Değerleri elle gir.');
    return sonuc;
  } catch (x) {
    if (x instanceof PdfHatasi) throw x;
    throw new PdfHatasi(x?.name === 'PasswordException' ? 'Bu PDF şifreli. Şifresiz kaydedip tekrar seç ya da değerleri elle gir.' : 'Bu PDF’i okuyamadık. Sonuçları kopyalayıp yapıştır ya da elle gir.');
  } finally { clearTimeout(sayac); isci?.destroy(); }
}
