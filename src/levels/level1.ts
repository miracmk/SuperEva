import type { LevelData } from './LevelTypes';

function starRing(cx: number, cy: number, r = 72) {
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    return { x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r) };
  });
}

export const level1: LevelData = {
  id: 1,
  name: 'Güneşli Vadi',
  subtitle: 'Macera ve İlk Güçler',
  theme: {
    id: 'meadow',
    skyTop: '#2e9df7',
    skyBottom: '#e8f8ff',
    hillColor: '#5ed138',
    groundTop: '#62d63b',
    groundBody: '#c98952',
    brickColor: '#cc7750',
    accentColor: '#ffd43b',
  },
  worldWidth: 5600,
  worldHeight: 720,
  spawns: {
    mirac: { x: 110, y: 598 },
    elis_eva: { x: 195, y: 598 },
  },
  // Kesintisiz teraslı vadi zemini — çukur / boşluk YOK, tüm zeminler aşağı kadar iner!
  platforms: [
    // Act 1: Giriş terasları (Konsept A Birebir!)
    { x: 0, y: 600, width: 960, height: 120, style: 'ground' },
    { x: 430, y: 470, width: 170, height: 32, style: 'ledge' },
    { x: 670, y: 395, width: 190, height: 32, style: 'ledge' },
    { x: 960, y: 565, width: 900, height: 155, style: 'ground' },
    { x: 1240, y: 435, width: 220, height: 32, style: 'ledge' },
    { x: 1860, y: 530, width: 780, height: 190, style: 'ground' },
    { x: 2040, y: 405, width: 220, height: 32, style: 'ledge' },
    // Checkpoint Terası
    { x: 2640, y: 565, width: 580, height: 155, style: 'ground' },
    // Act 2: Teraslı kanyon, asansörler & taktiksel düşman çiftleri
    { x: 3220, y: 530, width: 780, height: 190, style: 'ground' },
    { x: 3390, y: 400, width: 220, height: 32, style: 'ledge' },
    { x: 4000, y: 565, width: 640, height: 155, style: 'ground' },
    { x: 4640, y: 525, width: 420, height: 195, style: 'ground' },
    { x: 4720, y: 395, width: 220, height: 32, style: 'ledge' },
    // Final tepesi
    { x: 5060, y: 560, width: 540, height: 160, style: 'ground' },
  ],
  // Ametist-Altın hazine küpleri & rün blokları (kafa atma yüksekliğinde: y - 135)
  breakableBricks: [
    { x: 280, y: 465 },
    { x: 330, y: 465, hasStar: true },
    { x: 1140, y: 430 },
    { x: 1190, y: 430, hasStar: true },
    { x: 1560, y: 430 },
    { x: 1610, y: 430, hasStar: true },
    { x: 2110, y: 270, hasStar: true },
    { x: 3450, y: 265, hasStar: true },
    { x: 3500, y: 265 },
    { x: 4220, y: 430, hasStar: true },
    { x: 4270, y: 430 },
  ],
  // İnıp çıkan ve yatay kayan sıcak ahşap Pixar asansör platformları
  movingPlatforms: [
    { x: 890, y: 495, width: 130, axis: 'y', range: 65, speed: 1.6, startOffset: 0 },
    { x: 1790, y: 460, width: 132, axis: 'x', range: 85, speed: 1.7, startOffset: 0.6 },
    { x: 2560, y: 475, width: 130, axis: 'y', range: 68, speed: 1.75, startOffset: 1.2 },
    { x: 3910, y: 465, width: 135, axis: 'x', range: 85, speed: 1.85, startOffset: 0.3 },
    { x: 4960, y: 455, width: 130, axis: 'y', range: 68, speed: 1.8, startOffset: 1.8 },
  ],
  crumblePlatforms: [
    { x: 3140, y: 450, width: 115 },
    { x: 4560, y: 460, width: 115 },
  ],
  // Zıplatma yay pedleri — TAM zeminin y değerine oturur (havada süzülmez!)
  bouncePads: [
    { x: 370, y: 600 },
    { x: 1680, y: 565 },
    { x: 2430, y: 530 },
    { x: 3760, y: 530 },
    { x: 4460, y: 565 },
  ],
  speedRings: [
    { x: 560, y: 340 },
    { x: 1350, y: 340 },
    { x: 2150, y: 320 },
    { x: 3500, y: 320 },
    { x: 4320, y: 440 },
    { x: 5160, y: 460 },
  ],
  powerUps: [
    { x: 765, y: 340, type: 'star_power' },
    { x: 1940, y: 475, type: 'shield' },
    { x: 2940, y: 510, type: 'heart' },
    { x: 3560, y: 345, type: 'star_power' },
    { x: 4820, y: 340, type: 'shield' },
  ],
  hazards: [
    { x: 1470, y: 565, count: 3 },
    { x: 2300, y: 530, count: 2 },
    { x: 3520, y: 530, count: 3 },
    { x: 4310, y: 565, count: 3 },
  ],
  checkpoints: [{ x: 2790, y: 565 }],
  // Konsept A ikonik 6'lı altın yıldız halkaları + yay atlama arkları!
  coins: [
    ...starRing(530, 515, 68),
    ...starRing(1350, 355, 68),
    ...starRing(2150, 325, 68),
    ...starRing(3500, 320, 68),
    ...starRing(4830, 315, 68),
    ...starRing(5230, 465, 66),
    { x: 280, y: 410 },
    { x: 330, y: 385 },
    { x: 720, y: 340 },
    { x: 810, y: 340 },
    { x: 900, y: 405 },
    { x: 1790, y: 395 },
    { x: 2560, y: 395 },
    { x: 2870, y: 505 },
    { x: 3910, y: 395 },
    { x: 4150, y: 505 },
    { x: 4960, y: 380 },
  ],
  // Taktiksel zemin + hava devriye çiftleri (sadece zıplayarak geçilemez — eğilme veya doğru zamanlama gerekir!)
  enemies: [
    { x: 640, y: 572, minX: 460, maxX: 890, speed: 110, variant: 'bug' },
    { x: 720, y: 485, minX: 500, maxX: 920, speed: 115, variant: 'spirit', flying: true, amplitude: 22 },
    { x: 1320, y: 537, minX: 1050, maxX: 1440, speed: 115, variant: 'bug' },
    { x: 1340, y: 460, minX: 1120, maxX: 1600, speed: 120, variant: 'cloud', flying: true, amplitude: 24 },
    { x: 2140, y: 502, minX: 1920, maxX: 2280, speed: 120, variant: 'bug' },
    { x: 2180, y: 415, minX: 1960, maxX: 2420, speed: 125, variant: 'spirit', flying: true, amplitude: 28 },
    { x: 3390, y: 502, minX: 3250, maxX: 3500, speed: 125, variant: 'bug' },
    { x: 3600, y: 425, minX: 3350, maxX: 3850, speed: 125, variant: 'cloud', flying: true, amplitude: 26 },
    { x: 4190, y: 537, minX: 4040, maxX: 4290, speed: 125, variant: 'bug' },
    { x: 4820, y: 440, minX: 4650, maxX: 5020, speed: 125, variant: 'spirit', flying: true, amplitude: 28 },
    { x: 5220, y: 532, minX: 5080, maxX: 5360, speed: 120, variant: 'bug' },
  ],
  goal: { type: 'portal', x: 5440, y: 560 },
};
