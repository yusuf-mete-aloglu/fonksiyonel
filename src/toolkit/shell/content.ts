export type Language = 'tr' | 'en';
export type Copy = readonly [tr: string, en: string];

export function t(lang: Language, pair: Copy): string {
  return pair[lang === 'tr' ? 0 : 1];
}

export const categoryNames = {
  image: ['Görsel', 'Image'],
  pdf: ['PDF', 'PDF'],
  media: ['Ses ve video', 'Audio & video'],
  text: ['Metin', 'Text'],
  dev: ['Geliştirici', 'Developer'],
  utility: ['Genel', 'Utilities'],
} as const;

export type Category = keyof typeof categoryNames;
export type Entry = readonly [id: string, tr: string, en: string, category: Category, descriptionTr?: string, descriptionEn?: string];

const details: Record<string, readonly [descriptionTr: string, descriptionEn: string, keywords: string]> = {
  'image-convert': ['PNG, JPEG, WebP ve HEIC dosyalarını dönüştür.', 'Convert PNG, JPEG, WebP, and HEIC files.', 'jpg format resim fotoğraf photo picture'],
  'remove-bg': ['Arka planı temizle ve saydam PNG kaydet.', 'Remove the background and export a transparent PNG.', 'removebg erase cutout şeffaf sil ayır onnx'],
  'image-compress': ['Kaliteyi ayarlayarak dosya boyutunu küçült.', 'Adjust quality to reduce image file size.', 'optimise optimize küçültme kb kalite'],
  'image-resize': ['Görselin çözünürlüğünü piksel cinsinden ayarla.', 'Adjust an image’s resolution in pixels.', 'ölçek boyut küçült büyüt width height scale'],
  'image-crop': ['Görselin seçtiğin bölümünü dışa aktar.', 'Export the selected part of an image.', 'kes cut trim'],
  'image-rotate': ['Görseli seçtiğin açıda döndür.', 'Rotate an image by a chosen angle.', 'çevir orientation angle'],
  'image-flip': ['Görseli yatay veya dikey olarak aynala.', 'Mirror an image horizontally or vertically.', 'çevir mirror reflect'],
  'image-metadata': ['Görseldeki EXIF ve diğer metadata bilgilerini incele.', 'Inspect EXIF and other image metadata.', 'konum location camera kamera etiket tag gps'],
  'image-strip': ['Dosyadaki metadata bilgilerini kaldır.', 'Strip metadata from an image file.', 'exif konum location güvenlik privacy'],
  'image-svg': ['SVG ve raster biçimleri arasında dönüştür.', 'Convert between SVG and raster formats.', 'vector vektör png jpg jpeg'],
  'image-favicon': ['Bir görselden site simgesi oluştur.', 'Generate a website icon from an image.', 'ico icon pwa site'],
  'image-palette': ['Görselde öne çıkan renkleri çıkar.', 'Extract the dominant colors in an image.', 'color renk hex tasarım design'],
  'image-batch': ['Birden fazla görsele aynı ayarları uygula.', 'Apply the same settings to a batch of images.', 'çoklu topluca export'],
  'pdf-merge': ['Birden fazla PDF dosyasını tek belgede birleştir.', 'Combine multiple PDF files into one document.', 'combine join concat birleştirme'],
  'pdf-split': ['Belirlediğin PDF sayfalarını ayrı dosyalara böl.', 'Split selected PDF pages into separate files.', 'extract ayır parçala'],
  'pdf-compress': ['PDF dosyasının boyutunu azalt.', 'Reduce the size of a PDF file.', 'optimise optimize küçültme'],
  'pdf-rotate': ['PDF sayfalarını istediğin yöne döndür.', 'Rotate selected pages in a PDF.', 'orientation yön çevir'],
  'pdf-delete': ['Seçtiğin sayfaları PDF belgesinden kaldır.', 'Remove selected pages from a PDF.', 'remove sil çıkar'],
  'pdf-reorder': ['PDF sayfalarını yeni bir sıraya diz.', 'Put PDF pages in a different order.', 'organize düzenle sıralama'],
  'pdf-images': ['PDF sayfalarını görsel olarak kaydet.', 'Export PDF pages as images.', 'png jpeg dönüştür raster'],
  'pdf-from-images': ['Görselleri tek bir PDF belgesinde topla.', 'Create a PDF from a set of images.', 'jpg jpeg png belge convert'],
  'pdf-text': ['Metin katmanı olan sayfalardan metni çıkar.', 'Extract the text layer from PDF pages.', 'copy selection yazı kopyala'],
  'pdf-preview': ['PDF sayfalarını tarayıcında görüntüle.', 'View PDF pages in your browser.', 'read oku okuyucu belge reader'],
  'audio-convert': ['Ses dosyasını seçtiğin biçimde dışa aktar.', 'Export an audio file in a different format.', 'mp3 wav ogg flac aac'],
  'audio-trim': ['Ses kaydının belirli bir zaman aralığını ayır.', 'Export a selected time range from an audio file.', 'kes crop mp3 trim'],
  'video-convert': ['Videoyu desteklenen bir biçimde yeniden kodla.', 'Encode a video in a supported format.', 'mp4 webm codec'],
  'video-trim': ['Videonun istediğin zaman aralığını kaydet.', 'Save a selected time range from a video.', 'cut kes crop mp4'],
  'video-compress': ['Kaliteyi ve çözünürlüğü ayarlayarak videonun boyutunu küçült.', 'Adjust quality and resolution to reduce video file size.', 'optimize mp4 webm bitrate'],
  'video-audio': ['Bir videonun ses parçasını ayrı kaydet.', 'Save a video’s audio track as a separate file.', 'extract mp3 audio sound ses'],
  'video-gif': ['Videodaki kısa bir bölümü hareketli GIF yap.', 'Turn a short video segment into an animated GIF.', 'animated clip kesit'],
  'video-frame': ['Videonun seçilen anındaki kareyi görsel olarak kaydet.', 'Save a still image from a chosen point in a video.', 'screenshot jpg png thumbnail'],
  'word-counter': ['Kelime, karakter ve satır sayılarını gör.', 'Count words, characters, and lines.', 'harf length uzunluk'],
  'text-diff': ['İki metin arasındaki eklemeleri ve silmeleri bul.', 'Find additions and deletions between two texts.', 'compare fark değişiklik'],
  'text-case': ['Büyük ve küçük harf düzenini değiştir.', 'Change the capitalization of text.', 'uppercase lowercase title capital caps'],
  'unique-lines': ['Yinelenen satırları ayıklayıp ilk kopyayı koru.', 'Remove duplicate lines while keeping the first copy.', 'deduplicate tekrar duplicate'],
  'sort-lines': ['Satırları seçtiğin sırada diz.', 'Arrange lines in the order you choose.', 'sort alphabetic alfabetik sıra'],
  'trim-text': ['Fazla boşlukları ve boş satırları ayıkla.', 'Remove extra spaces and blank lines.', 'trim whitespace clean'],
  'markdown-preview': ['Markdown metninin biçimlendirilmiş görünümünü incele.', 'Preview formatted Markdown text.', 'md render'],
  'lorem-ipsum': ['Taslaklar için örnek metin üret.', 'Generate sample text for drafts.', 'dummy lorem placeholder örnek'],
  'json-format': ['JSON girintisini düzenle ve sözdizimini doğrula.', 'Indent JSON and validate its syntax.', 'prettify validate syntax beautify'],
  'json-yaml': ['JSON ile YAML arasında çift yönlü dönüşüm yap.', 'Convert between JSON and YAML both ways.', 'yml convert'],
  base64: ['Metni Base64’e kodla veya çöz.', 'Encode and decode Base64 text.', 'b64 utf8 encode decode'],
  'url-encoding': ['URL bileşenlerindeki kaçış karakterlerini kodla veya çöz.', 'Encode and decode escaped characters in URL components.', 'uri yüzde percent link'],
  'html-minify': ['HTML kodunu sıkıştır.', 'Minify HTML source.', 'minify compress küçült'],
  'css-minify': ['CSS kodunu sıkıştır.', 'Minify CSS source.', 'minify compress küçült'],
  'js-minify': ['JavaScript kodunu küçült ve sıkıştır.', 'Minify JavaScript source.', 'minify compress küçült terser'],
  'regex-test': ['Düzenli ifadenin metindeki eşleşmelerini incele.', 'Inspect a regular expression’s matches within text.', 'regexp regular expression düzenli ifade pattern'],
  uuid: ['Rastgele UUID değerleri üret.', 'Generate random UUID values.', 'guid identifier benzersiz kimlik'],
  timestamp: ['Unix zaman damgasını tarih ve saate dönüştür.', 'Convert a Unix timestamp to a date and time.', 'epoch unix milliseconds tarih saat'],
  hash: ['Metnin SHA-256 veya SHA-512 özetini hesapla.', 'Calculate a SHA-256 or SHA-512 digest of text.', 'sha256 sha512 digest'],
  'color-convert': ['Renkleri HEX, RGB ve HSL biçimleri arasında dönüştür.', 'Convert colors between HEX, RGB, and HSL.', 'renk palet color colour'],
  'css-gradient': ['Renk geçişini önizle ve CSS kodunu kopyala.', 'Preview a color gradient and copy its CSS.', 'linear radial renk geçiş'],
  'box-shadow': ['Gölgeyi önizle ve CSS kodunu kopyala.', 'Preview a box shadow and copy its CSS.', 'shadow gölge'],
  'jwt-view': ['Bir JWT’nin başlık ve yük alanlarını yerel olarak oku.', 'Read a JWT’s header and payload locally.', 'jwt token decode payload header'],
  'qr-create': ['Metinden veya bağlantıdan indirilebilir QR kod üret.', 'Create a downloadable QR code from text or a link.', 'qrcode karekod barkod link'],
  'qr-read': ['Görüntü dosyasındaki QR kodu çöz.', 'Decode a QR code from an image file.', 'qrcode karekod scan tara'],
  barcode: ['Yazdırılabilir bir barkod oluştur.', 'Generate a printable barcode.', 'barkod ean upc code128'],
  password: ['Kriptografik rastgelelikle parola üret.', 'Generate passwords with cryptographic randomness.', 'passphrase şifre parola random'],
  'zip-create': ['Dosyaları tek ZIP arşivinde paketle.', 'Pack files into a single ZIP archive.', 'compress sıkıştır arşiv'],
  'zip-open': ['ZIP arşivinin içeriğini aç ve indir.', 'Extract and download files from a ZIP archive.', 'unzip extract arşiv'],
  'unit-converter': ['Farklı ölçü birimleri arasında değer dönüştür.', 'Convert values between units of measurement.', 'measure weight length temperature ölçü ağırlık sıcaklık'],
  checksum: ['Dosyanın SHA-256 veya SHA-512 özetini hesapla.', 'Calculate a file’s SHA-256 or SHA-512 digest.', 'sha256 sha512 hash bütünlük'],
};

