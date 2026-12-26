# SuperEva — 2 Kişilik 2.5D/3D Co-op Pixar Platform Oyunu (v4.0)

**SuperEva**, **Babylon.js 9 + TypeScript (strict mode) + Vite** ile geliştirilmiş, **Miraç** ve **Elis Eva**'nın birlikte **Felekşan**'ı kurtardığı stilize Pixar/Nintendo 2.5D/3D local co-op platform oyunudur.

Tüm ses efektleri ve zafer melodileri harici MP3/WAV dosyası gerektirmeden **Web Audio API** ile üretilir (`src/systems/AudioSystem.ts`).

---

## Öne Çıkan Mimari Özellikler (v4.0)

- **4 Bölüm:**
  1. **Güneşli Vadi** — Sürekli teraslı uçurumlar, şelale adaları, 6'lı yıldız halkaları
  2. **Kristal Mağara** — Derinlikler, parlayan kristaller ve uçan ruhlar
  3. **Bulut Krallığı** — Fırtına ve gökyüzü adaları
  4. **Gölge Şatosu** — Final bölümü, **Gölge Kralı** (3 HP boss) ve **Felekşan**'ı kurtarma
- **GLB-First, Zero-Crash Varlık Hattı (`src/babylon/AssetManifest.ts`):**
  - `public/assets/models/` altındaki `mirac.glb`, `elis_eva.glb`, `feleksan.glb`, `spring.glb`, `crystal_cube.glb`, `island_chunk.glb` dosyalarını `HEAD`/content-type kontrolüyle güvenli yükler (Firebase SPA `200 text/html` korumalı).
  - Eksik veya 404 GLB durumunda hata fırlatmadan otomatik olarak prosedürel Pixar 3D / avatar fallback'e düşer.
- **Aydınlatma, Post-FX & Atmosfer:**
  - HDRI IBL `EnvironmentTexture` (eksikse `createDefaultEnvironment` fallback), `DirectionalLight` (2048px PCF shadow map, `bias=0.0008`, `normalBias=0.025`), `HemisphereLight`, uzak vadilerle uyumlu `Scene.fog` (`EXP2`).
  - `DefaultRenderingPipeline` ile **ACES tonemapping**, hafif **bloom**, **sharpen**, yumuşak **vignette** ve **FXAA**.
  - Seçici **`GlowLayer`** yalnızca kristal küp, 3D altın yıldızlar, güçlendirmeler, hız halkaları, checkpoint kristalleri ve portal girdabına bağlıdır.
- **Gerçek Sculpted CC0 3D Dünya (46 GLB + Poly Haven 1K PBR):**
  - Quaternius CC0 Stylized Nature / Platformer / Village paketlerinden 46 sculpted 3D `.glb` modeli (ağaçlar, meyveli çalılar, çiçekler, mantarlar, ahşap köprüler, çitler, tabelalar, FarmVille değirmeni/evi/kuyusu/saman balyası, pamuk bulutlar, zıplatma yayı, hazine sandığı, altın yıldızlar, animasyonlu 3D düşmanlar).
  - Poly Haven 1K PBR kaya, çimen, ahşap ve kale taşı normal/roughness haritalarıyla TriPlanar UV ölçekli kesintisiz uçurumlar.
  - Çift katmanlı kayan köpük/alpha şelale akışı ve alt birleşimde dönen köpük halkaları.
  - Karakter altı yüksekliğe duyarlı yumuşak **contact shadow** (blob/decal).
- **Sıfır Harici Ses Bağımlılığı:** Web Audio API synth (`src/systems/AudioSystem.ts`).

---

## Kontroller

| Oyuncu | Hareket | Zıplama / Çift Zıplama | Eğilme | Not |
| :--- | :--- | :--- | :--- | :--- |
| **Miraç (P1)** | `←` / `→` Ok | `↑` veya `Space` | `↓` | Dengeli 3D platform fiziği |
| **Elis Eva (P2)** | `A` / `D` | `W` | `S` | Çocuk dostu yüksek & toleranslı zıplama |

**Kısayollar:** `M` Ses aç/kapat • `R` Bölümü yeniden başlat • `ESC` Ana menü

---

## 3D Model (GLB) & Auto-Rig Export Rehberi (Meshy / Tripo3D / Blender)

