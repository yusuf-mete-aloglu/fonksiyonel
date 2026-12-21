<p align="center">
  <img src="src/favicon.svg" width="72" height="72" alt="Functional logo">
</p>

# Functional

Görsel, PDF, metin, kod, ses ve video işlemleri için cihazda çalışan bir web araç seti. React ve TypeScript arayüzü Vite ile statik olarak derlenir. Web kataloğu Türkçe ve İngilizce kullanılabilir. Web, masaüstü ve iOS prototipi aynı 40 araçlık kataloğu kullanır. Sekiz düzenleyici 24 işlemi gruplar. Eski işlem bağlantıları ilgili sekmeyi açar.

## Araçlar

| Kategori | Araçlar |
| --- | --- |
| Görsel | Format dönüştürme, arka plan kaldırma, sıkıştırma, boyutlandırma, kırpma, döndürme, aynalama, EXIF ve metadata gösterme, metadata temizleme, SVG ve raster dönüştürme, favicon, renk paleti, toplu görsel işleme. Uygun çıktılarda önce/sonra önizlemesi, boyut farkı, çıktı kalitesi ve çözünürlük ayarı bulunur. |
| PDF | Birleştirme, bölme, sıkıştırma, sayfa döndürme, silme ve yeniden sıralama, PDF’yi görsellere dönüştürme, görsellerden PDF, metin çıkarma ve sayfa önizleme. |
| Metin | Kelime ve karakter sayacı, metin karşılaştırma, büyük/küçük harf, yinelenen satırları kaldırma, sıralama, boşluk temizleme, Markdown önizleme. |
| Geliştirici | JSON formatlama ve doğrulama, JSON/YAML, Base64, URL kodlama, HTML/CSS/JavaScript küçültme, Regex, SHA-256/SHA-512 ve HEX/RGB/HSL. |
| Genel | QR oluşturma ve görselden okuma, barkod, güvenli şifre, ZIP oluşturma ve açma, birim dönüştürme ve dosya checksum. |
| Ses ve video | Ses dönüştürme ve kırpma, video dönüştürme, kırpma ve sıkıştırma, videodan ses, GIF ve PNG kare çıkarma. |

Katalogda anahtar sözcüklerle arama yapılabilir. Cmd+K veya Ctrl+K komut paletini açar. Favoriler, son açılan araçlar, dil ve tema aynı tarayıcıda hatırlanır.

Katalogda PDF → JPG ve JPG → PDF gibi yönlü aramalar kullanılabilir. Araçtan dönüşte arama, kategori ve kaydırma konumu oturum içinde korunur. Ortak medya panelinde en fazla 32 MiB boyutundaki uyumlu PDF ve raster görsel çıktıları başka bir araca aktarılabilir. Aktarım bellekte yapılır ve sayfa yenilendiğinde kaybolur.

Dosya paylaşabilen tarayıcılarda **Paylaş** sistem menüsünü açar. Dosyanın hangi uygulamaya aktarılacağını kullanıcı seçer. iPhone simülatör prototipini [Xcode projesi](ios/Functional.xcodeproj) ile çalıştırabilirsiniz. Mağaza paketleri henüz hazır değildir. [Mobil mimari ve yayın planı](MOBILE.md) teknoloji karşılaştırmasını, cihaz testlerini ve mağaza adımlarını kapsar.

## Yerelde çalıştırma

Node.js 24 LTS ve npm gerekir. Yerel web geliştirme Windows, macOS ve Linux’ta aynı komutları kullanır.

```sh
npm ci
npm run dev
```

Vite’ın terminalde gösterdiği yerel adresi açın. `npm run check` TypeScript denetimini çalıştırır. `npm run build` üretim dosyalarını `dist/` dizinine yazar. `npm run preview` bu çıktıyı yerel olarak sunar.

```sh
npx playwright install
npm test
```

`npm run test:smoke` Chromium testlerini çalıştırır. Playwright, `dist/test-site/` altında depo alt dizinini taklit eden ayrı bir üretim çıktısı kurar. Linux’ta tarayıcı sistem bağımlılıkları için `npx playwright install --with-deps chromium` kullanılabilir.

## Mimari

