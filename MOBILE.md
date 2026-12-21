# Functional mobil yayın planı

## Bugün çalışanlar

Web uygulaması dar ekranlarda alt gezinme, çoklu dosya seçimi destekleyen araçlar, indirme ve dosya türüne göre Web Share kullanır. Seçicide görünen kaynakları ve indirmenin nereye kaydedileceğini tarayıcı ile işletim sistemi belirler. Paylaşım, kullanıcının seçtiği başka bir uygulamaya veri aktarabilir. Functional bu işlem için sunucu kullanmaz.

## Xcode simülatör prototipi

`ios/Functional.xcodeproj` içinde iPhone hedefini seçip Run ile çalıştır. Proje kökünde önce Node 24 ve `npm ci` ile bağımlılıkları hazırla. Xcode her derlemede `ios/build-web.sh` üzerinden Vite iOS çıktısını pakete ekler. Yerel sunucu gerekmez. Uygulama kimliği `app.functional.iospreview` geçicidir.

Bu prototip SwiftUI ve WKWebView kullanır. `functional://localhost` yalnızca paketteki kaynakları okur. İndirmeler için geçici dosyayı sistem paylaşım menüsüne aktaran bir WKDownload köprüsü vardır. Cihazda kaydetme, Web Worker, WASM, kamera, ağır medya ve yaşam döngüsü doğrulamaları bekliyor. Tauri Mobile değerlendirmesi sonraki aşamada yapılacak.

Android projesi, mağaza paketleri, galeriye doğrudan kaydetme ve arka planda işlem garantisi henüz yok. Mevcut `isTauri()` kontrolü tüm Tauri ortamlarını masaüstü kabul ediyor. Mobil paketten önce bu ayrımın değiştirilmesi gerekiyor.

## Teknoloji seçimi

