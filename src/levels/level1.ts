import type { LevelData } from './LevelTypes';

export const level1: LevelData = {
  id: 1,
  name: 'Yeşil Çayır',
  subtitle: 'Maceranın Başlangıcı',
  theme: {
    id: 'meadow',
    skyTop: '#38bdf8',
    skyBottom: '#bae6fd',
    hillColor: '#22c55e',
    groundTop: '#16a34a',
    groundBody: '#92400e',
    brickColor: '#ea580c',
    accentColor: '#facc15',
  },
  worldWidth: 3200,
  worldHeight: 720,
  spawns: {
    mirac: { x: 100, y: 520 },
    elis_eva: { x: 165, y: 520 },
  },
  platforms: [
    // Başlangıç düzlüğü
    { x: 0, y: 600, width: 920, height: 120, style: 'ground' },
    // Öğretici yüksek basamaklar
    { x: 420, y: 495, width: 160, height: 36, style: 'ledge' },
    { x: 640, y: 430, width: 180, height: 36, style: 'ledge' },
    // İkinci zemin
    { x: 1040, y: 600, width: 640, height: 120, style: 'ground' },
    { x: 1240, y: 490, width: 200, height: 36, style: 'ledge' },
    // Üçüncü zemin
    { x: 1810, y: 580, width: 470, height: 140, style: 'ground' },
    { x: 1940, y: 475, width: 180, height: 36, style: 'ledge' },
    // Son şerit ve bayrak
    { x: 2560, y: 580, width: 640, height: 140, style: 'ground' },
    { x: 2680, y: 480, width: 160, height: 36, style: 'ledge' },
  ],
  breakableBricks: [
    { x: 300, y: 465 },
    { x: 340, y: 465, hasStar: true },
    { x: 380, y: 465 },
    { x: 1180, y: 460 },
    { x: 1220, y: 460, hasStar: true },
    { x: 1500, y: 470 },
    { x: 1540, y: 470, hasStar: true },
    { x: 2740, y: 360, hasStar: true },
  ],
  movingPlatforms: [
    { x: 2420, y: 545, width: 120, axis: 'x', range: 90, speed: 1.5, startOffset: 0 },
  ],
  bouncePads: [
    { x: 520, y: 588 },
    { x: 1620, y: 588 },
    { x: 2630, y: 568 },
  ],
  coins: [
    { x: 300, y: 410 },
    { x: 340, y: 390 },
    { x: 380, y: 410 },
    { x: 470, y: 445 },
    { x: 520, y: 445 },
    { x: 690, y: 380 },
    { x: 740, y: 380 },
    { x: 790, y: 380 },
    { x: 960, y: 500 },
    { x: 1000, y: 480 },
    { x: 1280, y: 440 },
    { x: 1340, y: 440 },
    { x: 1400, y: 440 },
    { x: 1730, y: 495 },
    { x: 1990, y: 425 },
    { x: 2040, y: 425 },
    { x: 2370, y: 470 },
    { x: 2430, y: 455 },
    { x: 2490, y: 470 },
    { x: 2720, y: 430 },
    { x: 2780, y: 430 },
    { x: 2920, y: 525 },
    { x: 2970, y: 525 },
  ],
  enemies: [
    { x: 620, y: 575, minX: 460, maxX: 840, speed: 75, variant: 'bug' },
    { x: 1300, y: 575, minX: 1120, maxX: 1580, speed: 85, variant: 'bug' },
    { x: 2060, y: 555, minX: 1860, maxX: 2220, speed: 90, variant: 'bug' },
    { x: 2820, y: 555, minX: 2610, maxX: 2960, speed: 80, variant: 'bug' },
  ],
  goal: { type: 'portal', x: 3040, y: 580 },
};
