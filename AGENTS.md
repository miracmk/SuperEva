# SuperEva — Proje ve Ajan Sınırları

SuperEva, **Phaser 3 + TypeScript (strict) + Vite** ile geliştirilmiş 2 kişilik yerel co-op retro platform oyunudur.

## Ajanlar ve Çakışmasız Yazma Sınırları

| Ajan | Dosya | Özel Yazma Alanı | Sorumluluk |
| :--- | :--- | :--- | :--- |
| `architect` | `.agents/agents/architect.md` | `src/config/*`, `src/levels/LevelTypes.ts` | Mimari sözleşmeler, sabitler, tip tanımları, bölüm şeması |
| `game-engineer` | `.agents/agents/game-engineer.md` | `src/entities/*`, `src/systems/CoopCameraSystem.ts`, `src/systems/AssetFactory.ts`, `src/levels/level1.ts`–`level4.ts`, `src/levels/index.ts` | Fizik, oyuncu/düşman/prenses sınıfları, dinamik co-op kamera, procedural/fotoğraf avatar üretici, 4 bölüm |
| `audio-ui` | `.agents/agents/audio-ui.md` | `src/systems/AudioSystem.ts`, `src/scenes/*`, `src/main.ts`, `src/style.css`, `index.html` | Web Audio API 8-bit synth, Boot/Menu/Game/UI/Victory sahneleri, HUD, konfeti |
| `qa-devops` | `.agents/agents/qa-devops.md` | `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `.github/workflows/deploy.yml`, `firebase.json`, `.firebaserc`, `README.md` | Build, lint, tip kontrolü, GitHub Pages CI/CD, Firebase Hosting, dokümantasyon |

## Değişmez Kurallar

1. **Co-op Kontrolleri:** Miraç (`ArrowLeft`/`ArrowRight` + `ArrowUp`/`Space`), Elis Eva (`A`/`D` + `W`, daha toleranslı çocuk dostu zıplama).
2. **Eksik Fotoğraf Fallback:** `public/assets/characters/{mirac,elis_eva,feleksan}.png` eksik olsa bile oyun hatasız açılır ve `AssetFactory` retro piksel karakter üretir. PNG dosyaları sonradan bırakıldığında kod değiştirmeden otomatik algılanır.
3. **`spriteMode`:** `src/config/characterConfig.ts` içinde `'head-avatar' | 'full-sprite'` ayarı korunur.
4. **Göreli Yollar:** `vite.config.ts` içinde `base: './'` ve asset yollarında `./assets/...` kullanılır.
5. **Sıfır Harici Ses Bağımlılığı:** Tüm ses efektleri ve müzikler `src/systems/AudioSystem.ts` içinde Web Audio API ile üretilir.
6. Ayrı bir `orchestrator` alt ajanı oluşturulmaz; ana oturum orkestratördür.

Detaylı değişmez kurallar için [.agents/skills/supereva-phaser/SKILL.md](.agents/skills/supereva-phaser/SKILL.md) dosyasına bakın.