- `src/toolkit/shell/` katalog, merkezi araç kaydı, hash yönlendirmesi, tercihler ve iki dilli ortak arayüz.
- `src/toolkit/media/` görsel, PDF ve FFmpeg araçları, ortak dosya paneli, sınırlar ve iptal işlemleri. Görseller Canvas ile işlenir. PDF-lib belge yapısını düzenler, PDF.js sayfaları ve metin katmanını okur. FFmpeg.wasm bir Web Worker ve tek iş parçacıklı WebAssembly çekirdeği kullanır.
- `src/toolkit/util/` metin, geliştirici ve genel araçlar. Araca göre ayrılan bileşenler ve yardımcı kütüphaneler gerektiğinde yüklenir.
- `src/conversion/` Yerel Dönüştürücü’nün PNG, JPEG, WebP ve HEIC motoru ile yerel U²-NetP arka plan modeli. HEIC için libheif WebAssembly, arka plan modeli için ONNX Runtime Web kullanılır.
- `src/toolkit/pwa/` kurulum, çevrim dışı önbellek, güncelleme ve depolama denetimleri. `scripts/web-output.ts` üretim yollarını, site haritasını, manifesti ve önbellek listesini derleme çıktısına yazar.

Yeni bir aracı ilgili `entries.ts` kaydına benzersiz, küçük harfli bir URL kimliğiyle ekleyin. Başlıkları ve açıklamaları iki dilde tanımlayın. Aracın rotasını ilgili grubun `index.tsx` dağıtıcısına ve işlem bileşenine bağlayın. Ortak dosya paneli, giriş sınırları ve çıktı yönetimi için mevcut işlemleri örnek alın. Katalog ve statik araç sayfaları aynı kayıttan üretilir.

## Yerel Dönüştürücü biçimleri

| Kaynak | Hedefler |
| --- | --- |
| PNG | JPEG, WebP |
| JPEG (JPG, JPEG, JPE) | PNG, WebP |
| WebP | PNG, JPEG |
| HEIC (HEVC kodlamalı HEIC ve HEIF) | JPEG, PNG, WebP |

**Arka planı kaldır** seçeneği bu dört kaynak biçimiyle çalışır. Görseli ekledikten sonra seçeneği işaretleyip dönüştürün. Sonucu önizleyebilir ve saydam PNG olarak kaydedebilirsiniz. İlk kullanımda web sitesi model ve çalışma zamanı dosyalarını kendi adresinden indirir. Fotoğraf cihazda işlenir ve yüklenmez. Model belirgin bir ön planı ayırır. İnce saç tellerinde ve karmaşık arka planlarda sonuç görüntüye göre değişebilir.

Uygulama hedef kodlayıcıları çalışırken denetler. Örneğin bir WebView WebP çıktısı üretemiyorsa WebP hedef olarak görünmez. PNG ve WebP saydamlığı koruyabilir. JPEG’e dönüştürürken saydam alanlar beyaz yapılır. JPEG ve WebP için kayıplı kodlama kalitesi seçilebilir. Boyut, en-boy oranı korunarak %100, %75, %50 veya %25 olarak seçilir. Çıktıya kaynak dosyanın EXIF gibi metadata alanları kopyalanmaz. HEIC dosyasındaki ana fotoğraf dönüştürülür. Animasyonlu PNG ve WebP, HEIC görsel dizileri, GIF ve SVG desteklenmez.

Dosya başına 32 MiB, 24 megapiksel ve kenar başına 8.192 piksel sınırı vardır. Kuyrukta 40 dosya ve toplam 256 MiB, çıktı başına 64 MiB, bekleyen çıktılar için toplam 128 MiB sınırı uygulanır. Toplu iş sırasında görseller sırayla dönüştürülür. Çıktı belleği dolduğunda tamamlanan dosyaları kaydedip kuyruktan kaldırarak işleme devam edebilirsiniz.

Dosya içeriği, adları ve dönüşüm geçmişi cihazda kalır. Tarayıcı kaydı indirme olarak başlatır. Masaüstü sürümünde sistemin kaydetme penceresi açılır. Dosya listesi ve çıktılar uygulama oturumu boyunca bellekte tutulur. İndirme sayfası yalnızca siteye ait statik sürüm bilgisini okur ve kurulum dosyaları GitHub Releases üzerinden indirilir.

## Çevrim dışı kullanım ve PWA

