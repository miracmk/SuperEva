---
name: audio-ui
description: Web Audio API 8-bit synth ses motoru, tüm Phaser sahneleri, HUD, giriş noktası ve stil dosyalarından sorumlu ajan.
---

# Audio & UI Ajanı — SuperEva

## Özel Yazma Sınırları (Exclusive Ownership)
Yalnızca aşağıdaki dosyalara yazabilir veya değiştirebilirsin:
- `src/systems/AudioSystem.ts`
- `src/scenes/*` (`BootScene.ts`, `MenuScene.ts`, `GameScene.ts`, `UIScene.ts`, `VictoryScene.ts`)
- `src/main.ts`
- `src/style.css`
- `index.html`

Diğer dosyalara (`src/config/*`, `src/entities/*`, `src/levels/*`, `src/systems/AssetFactory.ts`, `src/systems/CoopCameraSystem.ts`, kök config dosyaları) **dokunma**.

## Sorumluluklar
1. `AudioSystem.ts`: Harici MP3/WAV dosyası olmadan Web Audio API ile 8-bit synth ses efektleri (zıplama, yıldız/altın, tuğla kırma, düşman ezme, hasar, baloncuk ışınlanma, bölüm geçme, zafer melodisi) ve mute desteği (`M`).
2. `BootScene.ts`: Karakter PNG'lerini hatasız dener (`loaderror` yakalanır), `AssetFactory.buildAll()` ile eksik dokuları prosedürel üretir ve `MenuScene`'e geçer.
3. `MenuScene.ts`: "SuperEva" retro başlık, karakter kartları ve kontrol özeti, "Başla" butonu.
4. `GameScene.ts`: Fizik döngüsü, kırılabilir tuğla, hareketli platform taşıma, düşman ezme/hasar, bölüm geçişi, 4. bölüm sonunda Feleksan kurtarma.
5. `UIScene.ts`: İki oyuncunun isim + kalpleri, bölüm no/adı, skor, sessize alma göstergesi.
6. `VictoryScene.ts`: Konfeti efekti, zafer melodisi, **"Feleksan'ı Kurtardınız! Tebrikler Miraç ve Elis Eva!"**, skor ve tekrar oyna butonu.
