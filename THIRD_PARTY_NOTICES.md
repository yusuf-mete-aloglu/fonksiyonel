# Üçüncü taraf lisansları

| Bileşen | Lisans |
| --- | --- |
| React, React DOM, Scheduler | MIT |
| Lucide React | ISC ve Feather’dan gelen simgeler için MIT |
| Tauri (API, CLI, Rust çekirdeği ve tauri-build) | Apache-2.0 veya MIT |
| Tauri Dialog ve File System eklentileri | Apache-2.0 veya MIT |
| Vite ve @vitejs/plugin-react | MIT |
| TypeScript | Apache-2.0 |
| @types/node, @types/react, @types/react-dom | MIT |
| libheif-js, libheif ve libde265 | LGPL-3.0 |
| ONNX Runtime Web | MIT |
| U²-NetP model ağırlıkları | Apache-2.0 |

Web ve masaüstü çalışma zamanı bağımlılıklarının lisans metinleri `public/licenses/` dizininde bulunur. Vite bu dizini web çıktısına kopyalar ve Tauri masaüstü paketine kaynak olarak ekler. Yerel paketlere ilgili Rust bağımlılıklarının lisans bildirimleri de eklenir. Bağımlılık sürümleri `package-lock.json` ve `src-tauri/Cargo.lock` dosyalarında kayıtlıdır.

Arka plan kaldırma, Xuebin Qin ve çalışma arkadaşlarının U²-NetP modelini kullanır. `public/models/u2netp.onnx`, rembg model dağıtımından alınan ONNX dosyasıdır. SHA-256 özeti `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`. [U²-Net kaynak kodu](https://github.com/xuebinqin/U-2-Net) · [Model dosyası](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx)

HEIC kod çözücüsü, libheif-js 1.23.5 paketinden alınan ve ayrı bir dosya olarak sunulan `libheif-bundle-*.mjs` modülüdür. Aynı JavaScript arayüzünü sağlayan uyumlu bir derlemeyle değiştirilebilir. Web için `dist/assets/` içindeki modülü aynı dosya adıyla değiştirin. Masaüstü için `node_modules/libheif-js/libheif-wasm/libheif-bundle.mjs` dosyasını değiştirip uygulamayı yeniden derleyin. [libheif-js kaynak ve paketleme betiği](https://github.com/catdad-experiments/libheif-js/tree/d8ec4bc3bc5bf8055975577bccbbc7e1d7313c2d) · [Emscripten derleme yapılandırması](https://github.com/catdad-experiments/libheif-emscripten/tree/v1.23.5) · [libheif kaynak kodu](https://github.com/strukturag/libheif/tree/413e2a87e6a70b3eccc3a3adc5801179dd2d9e00) · [libde265 kaynak kodu](https://github.com/strukturag/libde265/tree/v1.0.15)

## Web araçları

| Bileşen | Lisans |
| --- | --- |
| PDF-lib | MIT |
| PDF.js | Apache-2.0 |
| PDF.js CMaps | Adobe BSD 3-Clause |
| PDF.js standart yazı tipleri | Foxit ve Liberation dağıtım koşulları |
| PDF.js JBIG2 ve OpenJPEG WASM | Apache-2.0 ve ilgili üçüncü taraf lisansları |
| FFmpeg.wasm JavaScript API | MIT |
| FFmpeg.wasm tek iş parçacıklı çekirdek (`@ffmpeg/core` 0.12.10) | GPL-2.0-or-later ve bağlantılı bileşenlerin lisansları |
| CSSO, Exifr, fflate, html-minifier-terser, JsBarcode, Marked, QRCode | MIT |
| jsDiff, Terser | BSD-3-Clause ve BSD-2-Clause |
| DOMPurify | Apache-2.0 veya MPL-2.0 |
| jsQR | Apache-2.0 |
| YAML | ISC |

Web üretiminde PDF.js, fontlar, CMaps, WASM bileşenleri ve web aracı bağımlılıkları için paketlerin lisans metinleri `dist/licenses/` altına kopyalanır. FFmpeg.wasm çekirdeği ve JavaScript arayüzü için lisans metinleri [public/licenses](public/licenses) altındadır.

`@ffmpeg/core` 0.12.10 tek iş parçacıklı Emscripten çıktısı, `@ffmpeg/ffmpeg` 0.12.15 arayüzü ile kullanılır. Üretim derlemesi npm paketindeki çekirdeğin JavaScript ve WASM dosyalarını ayrı kaynaklar olarak sunar. `v12.15` etiketindeki derleme tarifi, FFmpeg `n5.1.4` kaynağı, Emscripten sürümü, çekirdek yapılandırması ve bağlantılı kütüphanelerin kaynak adreslerini kayıt altına alır. [FFmpeg.wasm yayın kaydı](https://github.com/ffmpegwasm/ffmpeg.wasm/releases/tag/v12.15) · [Bağlantılı kütüphaneler ve derleme tarifi](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/v12.15/Dockerfile) · [Derleme betikleri](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v12.15/build) · [FFmpeg n5.1.4 kaynağı](https://github.com/FFmpeg/FFmpeg/tree/n5.1.4)