export type Tool = {
  id: string;
  name: Copy;
  category: Category;
  group: 'media' | 'util' | 'legacy';
  description: Copy;
  keywords?: string;
};

const categoryDescriptions: Record<Category, Copy> = {
  image: ['Görselleri tarayıcında işle ve dışa aktar.', 'Process and export images in your browser.'],
  pdf: ['PDF dosyalarını cihazında işle.', 'Process PDF files on your device.'],
  text: ['Metni tarayıcında işle ve sonucu kopyala.', 'Process text in your browser and copy the result.'],
  dev: ['Girdileri cihazında işle ve sonucu incele.', 'Process input and inspect the result on your device.'],
  utility: ['Girdileri cihazında işle ve sonucu al.', 'Process input and retrieve the result on your device.'],
  media: ['Medya dosyanı tarayıcının desteklediği biçimlerde işle.', 'Process media using the formats supported by your browser.'],
};

export function createTool([id, tr, en, category, descriptionTr, descriptionEn]: Entry, group: Tool['group']): Tool {
  const tool = details[id];
  return {
    id, name: [tr, en], category, group,
    description: descriptionTr && descriptionEn ? [descriptionTr, descriptionEn] : tool ? [tool[0], tool[1]] : categoryDescriptions[category],
    keywords: tool?.[2],
  };
}

export function toolHref(id: string): string {
  return `#/tool/${id}`;
}

function normalize(query: string): string {
  return query.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
}

export function findTools(tools: readonly Tool[], query: string): Tool[] {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [...tools];
  return tools.flatMap((tool) => {
    const name = normalize(`${tool.id} ${tool.name.join(' ')}`);
    const category = normalize(categoryNames[tool.category].join(' '));
    const metadata = normalize(`${tool.description.join(' ')} ${tool.keywords ?? ''}`);
    if (!terms.every((term) => name.includes(term) || category.includes(term) || metadata.includes(term))) return [];
    return [{ tool, score: terms.reduce((score, term) => score + (name.includes(term) ? 3 : category.includes(term) ? 2 : 1), 0) }];
  }).sort((a, b) => b.score - a.score).map(({ tool }) => tool);
}
