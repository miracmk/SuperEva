---
name: supereva-phaser
description: >-
  Invariant architecture, co-op controls, fallback character avatar pipeline,
  and relative build/asset rules for the SuperEva Phaser 3 project. Use whenever
  editing, extending, or verifying SuperEva code or assets.
---

# SuperEva Değişmez Kuralları

Bu skill yalnızca SuperEva projesinde **asla bozulmaması gereken** kuralları içerir.

## 1. İki Kişilik Local Co-op Tuşları
- **Miraç (Oyuncu 1):** `ArrowLeft` / `ArrowRight` hareket, `ArrowUp` veya `Space` zıplama.
- **Elis Eva (Oyuncu 2):** `A` / `D` hareket, `W` zıplama. Çocuk dostu olması için zıplama gücü, coyote time ve jump buffer değerleri Miraç'tan daha toleranslı kalmalıdır.
- **Yardımcı Tuşlar:** `M` sessize alma, `R` bölümü yeniden başlatma, `Escape` ana menü.

## 2. Can, Işınlanma ve Bölüm Akışı
- Her iki oyuncunun da **3 ayrı kalbi** vardır. Biri 0'a inerse diğeri hayattayken **3 saniye** sonra onun yanında **2 kalple** baloncukla yeniden doğar.
- Geri kalma mesafesini aşan veya boşluğa düşen oyuncu baloncukla partnerinin yanına güvenli ışınlanır.
- 4. bölümün (`Şato`) sonunda kurtarılacak hedef **Feleksan** bulunur; ulaşıldığında `VictoryScene` açılır.

## 3. Karakter Görselleri ve Fallback Kuralı
- İleride eklenecek dosyalar:
  - `public/assets/characters/mirac.png`
  - `public/assets/characters/elis_eva.png`
  - `public/assets/characters/feleksan.png`
- Dosyalar eksikse `BootScene` **asla hata fırlatmamalı veya kilitlenmemelidir** (`loaderror` yakalanır). `AssetFactory.ts` eksik her karakter için ayırt edici renk paletli retro piksel placeholder sprite üretir.
- Dosyalar klasöre eklendiğinde kod değiştirmeden otomatik algılanır.
- `src/config/characterConfig.ts` içinde `spriteMode: 'head-avatar' | 'full-sprite'` seçeneği daima korunur.
- Karakterlerin kafa üstünde kendi adları (`Miraç`, `Elis Eva`, `Feleksan`) görünür.

## 4. Göreli Yollar ve Sıfır Harici Ses
- `vite.config.ts` içinde `base: './'` zorunludur (GitHub Pages, Vercel, Firebase Hosting uyumu).
- Tüm runtime asset yolları göreli olmalıdır (`./assets/characters/...`).
- Harici MP3/WAV dosyası kullanılmaz; tüm sesler `src/systems/AudioSystem.ts` içinde Web Audio API 8-bit synth olarak üretilir.

## 5. TypeScript & Phaser 3 Doku Güvenliği
- `tsconfig.json` `strict: true` altında `npx tsc --noEmit`, `npm run lint` ve `npm run build` sıfır hatayla geçmelidir.
- Prosedürel canvas sprite sheet'leri `scene.textures.addCanvas()` + `texture.add(frameIndex, 0, x, y, w, h)` yöntemiyle eklenir.