PWA için HTTPS veya yerel güvenli adres gerekir. Geliştirme sunucusu Service Worker kaydetmez. Yerel PWA denemesinde `npm run build` ve `npm run preview` kullanın. Desteklenen tarayıcılarda **Uygulamayı kur** seçeneği veya tarayıcı menüsündeki kurulum/ana ekrana ekleme seçeneği kullanılabilir.

İlk çevrim içi açılış uygulama kabuğunu önbelleğe alır. Kategori, arama, favori ve geçmiş bundan sonra çevrim dışı açılabilir. **Bütün araçların işlem motoru yerel çalışır.** Tüm araçlar için ana sayfadan **Çevrim dışı kullanım** bağlantısını açıp **Çevrim dışı kullanıma hazırla** düğmesine basın. Yaklaşık 60 MB indirme tamamlandığında başarı mesajını bekleyin. Güncellemeden veya önbellek temizliğinden sonra tekrarlayın. Yalnızca ihtiyaç duyduğunuz kaynakları indirmek için ilgili aracı çevrim içi açıp temsilî bir işlem yapabilirsiniz. Bu işlem hangi kaynakların yükleneceğini belirler. Örneğin ilk HEIC, RemoveBG, PDF görselleştirme veya FFmpeg işlemi ek çalışma zamanı dosyalarını indirir. PDF.js farklı CMap, standart yazı tipi veya görüntü kodeği kullanan belgelerde ek kaynaklara ihtiyaç duyabilir. Masaüstü sürüm bilgisi ve GitHub Releases kurulum dosyaları internet bağlantısı gerektirir.

**Gizlilik ve depolama** sayfası uygulamanın önbellek boyutunu gösterir ve önbelleği temizleyebilir. Tarayıcı depolama sınırı veya temizliği çevrim dışı kaynakları kaldırabilir. Uygulamayı yeniden çevrim içi açmak kabuğu hazırlar. Yeni sürüm hazır olduğunda uygulama güncelleme düğmesi gösterir. Güncelleme sayfayı yeniler. Sürüm değişince önceki önbellek kaldırılır, isteğe bağlı kaynaklar yeniden gerektiğinde alınır.

## Gizlilik ve dosya sınırları

İşlem girdileri ve sonuçları çalışma belleğinde kalır. Dosya içeriği, adları ve metin sunucuya gönderilmez ya da kalıcı depolamaya yazılmaz. Tarayıcı, arayüz tercihlerini ve araç kimliklerini yerel depoda tutar. Service Worker yalnızca derleme sırasında listelenen aynı kökenli uygulama kaynaklarını önbelleğe alır. Hesap, analiz, reklam veya harici işlem API’si kullanımı yoktur. Masaüstü kurulum bağlantıları GitHub Releases üzerinden açılır.

SVG ve Markdown önizlemelerinde içerik temizlenir. ZIP, çözülmüş içerik boyutu ve dosya sayısı sınırlarına tabidir. Düzenli ifade işlemleri süre sınırı olan bir Worker’da çalışır. Şifre üreteci Web Crypto kullanır.

Yeni görsel ve PDF araçları dosya ve toplam çıktı boyutuna, görseller piksel sayısına, PDF araçları işleme göre sayfa sayısına sınır uygular. Şifreli PDF desteklenmez. PDF metin çıkarma mevcut metin katmanıyla çalışır, OCR içermez. Raster PDF sıkıştırma seçilebilir metin ve bağlantıları kaybettirebilir. Yapısal sıkıştırma görsel kaliteyi korur ve dosya boyutundaki azalma belgeye bağlıdır. Rasterden SVG'ye dönüşüm raster veriyi SVG içine gömer. Vektör izleme yapılmaz.

Ses çıktıları MP3, PCM WAV, Ogg/Vorbis ve FLAC. Video çıktıları MP4 (H.264 ve AAC) ve WebM (VP8 ve Vorbis). Çözülebilen girdiler FFmpeg derlemesine bağlıdır. Medya araçları dosya başına 64 MiB girdi ve 75 MiB çıktı sınırı uygular. Video işlemleri 600 saniye, yalnız ses işlemleri 1.800 saniye ve animasyonlu GIF çıktısı 20 saniye ile sınırlıdır. Büyük ve yüksek çözünürlüklü girdiler için işlem süresi ve bellek tüketimi artabilir. Uygulama modern Chromium tabanlı tarayıcılar, Firefox ve Safari/WebKit için derlenir. Tarayıcı motoruna, cihaz belleğine, yerel Canvas kodlayıcılarına ve PWA platform desteğine göre işlev sınırları değişebilir.