**Ortak Android ve iOS altyapısı için Tauri 2 Mobile** öneriyorum. Mevcut React uygulamasını, Rust bağımlılıklarını, izin modelini ve aynı sürüm sürecini koruyabiliriz. Rust giriş noktasını kütüphaneye taşımak ve iki platformda dosya köprüleri yazmak gerekecek. [Tauri ön koşulları](https://v2.tauri.app/start/prerequisites/) ve [dosya seçici belgeleri](https://v2.tauri.app/plugin/dialog/) başlangıç noktalarıdır.

| Seçenek | Kod paylaşımı ve maliyet | Karar ölçütü |
| --- | --- | --- |
| Tauri 2 Mobile | React ve Rust ortak. Android URI ve iOS dosya erişimi için Kotlin ve Swift gerekebilir. | Önce gerçek cihazda seçme, işleme, dışa aktarma ve paylaşmayı tamamla. |
| Capacitor | Aynı web çıktısı ve [hazır paylaşım eklentisi](https://capacitorjs.com/docs/apis/share). Masaüstü Tauri yanında ikinci bir köprü, bağımlılık ve derleme hattı gerekir. | Tauri eklenti maliyeti yüksek çıkarsa aynı dosya senaryosunu karşılaştır. |
| PWA | En düşük bakım maliyeti. Tarayıcı önbelleği, seçici ve paylaşım desteğiyle sınırlı. | Web dağıtımı devam eder. |

İki yerel kabuk da varsayılan olarak WebView kullanır. Kabuk değiştirmek tek başına WASM bellek sorununu çözmez.

## Ortak mimari ve işlem bütçesi

1. `src/platform.ts` içindeki seçme, kaydetme ve paylaşma işlevlerini web, masaüstü, Android ve iOS sağlayıcılarına ayır. Çalışma ortamını derleme hedefi ve yerel köprünün sunduğu yeteneklerle doğrula. İşlem motorları File ve Blob almayı sürdürsün. Büyük girdiler için dosya tanıtıcısı ve parçalı okuma kullan. Base64 kopyalarını ve dosya adlarını günlüklere yazmayı önle.
2. `src-tauri/src/main.rs` başlatmasını `lib.rs` içine taşı, mobil giriş niteliğini ve gerekli crate türlerini ekle. Masaüstü kaydetme yetkilerini koru, mobilde yalnızca kullanıcının seçtiği kaynağa izin ver. Ayrı mobil Vite modu, göreli varlık yolları ve platform yapılandırmaları oluştur. Yerel paketlerde PWA kaydını kapat. Worker, WASM, model ve lisansları çevrim dışı ilk açılışta doğrula.
3. Metin, JSON, birim, renk, QR, ZIP ve PDF düzenleme kodlarını paylaş. Canvas kodlayıcılarını çalışma anında denetle. PDF.js sayfalarını sırayla çöz, kullanılmayan bitmap ve URL kaynaklarını serbest bırak. Mevcut sınırlar üst tavandır. 24 MP bir RGBA yüzeyi tek başına yaklaşık 96 MB tutar.
4. FFmpeg.wasm için 64 MiB girdi sınırına ek olarak sanal dosya sistemi, çıktı ve çözülmüş karelerin birlikte tükettiği belleği ölç. Kısa, düşük çözünürlüklü kliplerle başlayıp iptal ve zaman aşımını dene. Gerekirse Android MediaCodec ve iOS AVFoundation ile sınırlı biçimler sun. Kodek ve dağıtım lisanslarını paket öncesinde incele.
5. HEIC için libheif Worker, büyük fotoğraf, yön ve renk doğruluğunu cihazda karşılaştır. ONNX için model yükleme, WASM başlatma, tensör belleği ve art arda işlemlerde tepe kullanımı ölç. Bellek baskısında işleri sırala, önizlemeyi küçült ve gerektiğinde işlemi açıklamayla devre dışı bırak. Yerel çözücüye geçişi ölçümlere bağla.
6. Web önbelleği işletim sistemi tarafından boşaltılabilir. İlk kullanımda ve tamamen çevrim dışı yeniden açılışta ayrı test yap. Arka plana geçişte yeni işleri durdur, dönüşte Worker durumunu doğrula. Süreç sonlandırılmışsa yeniden seçim iste. Geçici çıktıları paylaşım tamamlanınca ve sonraki açılışta temizle. Kalıcı dosya geçmişi oluşturma.

## Android

1. Android Studio, JDK, SDK, NDK ve Rust Android hedeflerini kur. Paket kimliğini doğrula. `npm run tauri -- android init` ile projeyi oluştur. Uyarlanabilir simge, tek renkli simge ve koyu/açık açılış ekranını hazırla.
2. Görsel ve video için [Photo Picker](https://developer.android.com/training/data-storage/shared/photo-picker), ses ve belgeler için [Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) bağla. Çoklu seçimi, content URI okumasını ve ACTION_CREATE_DOCUMENT ile kullanıcı seçimine kaydetmeyi uygula. Paylaşımda FileProvider ile geçici okuma izni ver. Tüm depolamaya erişim isteme. İptal ve erişim reddini ayrı göster.
3. Düşük bellekli ve güncel iki fiziksel telefonda sistem geri hareketi, üç düğmeli gezinme, klavye, TalkBack, ekran dönüşü, izin reddi, düşük disk alanı ve uygulama değişimini dene.
4. Sürüm kodunu artır, yükleme anahtarını gizli depoda tut. [İmzalı AAB](https://v2.tauri.app/distribute/google-play/) için `npm run tauri -- android build --aab` çalıştır. Play Console iç testinde gerçek mağaza kurulumunu ve yükseltmeyi doğrula. Veri güvenliği beyanı, gizlilik bağlantısı, cihaz desteği ve ekran görüntülerini tamamlayıp aşamalı yayımla.

## iOS

1. macOS üzerinde Xcode, iOS Rust hedefleri ve Apple geliştirici ekibini hazırla. Bundle ID, imzalama ve provisioning ayarlarını doğrula. `npm run tauri -- ios init` çalıştır. AppIcon ve Launch Screen kaynaklarını, güvenli alanları ve koyu temayı denetle.
2. [Fotoğraf seçici](https://developer.apple.com/documentation/photokit/selecting-photos-and-videos-in-ios) ile seçilen öğeleri al. [Belge seçici](https://developer.apple.com/documentation/uikit/uidocumentpickerviewcontroller) ile Dosyalar üzerinden içe ve dışa aktar. Geçici erişimi iş bitiminde kapat. UIActivityViewController ile paylaş. Fotoğraflar’a doğrudan ekleme sunulursa yalnızca ekleme izni ve NSPhotoLibraryAddUsageDescription kullan. Ret durumunda Dosyalar’a dışa aktarımı sun.
3. Küçük ekranlı ve çentikli fiziksel iPhone modellerinde VoiceOver, klavye, HEIC fotoğraflar, iCloud indirmesi, kilit ekranı, bellek baskısı ve yeniden açılışı dene. iPad desteği açılırsa paylaşım penceresinin konumunu da doğrula.
4. Derleme numarasını artır. [App Store dağıtım adımları](https://v2.tauri.app/distribute/app-store/) ile Xcode arşivi oluştur ve App Store Connect’e yükle. TestFlight üzerinden temiz kurulum ve yükseltme dene. Gizlilik beyanı, gerekli manifestler, ekran görüntüleri ve inceleme notlarını tamamla.

## Yayın kabulü

Her işletim sisteminde ilk açılış, uçak modu, 40 dosyalı sıra, sınırı aşan dosya, yarıda iptal, klasör seçimi, paylaşım reddi ve yeniden açılış senaryolarını kaydet. Çıktıları web örnekleriyle karşılaştır. Cihaz modeli, işletim sistemi, süre, tepe bellek ve başarısızlık türünü dosya içeriği olmadan raporla. Android ve iOS sürümlerini birbirinden bağımsız onayla.
