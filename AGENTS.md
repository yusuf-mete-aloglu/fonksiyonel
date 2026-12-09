# Projede görev dağılımı

- Kod yazımını alt ajanlara devret. Ana ajan mimari kararları, görev dağılımını, entegrasyonu ve son doğrulamayı üstlenir.
- Küçük ve mekanik değişiklikler için GPT-6 Luna'yı extra high (xhigh) muhakeme düzeyinde kullan. Özellik geliştirme, hata düzeltme ve daha kapsamlı kod incelemeleri için GPT-6.2 Sol'u light (low) muhakeme düzeyinde kullan.
- Ajan sayısını işin kapsamına göre seç. Bağımsız görevleri paralel yürütmek anlamlı zaman kazandırıyorsa dosya sahipliğini ayır. Küçük işler için tek alt ajan yeterlidir.