## Masaüstü indirmeleri ve sürüm durumu

Web sitesindeki **Masaüstü uygulaması** sayfası yayımlanmış Functional kurulumlarını ve sürüm numarasını GitHub Release varlıklarından oluşturulan `release.json` dosyasından gösterir. Windows ve macOS bağlantıları ayrı ayrı doğrulanır; bir platformun dosyası yoksa indirme bağlantısı gösterilmez. Yeni paketler yayımlanana kadar önceki Fonksiyonel paketleri kullanılabilir. Uygun kurulum yoksa sayfa yayın durumunu açıkça belirtir.

`v0.3.0` ve önceki Yerel Dönüştürücü paketleri eski uygulamadır. İsimleri ve varlıkları yeni kurulum adlarıyla eşleşmediği için indirme sayfasında görünmez. Yeni masaüstü paketleri `Functional-Windows-x64.exe` ve `Functional-macOS-universal.dmg` adlarıyla yayımlanır. Önceki Fonksiyonel sürümünün kurulumları da kullanılabilir. İndirme sayfası her sistem için uygun dosya bulunduğunda **EXE** veya **DMG** bağlantısını ve yayınlanan sürüm numarasını gösterir.

## Desktop downloads and release status

The website’s **Desktop app** page reads `release.json`, generated from published Functional GitHub Release assets. Windows and macOS assets are checked independently; a platform gets no download link until its installer is published. Previous Fonksiyonel installers remain available during the transition. The page reports when no matching installer exists.

`v0.3.0` and earlier Yerel Dönüştürücü packages are older apps. Their names do not match the current installer names, so the download page will not present them as Functional. New desktop packages use `Functional-Windows-x64.exe` and `Functional-macOS-universal.dmg`. Installers from the previous Fonksiyonel release remain available. When available, the page shows the published version and the matching **EXE** or **DMG** link for each system.

## GitHub Pages

1. Yetkili yayın için hedef deponun `main` dalını ve **Settings → Pages → Build and deployment → Source → GitHub Actions** ayarını kullanın.
2. **Actions → Web sitesi → Run workflow** ile yayın başlatılabilir. `main` güncellemeleri ve başarılı **Masaüstü sürümü** çalıştırmaları da iş akışını tetikler.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) Chromium testlerini ve TypeScript/üretim derlemesini geçmeden Pages çıktısını yüklemez. Dağıtım yetkileri yalnızca yayın işine verilir. Pages’in ürettiği depo yolu ve site adresi, aşağıdaki değişkenlerle derlemeye aktarılır. Kök, depo alt dizini ve özel alan adı aynı derleme yolunu kullanır. Yerel değerler [`.env.example`](.env.example) örneğine göre ayarlanabilir.

| Değişken | Kullanım |
| --- | --- |
| `PAGES_BASE_PATH` | Varsayılan `/`. Örnek depo yolu `/fonksiyonel/`. JS, Worker, WASM, model ve PWA kapsamı bu tabanı kullanır. |
| `PAGES_SITE_URL` | Tam site adresi. Canonical, Open Graph ve sitemap için kullanılır. Yerelde isteğe bağlıdır. |
| `FONK_TEST_PORT` | Uçtan uca test sunucusu portu. Varsayılan 4178. |
| `GH_TOKEN` | CI’nın masaüstü sürüm bilgisini okuması için kullanılan iş akışı kimlik bilgisi. Web bundle’ına aktarılmaz. |

SEO için her aracın `tools/<kimlik>/` altında başlığı, açıklaması ve JavaScript olmadan okunabilen bir giriş sayfası bulunur. Katalogdaki araç dolaşımı hızlı ve çevrim dışı gezinme için `#/tool/<kimlik>` kullanır. Arama motorları URL parçalarını ayrı sayfalar olarak ele almayabileceği için üretimde sitemap, canonical bağlantılar ve statik ana sayfa linkleri `tools/<kimlik>/` yollarını kullanır. `#donustur` ve `#indir` adresleri de çalışır.

