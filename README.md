# Ortalamam

Türk üniversite öğrencileri için **GANO** (Genel Ağırlıklı Not Ortalaması) ve **YANO** (Yarıyıl Ağırlıklı Not Ortalaması) hesaplama aracı. Tamamen tarayıcıda çalışır; sunucu, veritabanı veya üyelik yoktur.

## Özellikler

- Dönem ekleme, silme, yeniden adlandırma ve sıralama
- Ders ekleme, silme, kopyalama (kod, ad, kredi, harf notu); son satırda Enter ile yeni ders
- Dönem başına YANO ve kredi toplamı, sabit üst özet çubuğunda GANO
- Ayarlanabilir eşiklerle durum etiketi (Yüksek Onur / Onur / Başarılı / Başarısız)
- Hedef GANO hesaplayıcı
- Vize/final hesaplayıcı: ağırlıklı bileşenler, final barajı ve düzenlenebilir harf aralıklarıyla her harf için finalden gereken puan
- "Ya şöyle olsaydı?" simülasyonu (değişiklikler uygulanana kadar kaydedilmez)
- Dönemlik YANO/GANO grafiği ve not dağılımı grafiği
- Özelleştirilebilir not tablosu (standart ve artı/eksi şablonları)
- AKTS / yerel kredi etiketi seçimi
- JSON dışa/içe aktarma, sıkıştırılmış paylaşım linki, yazdırma/PDF görünümü
- Açık/koyu/sistem teması, mobil uyumlu arayüz, PWA manifesti

## Hesaplama

```
YANO = Σ(kredi × katsayı) / Σ(kredi)        (o dönemdeki dersler)
GANO = Σ(kredi × katsayı) / Σ(kredi)        (tüm dönemler, tekrar kuralı uygulanmış)
```

Ara hesaplarda yuvarlama yapılmaz; gösterilen değer iki ondalığa yuvarlanır. Hiç ortalamaya katılan ders yoksa `–` gösterilir.

Standart tablo: AA 4.00, BA 3.50, BB 3.00, CB 2.50, CC 2.00, DC 1.50, DD 1.00, FD 0.50, FF 0.00, DZ 0.00.

**Tekrar edilen dersler:** Aynı ders kodu (yoksa aynı ders adı) birden fazla dönemde geçiyorsa varsayılan olarak GANO'ya yalnızca en son dönemdeki not katılır. Ayarlardan "Tüm denemeleri say" seçilebilir. YANO her zaman o dönemin tüm derslerini kullanır.

**Ortalamaya katılmayan notlar:**

| Not | GANO'ya katılır | Tamamlanan krediye eklenir |
| --- | --- | --- |
| MU (muaf), G (geçti), P, YT (yeterli) | Hayır | Evet |
| YZ (yetersiz) | Hayır | Hayır |

**Hedef GANO:** Gelecek dönem için gereken ortalama `(hedef × (mevcut kredi + yeni kredi) − mevcut puan) / yeni kredi` ile bulunur. 4.00'ı aşıyorsa tek dönemde mümkün olmadığı ve kaç dönem tam not gerektiği; 0'ın altındaysa hedefin zaten garanti olduğu belirtilir.

**100'lük karşılık:** YÖK 4'lük–100'lük dönüşüm tablosu çevrimiçi olarak doğrulanamadığı için bilinen referans noktaları (2.00 → 53.33 … 4.00 → 100) arasında doğrusal yaklaşım kullanılır ve arayüzde "yaklaşık" olarak işaretlenir. Resmi işlemlerde YÖK'ün güncel tablosunu esas alın. Kaynak: `lib/yok-table.ts`.

## Gizlilik

Veriler yalnızca tarayıcının `localStorage` alanında (`ortalamam-data`) saklanır, hiçbir sunucuya gönderilmez. Analitik veya takip kodu yoktur. Paylaşım linki veriyi URL'nin `#` kısmında taşır; bu kısım sunucuya iletilmez.

## Yerel geliştirme

Gereksinimler: Node.js 20, pnpm 9.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Uygulama adı `lib/config.ts` içindeki `APP_NAME` sabitindedir.

## Vercel'e deploy

1. [vercel.com/new](https://vercel.com/new) adresinde GitHub'daki `ortalamam` reposunu içe aktar.
2. Ayarlar:
   - Framework Preset: **Next.js**
   - Root Directory: `./`
   - Install Command: `pnpm install`
   - Build Command: `pnpm build`
   - Output Directory: varsayılan
   - Node.js Version: **20.x** (Project Settings → General)
3. Ortam değişkeni gerekmez. İsteğe bağlı: `NEXT_PUBLIC_SITE_URL` (ör. `https://ortalamam.vercel.app`) sitemap, robots ve Open Graph adreslerinde kullanılır.
4. **Deploy**'a bas. Sonrasında `main` dalına her push otomatik production deploy, her PR otomatik preview deploy oluşturur.
5. Özel alan adı için Project Settings → Domains.

`vercel.json` bölgeyi `fra1` olarak ayarlar ve güvenlik başlıklarını (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`) ekler.

## Sorumluluk reddi

Hesaplamalar bilgilendirme amaçlıdır. Kesin sonuç için üniversitenizin öğrenci bilgi sistemini esas alın.

## Lisans

[MIT](LICENSE)
