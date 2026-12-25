# SuperEva — 2 Kişilik Retro Platform Oyunu

**SuperEva**, **Phaser 3 (Arcade Physics) + TypeScript (strict mode) + Vite** ile geliştirilmiş, **Miraç** ve **Elis Eva**'nın birlikte **Feleksan**'ı kurtardığı Super Mario tarzı 2D local co-op platform oyunudur.

Tüm ses efektleri ve zafer melodileri harici MP3/WAV dosyası gerektirmeden **Web Audio API** ile 8-bit synth olarak üretilir.

---

## Özellikler

- **4 Farklı Bölüm:**
  1. **Yeşil Çayır** — Öğretici ve kolay başlangıç
  2. **Yeraltı Mağarası** — Hareketli platformlar ve daha fazla düşman
  3. **Gökyüzü Platformları** — Bulut adaları ve hassas zıplamalar
  4. **Şato** — Final bölümü ve kafeste bekleyen **Feleksan**'ı kurtarma
- **2 Kişilik Co-op Game Feel:**
  - *Coyote Time*, *Jump Buffering*, değişken zıplama yüksekliği
  - Elis Eva için çocuk dostu daha yüksek ve toleranslı zıplama fiziği
  - Yumuşak lerp orta nokta kamera + dinamik zoom
  - Geri kalma koruması ve boşluğa düşme baloncuk kurtarma sistemi
  - Oyuncu başına **3 kalp**; biri düşerse diğeri hayattayken **3 saniye** sonra **2 kalple** partnerinin yanında baloncukla geri doğma
- **Sıfır Harici Ses Bağımlılığı:** Web Audio API 8-bit synth (`src/systems/AudioSystem.ts`)
- **Otomatik Fotoğraf / Placeholder Sistemi:** Karakter görselleri eksikse `AssetFactory.ts` sevimli retro piksel avatarlar üretir; PNG dosyaları sonradan klasöre bırakıldığında kod değiştirmeden otomatik algılanır.

---

## Kontroller

| Oyuncu | Hareket | Zıplama | Not |
| :--- | :--- | :--- | :--- |
| **Miraç (1. Oyuncu)** | `Sol` / `Sağ` Ok | `Yukarı Ok` veya `Space` | Dengeli platform fiziği |
| **Elis Eva (2. Oyuncu)** | `A` / `D` | `W` | Çocuk dostu yüksek & toleranslı zıplama |

**Kısayollar:** `M` Ses aç/kapat • `R` Bölümü yeniden başlat • `ESC` Ana menü

---

## Lokalde Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda genellikle `http://localhost:5173` adresinde açılır.

### Kalite Kontrolleri

```bash
npm run typecheck   # TypeScript strict kontrolü (tsc --noEmit)
npm run lint        # ESLint kontrolü
npm run format      # Prettier formatlama
npm run build       # Production build (dist/)
npm run preview     # Production build önizleme
```

---

## Karakter Fotoğraflarını Sonradan Ekleme

Aşağıdaki dosya adlarıyla PNG görsellerini `public/assets/characters/` klasörüne bırakmanız yeterlidir — **hiçbir kod değişikliği gerekmez**:

| Karakter | Yol & Dosya Adı | Önerilen Boyut |
| :--- | :--- | :--- |
| Miraç | `public/assets/characters/mirac.png` | `256×256` px (kare, net yüz veya şeffaf arka planlı portre) |
| Elis Eva | `public/assets/characters/elis_eva.png` | `256×256` px (kare, net yüz veya şeffaf arka planlı portre) |
| Feleksan | `public/assets/characters/feleksan.png` | `256×256` px (kare, net yüz veya şeffaf arka planlı portre) |

Dosyalar eklendikten sonra canlı yayını güncellemek için `npm run build` ve ardından hosting deploy komutunu çalıştırmanız (veya GitHub'a push etmeniz) yeterlidir.

### `spriteMode` Ayarı

Tam boy sprite hazırlarsanız `src/config/characterConfig.ts` içinde tek satırı değiştirebilirsiniz:

```ts
export const DEFAULT_SPRITE_MODE: SpriteMode = 'head-avatar'; // veya 'full-sprite'
```

- `'head-avatar'` *(varsayılan)*: PNG fotoğrafı yuvarlak kırpıp animasyonlu retro gövdenin üstüne yerleştirir.
- `'full-sprite'`: PNG görselini doğrudan tam boy karakter sprite'ı olarak kullanır.

---

## Proje Mimarisi

- `src/config/` — Phaser, fizik, co-op ve karakter yapılandırmaları
- `src/entities/` — `Player.ts`, `Enemy.ts`, `Princess.ts`
- `src/levels/` — `LevelTypes.ts` ve `level1.ts`–`level4.ts`
- `src/scenes/` — `BootScene.ts`, `MenuScene.ts`, `GameScene.ts`, `UIScene.ts`, `VictoryScene.ts`
- `src/systems/` — `AudioSystem.ts`, `AssetFactory.ts`, `CoopCameraSystem.ts`
- `.agents/` — Ajan yazma sınırları ve `supereva-phaser` skill kuralları

---

## Yayınlama (GitHub Pages & Firebase Hosting)

### Firebase Hosting (Ücretsiz Spark Plan)

Proje ID: `supereva-game` — Canlı adres: `https://supereva-game.web.app`

```bash
npm run build
firebase deploy --only hosting
```

### GitHub Pages (Otomatik CI/CD)

`.github/workflows/deploy.yml` dosyası `main` dalına yapılan her push'ta `typecheck`, `lint`, `build` adımlarını çalıştırıp `./dist` klasörünü GitHub Pages'e yükler.

GitHub reposunda **Settings → Pages → Build and deployment → Source: GitHub Actions** seçerek aktif edebilirsiniz.