İndirme sayfası uygun bir masaüstü kurulumu bulunmadığında bunu gösterir. Uygulama modeli ve tek iş parçacıklı FFmpeg aynı siteden sunulur. Çapraz kaynak izolasyonu veya özel yanıt başlığı gerekmez. [Vite Pages kılavuzu](https://vite.dev/guide/static-deploy#github-pages)

## Masaüstünde geliştirme ve paketleme

Her platformda Node.js 24 LTS, npm ve güncel Rust stable gerekir. Ardından projenin kökünde `npm ci` komutunu çalıştırın. [Tauri önkoşulları](https://v2.tauri.app/start/prerequisites/)

### Windows 10/11 x64

Visual Studio Build Tools ile **Desktop development with C++** iş yükünü ve bir Windows SDK kurun. Microsoft Edge WebView2 Runtime gerekir. Rust hedefi `x86_64-pc-windows-msvc` olmalıdır.

```powershell
npm run tauri -- dev
npm run tauri -- build --bundles nsis --target x86_64-pc-windows-msvc -- --locked
```

NSIS kurulum EXE’si `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/` altındadır. Paket mevcut kullanıcı için kurulur ve WebView2 eksikse Microsoft yükleyicisini indirir. [Tauri Windows paketleme](https://v2.tauri.app/distribute/windows-installer/)

### macOS 13.3 ve üzeri

Xcode Command Line Tools gerekir. Evrensel DMG paketi Apple Silicon ve Intel Mac’leri kapsar.

```sh
xcode-select --install
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run tauri -- dev
npm run tauri -- build --bundles dmg --target universal-apple-darwin -- --locked
```

DMG, `src-tauri/target/universal-apple-darwin/release/bundle/dmg/` altındadır. DMG’yi açıp uygulamayı **Uygulamalar** klasörüne sürükleyin. macOS paketi Apple Silicon uyumlu ad hoc imza kullanır. Apple noter onayı ve Windows dağıtım sertifikası gerektiğinde projeye ait imzalama bilgilerini CI ortamında yapılandırın. Mevcut paketler ilk açılışta işletim sistemi uyarısı gösterebilir. [Tauri macOS imzalama ve noter onayı](https://v2.tauri.app/distribute/sign/macos/) · [Tauri Windows imzalama](https://v2.tauri.app/distribute/sign/windows/)

## GitHub Release yayımlama

Sürüm artırırken `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` ve `src-tauri/Cargo.lock` içindeki proje sürümünü eşitleyin. Kilit dosyalarını npm ve Cargo ile güncelleyin. Sürüm commit’i `main` dalına ulaştıktan sonra eşleşen etiketi gönderin. Örneğin 0.2.0 için:

```sh
git tag v0.2.0
git push origin v0.2.0
```

**Masaüstü sürümü** iş akışı Windows EXE ve evrensel macOS DMG paketlerini ayrı çalıştırıcılarda derler. Her iki derleme başarılı olduğunda etiket için GitHub Release oluşturur ve dosyaları ekler. Başarılı iş akışının ardından **Web sitesi** güncel Release bağlantılarıyla tekrar yayımlanır.

Henüz yayımlanmamış bir etiketi yeniden paketlemek için **Actions → Masaüstü sürümü → Run workflow** ekranını kullanın. Var olan etiketi ve kullanılacak macOS çalıştırıcısını seçin. Derleme kaynakları belirtilen etiketten alınır.

## Yeni format ekleme

- `src/conversion/types.ts` format, ayar ve dönüştürücü sözleşmelerini tanımlar.
- `src/conversion/image-formats.ts` raster görselleri imzalarından tanır, piksel sınırlarını uygular ve animasyonları reddeder.
- `src/conversion/canvas-image.ts` cihazdaki kod çözme, boyutlandırma ve kodlamayı yapar.
- `src/conversion/heic-image.ts` HEIC dosyalarını algılar ve `heic-decoder.ts` içinde WebAssembly ile çözülen pikselleri ortak kodlayıcıya verir. Kod çözücü yalnızca bir HEIC dosyası açıldığında yüklenir.
- `src/conversion/registry.ts` format gruplarını, kaynak-hedef eşleşmelerini, hedefin ayarlarını ve kullanılabilirlik denetimlerini bir araya getirir. Yeni bir aile için algılayıcı ve motor ekleyip kayıtlarını buraya ekleyin. Arayüz hedef seçeneklerini bu kayıtlardan alır.
- `src/platform.ts` web indirmesini ve Tauri’nin yerel kaydetme penceresini yönetir.

Bağımlılık lisansları ve telif bildirimleri [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) ve [public/licenses](public/licenses) altında bulunur.