`public/assets/models/` klasörüne bırakılan `.glb` dosyaları **kod değiştirmeden** otomatik algılanır:

| Anahtar | Yol & Dosya Adı | Hedef Yükseklik | Açıklama |
| :--- | :--- | :--- | :--- |
| `mirac` | `public/assets/models/mirac.glb` | `2.25 m` | P1 karakter (rigli / animasyonlu) |
| `elis_eva` | `public/assets/models/elis_eva.glb` | `1.78 m` | P2 karakter (rigli / animasyonlu) |
| `feleksan` | `public/assets/models/feleksan.glb` | `2.08 m` | Kurtarılacak prenses |
| `spring` | `public/assets/models/spring.glb` | `0.72 m` | Opsiyonel zıplatma yayı prop'u |
| `crystal_cube` | `public/assets/models/crystal_cube.glb` | `0.95 m` | Opsiyonel hazine/kristal küpü |
| `island_chunk` | `public/assets/models/island_chunk.glb` | `3.40 m` | Opsiyonel arka plan yüzen ada |

### Zorunlu Export Standartları
1. **Eksen:** **Y-Up**, ileri yüz **`+Z`** (glTF 2.0 standardı).
2. **Pivot / Taban:** Karakter ayakları ve prop tabanları tam olarak **`Y = 0`** düzleminde.
3. **Ölçek (Scale):** `Apply Scale (1, 1, 1)` — `AssetLoaderBabylon` yerel yüksekliği otomatik olarak tablodaki hedef metreye normalize eder.
4. **Format:** glTF 2.0 Binary (`.glb`), PBR dokular gömülü (embed).
5. **Animasyon Klip İsimleri (karakter GLB'leri için):**
   - `idle` — bekleme / nefes alma
   - `run` — koşu döngüsü
   - `jump` — zıplama / havada
   - `hurt` — hasar irkilme
   *(Gömülü klip bulunmazsa 19-kemikli `CharacterActor3D` prosedürel Quaternion Slerp animatörü otomatik devreye girer.)*

### Hızlı Export Adımları
- **Tripo3D / Meshy:** Karakteri **A-pose** olarak üret → *Auto-Rig* uygula → *Retarget / Export animations* (`idle`, `run`, `jump`, `hurt`) → formatı **GLB** seçip `public/assets/models/` içine kaydet.
- **Blender:** `File → Export → glTF 2.0 (.glb)` → **Include:** Selected Objects + **Transform:** `+Y Up` + **Data:** Apply Modifiers + **Animation:** NLA Tracks/Actions (`idle`, `run`, `jump`, `hurt` adlarıyla) + **Geometry:** Normals & UVs.

---

## HUD Portre Fotoğrafları

Aşağıdaki PNG portreleri `public/assets/characters/` altında yer alır (HUD ve menü kartlarında kullanılır):

| Karakter | Yol & Dosya Adı | Önerilen Boyut |
| :--- | :--- | :--- |
| Miraç | `public/assets/characters/mirac.png` | `256×256` px (şeffaf arka planlı portre) |
| Elis Eva | `public/assets/characters/elis_eva.png` | `256×256` px (şeffaf arka planlı portre) |
| Felekşan | `public/assets/characters/feleksan.png` | `256×256` px (şeffaf arka planlı portre) |

---

## Lokalde Çalıştırma & Kontroller

```bash
npm install
npm run dev
```

```bash
npx tsc --noEmit    # TypeScript strict kontrolü
npm run lint        # ESLint kontrolü
npm run format      # Prettier formatlama
npm run build       # Production build (dist/)
npm run preview     # Production build önizleme
```

---

## Yayınlama (Firebase Hosting Spark & GitHub Pages)

### Firebase Hosting (Ücretsiz Spark Plan)

Proje ID: `supereva-game` — Canlı adres: `https://supereva-game.web.app`

```bash
npm run build
firebase deploy --only hosting --project supereva-game
```

### GitHub Pages (Otomatik CI/CD)

`.github/workflows/deploy.yml` dosyası `main` dalına yapılan her push'ta `typecheck`, `lint`, `build` adımlarını çalıştırıp `./dist` klasörünü GitHub Pages'e yükler.
