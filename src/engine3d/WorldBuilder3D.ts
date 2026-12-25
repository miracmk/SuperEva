import * as THREE from 'three';
import { PLATFORM_DEPTH, WORLD_SCALE, pxToX, pxToY } from '../config/gameConfig';
import type {
  BossDef,
  CheckpointDef,
  CrumblePlatformDef,
  EnemyDef,
  LevelData,
  MovingPlatformDef,
  PowerUpType,
} from '../levels/LevelTypes';
import { CharacterRig3D } from './CharacterRig3D';
import { PBRTextures } from './PBRTextures';

export interface SolidRect3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BreakableBlock3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  size: number;
  hasStar: boolean;
  broken: boolean;
}

export interface MovingPlatform3D {
  group: THREE.Group;
  def: MovingPlatformDef;
  originX: number;
  originY: number;
  width: number;
  height: number;
  prevX: number;
  prevY: number;
  x: number;
  y: number;
  phase: number;
}

export interface CrumblePlatform3D {
  mesh: THREE.Mesh;
  def: CrumblePlatformDef;
  originX: number;
  originY: number;
  width: number;
  height: number;
  state: 'solid' | 'shaking' | 'gone';
  timerMs: number;
}

export interface BouncePad3D {
  group: THREE.Group;
  cushion: THREE.Mesh;
  x: number;
  y: number;
  power: number;
  bounceAnim: number;
}

export interface SpeedRing3D {
  group: THREE.Group;
  x: number;
  y: number;
  collected: boolean;
}

export interface PowerUp3D {
  group: THREE.Group;
  x: number;
  y: number;
  originY: number;
  type: PowerUpType;
  collected: boolean;
}

export interface Coin3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  originY: number;
  value: number;
  phase: number;
  collected: boolean;
}

export interface Hazard3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Checkpoint3D {
  group: THREE.Group;
  crystal: THREE.Mesh;
  light: THREE.PointLight;
  x: number;
  y: number;
  activated: boolean;
}

export interface Enemy3D {
  group: THREE.Group;
  x: number;
  y: number;
  originY: number;
  minX: number;
  maxX: number;
  speed: number;
  direction: 1 | -1;
  flying: boolean;
  amplitude: number;
  phase: number;
  defeated: boolean;
}

export interface Boss3D {
  group: THREE.Group;
  x: number;
  y: number;
  vy: number;
  minX: number;
  maxX: number;
  direction: 1 | -1;
  hp: number;
  maxHp: number;
  hurtCooldownMs: number;
  jumpTimerMs: number;
  defeated: boolean;
  onGround: boolean;
  bodyMesh: THREE.Mesh;
}

export interface BuiltWorld3D {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  solids: SolidRect3D[];
  breakables: BreakableBlock3D[];
  movingPlatforms: MovingPlatform3D[];
  crumblePlatforms: CrumblePlatform3D[];
  bouncePads: BouncePad3D[];
  speedRings: SpeedRing3D[];
  powerUps: PowerUp3D[];
  coins: Coin3D[];
  hazards: Hazard3D[];
  checkpoints: Checkpoint3D[];
  enemies: Enemy3D[];
  boss: Boss3D | null;
  portalGroup: THREE.Group | null;
  portalPos: THREE.Vector3 | null;
  portalVortex: THREE.Mesh | null;
  princessRig: CharacterRig3D | null;
  princessCage: THREE.Group | null;
  princessPos: THREE.Vector3 | null;
  clouds: THREE.Group[];
  torchLights: THREE.PointLight[];
  lavaMesh: THREE.Mesh | null;
}

function createStarShape(outerR = 0.36, innerR = 0.16): THREE.Shape {
  const shape = new THREE.Shape();
  let rot = Math.PI / 2;
  for (let i = 0; i < 5; i += 1) {
    const ox = Math.cos(rot) * outerR;
    const oy = Math.sin(rot) * outerR;
    if (i === 0) shape.moveTo(ox, oy);
    else shape.lineTo(ox, oy);
    rot += Math.PI / 5;
    shape.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR);
    rot += Math.PI / 5;
  }
  shape.closePath();
  return shape;
}

function createHeartShape(scale = 0.032): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -10 * scale);
  s.bezierCurveTo(-14 * scale, 2 * scale, -14 * scale, 14 * scale, 0, 6 * scale);
  s.bezierCurveTo(14 * scale, 14 * scale, 14 * scale, 2 * scale, 0, -10 * scale);
  return s;
}

export class WorldBuilder3D {
  public static buildPowerUpMesh(type: PowerUpType): THREE.Group {
    const g = new THREE.Group();
    if (type === 'star_power') {
      const geo = new THREE.ExtrudeGeometry(createStarShape(0.42, 0.19), {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      geo.center();
      const mat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#db2777',
        emissiveIntensity: 0.9,
        metalness: 0.78,
        roughness: 0.15,
      });
      const star = new THREE.Mesh(geo, mat);
      star.castShadow = true;
      g.add(star);
      const light = new THREE.PointLight('#f472b6', 1.8, 4.5);
      g.add(light);
    } else if (type === 'shield') {
      const shield = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.44, 0),
        new THREE.MeshStandardMaterial({
          color: '#22d3ee',
          emissive: '#0891b2',
          emissiveIntensity: 0.85,
          metalness: 0.65,
          roughness: 0.12,
        }),
      );
      shield.scale.set(0.9, 1.15, 0.65);
      shield.castShadow = true;
      g.add(shield);
      g.add(new THREE.PointLight('#22d3ee', 1.8, 4.5));
    } else {
      const geo = new THREE.ExtrudeGeometry(createHeartShape(0.036), {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      geo.center();
      const heart = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: '#f43f5e',
          emissive: '#be123c',
          emissiveIntensity: 0.75,
          metalness: 0.4,
          roughness: 0.18,
        }),
      );
      heart.castShadow = true;
      g.add(heart);
      g.add(new THREE.PointLight('#fb7185', 1.6, 4.0));
    }
    return g;
  }

  public static buildLevel(level: LevelData): BuiltWorld3D {
    const group = new THREE.Group();
    const theme = level.theme;
    const worldW = level.worldWidth * WORLD_SCALE;
    const groundMats = PBRTextures.getThemeGroundMaterials(theme.id);
    const propMats = PBRTextures.getPropMaterials();

    // Sky dome shader (Unity/Unreal style atmospheric gradient)
    const skyGeo = new THREE.SphereGeometry(280, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(theme.skyTop) },
        bottomColor: { value: new THREE.Color(theme.skyBottom) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.45 + 0.35, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.position.set(worldW * 0.5, 8, 0);
    group.add(skyDome);

    // Lighting
    const hemiColor =
      theme.id === 'meadow'
        ? '#e0f2fe'
        : theme.id === 'sky'
          ? '#ffffff'
          : theme.id === 'cave'
            ? '#38bdf8'
            : '#c084fc';
    const hemiGround =
      theme.id === 'meadow' ? '#166534' : theme.id === 'castle' ? '#7f1d1d' : '#1e293b';
    const hemi = new THREE.HemisphereLight(hemiColor, hemiGround, theme.id === 'cave' ? 0.95 : 1.15);
    group.add(hemi);

    const sunLight = new THREE.DirectionalLight(
      theme.id === 'castle' ? '#fed7aa' : theme.id === 'cave' ? '#bae6fd' : '#fffbeb',
      theme.id === 'castle' ? 1.4 : theme.id === 'cave' ? 1.25 : 2.1,
    );
    sunLight.position.set(16, 26, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -14;
    sunLight.shadow.bias = -0.0005;
    group.add(sunLight);
    group.add(sunLight.target);

    // Rich 3D scenery background
    const clouds: THREE.Group[] = [];
    const torchLights: THREE.PointLight[] = [];
    let lavaMesh: THREE.Mesh | null = null;

    if (theme.id === 'meadow') {
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 24, 24),
        new THREE.MeshBasicMaterial({ color: '#fef08a' }),
      );
      sun.position.set(worldW * 0.45, 23, -38);
      group.add(sun);

      for (let x = -10; x < worldW + 24; x += 12) {
        const mh = 8 + Math.sin(x * 0.08) * 3.5 + (x % 5);
        const ridge = new THREE.Mesh(
          new THREE.ConeGeometry(8 + (x % 4), mh, 7),
          new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.92 }),
        );
        ridge.position.set(x, 1.5 + mh * 0.25, -16 - (x % 7));
        ridge.receiveShadow = true;
        group.add(ridge);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.36, 2.2, 8),
          new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 }),
        );
        trunk.position.set(x + 3.5, 2.4, -5.8 - (x % 3));
        const canopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.5 + (x % 2) * 0.35, 1),
          new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.78 }),
        );
        canopy.position.set(x + 3.5, 4.3, -5.8 - (x % 3));
        canopy.castShadow = true;
        group.add(trunk, canopy);
      }

      for (let x = -4; x < worldW + 20; x += 16) {
        const c = this.create3DCloud();
        c.position.set(x, 13.5 + (x % 5), -11 - (x % 6));
        group.add(c);
        clouds.push(c);
      }
    } else if (theme.id === 'cave') {
      for (let x = -6; x < worldW + 18; x += 9) {
        const col = x % 2 === 0 ? '#22d3ee' : '#c084fc';
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.5 + (x % 3) * 0.5, 0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.75,
            roughness: 0.12,
            metalness: 0.35,
          }),
        );
        crystal.scale.set(0.7, 2.1, 0.7);
        crystal.position.set(x, 3.2, -6.5 - (x % 4));
        crystal.rotation.z = (x % 2 === 0 ? 1 : -1) * 0.25;
        group.add(crystal);

        if (x % 18 === 0) {
          const pl = new THREE.PointLight(col, 2.2, 14);
          pl.position.set(x, 5.5, -4);
          group.add(pl);
        }

        const stal = new THREE.Mesh(
          new THREE.ConeGeometry(1.1, 5.2 + (x % 3), 6),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 }),
        );
        stal.rotation.x = Math.PI;
        stal.position.set(x + 3, 18.5, -5.5);
        group.add(stal);
      }
    } else if (theme.id === 'sky') {
      // Dev 3D Gökkuşağı kemeri
      const rainbowColors = ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
      rainbowColors.forEach((col, i) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(28 - i * 1.15, 0.55, 10, 48, Math.PI),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42 }),
        );
        arc.position.set(worldW * 0.4, 2, -24);
        group.add(arc);
      });

      for (let x = -4; x < worldW + 20; x += 13) {
        const c = this.create3DCloud();
        c.position.set(x, 12 + (x % 6), -9 - (x % 8));
        group.add(c);
        clouds.push(c);

        if (x % 26 === 0) {
          const balloon = new THREE.Group();
          const bCol = x % 52 === 0 ? '#f472b6' : '#facc15';
          const globe = new THREE.Mesh(
            new THREE.SphereGeometry(2.1, 18, 16),
            new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.45 }),
          );
          const basket = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.75, 0.9),
            new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.85 }),
          );
          basket.position.y = -2.9;
          balloon.add(globe, basket);
          balloon.position.set(x + 4, 11 + (x % 4), -13);
          group.add(balloon);
          clouds.push(balloon);
        }
      }
    } else {
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(3.6, 24, 24),
        new THREE.MeshBasicMaterial({ color: '#fef9c3' }),
      );
      moon.position.set(worldW * 0.52, 22, -36);
      group.add(moon);

      for (let x = -4; x < worldW + 18; x += 11) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 22, 2.4),
          new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.82 }),
        );
        pillar.position.set(x, 9, -7.2);
        group.add(pillar);

        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 1.0, 8),
          new THREE.MeshBasicMaterial({ color: '#fb923c' }),
        );
        flame.position.set(x, 8.8, -5.6);
        group.add(flame);

        if (x % 22 === 0) {
          const tl = new THREE.PointLight('#fb923c', 3.0, 16);
          tl.position.set(x, 9.2, -4.2);
          group.add(tl);
          torchLights.push(tl);
        }
      }

      lavaMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(worldW + 60, 34),
        new THREE.MeshStandardMaterial({
          color: '#ea580c',
          emissive: '#dc2626',
          emissiveIntensity: 1.15,
          roughness: 0.3,
        }),
      );
      lavaMesh.rotation.x = -Math.PI / 2;
      lavaMesh.position.set(worldW * 0.5, 0.2, 0);
      group.add(lavaMesh);
    }

    // ZEMİN & PLATFORMLAR
    const solids: SolidRect3D[] = [];
    for (const p of level.platforms) {
      const w = p.width * WORLD_SCALE;
      const h = p.height * WORLD_SCALE;
      const cx = pxToX(p.x + p.width / 2);
      const topY = pxToY(p.y);
      const cy = topY - h / 2;

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, PLATFORM_DEPTH), groundMats.body);
      body.position.set(cx, cy, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const crustH = p.style === 'ledge' ? 0.34 : 0.44;
      const crust = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.18, crustH, PLATFORM_DEPTH + 0.26),
        groundMats.top,
      );
      crust.position.set(cx, topY - crustH / 2 + 0.04, 0);
      crust.castShadow = true;
      crust.receiveShadow = true;
      group.add(crust);

      solids.push({ minX: cx - w / 2, maxX: cx + w / 2, minY: topY - h, maxY: topY });
    }

    // KIRILABİLİR BLOKLAR & YILDIZ HAZİNE KÜPLERİ
    const breakables: BreakableBlock3D[] = [];
    const blockGeo = new THREE.BoxGeometry(1.1, 1.1, 1.5);
    for (const b of level.breakableBricks) {
      const bx = pxToX(b.x + 22);
      const by = pxToY(b.y + 22);
      const mesh = new THREE.Mesh(blockGeo, b.hasStar ? propMats.starCube : propMats.runeBlock);
      mesh.position.set(bx, by, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      breakables.push({ mesh, x: bx, y: by, size: 1.1, hasStar: Boolean(b.hasStar), broken: false });
    }

    // HAREKETLİ HOVER PLATFORMLAR
    const movingPlatforms: MovingPlatform3D[] = [];
    for (const mp of level.movingPlatforms) {
      const w = mp.width * WORLD_SCALE;
      const h = 0.55;
      const ox = pxToX(mp.x);
      const oy = pxToY(mp.y);
      const mg = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.5), propMats.hoverDeck);
      deck.castShadow = true;
      deck.receiveShadow = true;
      mg.add(deck);
      for (const tx of [-w * 0.32, w * 0.32]) {
        const thruster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.38, 0.22, 12),
          propMats.hoverGlow,
        );
        thruster.position.set(tx, -0.34, 0);
        mg.add(thruster);
      }
      mg.position.set(ox, oy, 0);
      group.add(mg);
      movingPlatforms.push({
        group: mg,
        def: mp,
        originX: ox,
        originY: oy,
        width: w,
        height: h,
        prevX: ox,
        prevY: oy,
        x: ox,
        y: oy,
        phase: mp.startOffset ?? 0,
      });
    }

    // ÇÖKEN PLATFORMLAR
    const crumblePlatforms: CrumblePlatform3D[] = [];
    for (const cp of level.crumblePlatforms) {
      const w = (cp.width ?? 110) * WORLD_SCALE;
      const h = 0.58;
      const ox = pxToX(cp.x);
      const oy = pxToY(cp.y);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.4), propMats.crumble);
      mesh.position.set(ox, oy, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      crumblePlatforms.push({
        mesh,
        def: cp,
        originX: ox,
        originY: oy,
        width: w,
        height: h,
        state: 'solid',
        timerMs: 0,
      });
    }

    // ZIPLAMA PEDLERİ
    const bouncePads: BouncePad3D[] = [];
    for (const bp of level.bouncePads) {
      const bx = pxToX(bp.x);
      const by = pxToY(bp.y);
      const bg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.28, 18), propMats.bounceBase);
      base.position.y = -0.14;
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.62, 0.24, 18), propMats.bouncePad);
      cushion.position.y = 0.16;
      cushion.castShadow = true;
      bg.add(base, cushion);
      bg.position.set(bx, by, 0);
      group.add(bg);
      bouncePads.push({
        group: bg,
        cushion,
        x: bx,
        y: by,
        power: bp.power ? Math.abs(bp.power) * WORLD_SCALE : 19.2,
        bounceAnim: 0,
      });
    }

    // HIZ HALKALARI
    const speedRings: SpeedRing3D[] = [];
    for (const sr of level.speedRings) {
      const rx = pxToX(sr.x);
      const ry = pxToY(sr.y);
      const rg = new THREE.Group();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.13, 14, 32),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0ea5e9',
          emissiveIntensity: 1.0,
          metalness: 0.75,
          roughness: 0.15,
        }),
      );
      rg.add(torus);
      rg.position.set(rx, ry, 0);
      group.add(rg);
      speedRings.push({ group: rg, x: rx, y: ry, collected: false });
    }

    // GÜÇLENDİRME KRİSTALLERİ
    const powerUps: PowerUp3D[] = [];
    for (const pu of level.powerUps) {
      const px = pxToX(pu.x);
      const py = pxToY(pu.y);
      const pg = this.buildPowerUpMesh(pu.type);
      pg.position.set(px, py, 0);
      group.add(pg);
      powerUps.push({ group: pg, x: px, y: py, originY: py, type: pu.type, collected: false });
    }

    // ALTIN YILDIZLAR
    const coins: Coin3D[] = [];
    const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.36, 0.16), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    starGeo.center();
    for (const c of level.coins) {
      const cx = pxToX(c.x);
      const cy = pxToY(c.y);
      const mesh = new THREE.Mesh(starGeo, propMats.goldCoin);
      mesh.position.set(cx, cy, 0);
      mesh.castShadow = true;
      group.add(mesh);
      coins.push({
        mesh,
        x: cx,
        y: cy,
        originY: cy,
        value: c.value ?? 100,
        phase: cx * 0.6,
        collected: false,
      });
    }

    // KRİSTAL DİKEN TUZAKLARI
    const hazards: Hazard3D[] = [];
    for (const h of level.hazards) {
      const count = h.count ?? 1;
      for (let i = 0; i < count; i += 1) {
        const sx = pxToX(h.x + i * 32 + 16);
        const sy = pxToY(h.y);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.78, 6), propMats.spike);
        cone.position.set(sx, sy + 0.39, 0);
        cone.castShadow = true;
        group.add(cone);
        hazards.push({ minX: sx - 0.32, maxX: sx + 0.32, minY: sy, maxY: sy + 0.74 });
      }
    }

    // KONTROL NOKTALARI
    const checkpoints: Checkpoint3D[] = [];
    for (const cp of level.checkpoints) {
      checkpoints.push(this.buildCheckpoint(group, cp));
    }

    // YARATIKLAR
    const enemies: Enemy3D[] = [];
    for (const eDef of level.enemies) {
      enemies.push(this.buildEnemy(group, eDef));
    }

    // BOSS (Gölge Kralı)
    const boss = level.boss ? this.buildBoss(group, level.boss) : null;

    // HEDEF (Yıldız Geçidi veya Feleksan)
    let portalGroup: THREE.Group | null = null;
    let portalPos: THREE.Vector3 | null = null;
    let portalVortex: THREE.Mesh | null = null;
    let princessRig: CharacterRig3D | null = null;
    let princessCage: THREE.Group | null = null;
    let princessPos: THREE.Vector3 | null = null;

    if (level.goal.type === 'portal') {
      const px = pxToX(level.goal.x);
      const py = pxToY(level.goal.y);
      portalGroup = new THREE.Group();
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.24, 14, 32, Math.PI), propMats.portalArch);
      arch.position.y = 1.65;
      arch.castShadow = true;
      const pilL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.75, 12), propMats.portalArch);
      pilL.position.set(-1.45, 0.88, 0);
      const pilR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.75, 12), propMats.portalArch);
      pilR.position.set(1.45, 0.88, 0);
      portalVortex = new THREE.Mesh(new THREE.CircleGeometry(1.3, 28), propMats.portalVortex);
      portalVortex.position.set(0, 1.6, 0);
      const pLight = new THREE.PointLight('#c084fc', 3.4, 10);
      pLight.position.set(0, 1.8, 0.8);
      portalGroup.add(arch, pilL, pilR, portalVortex, pLight);
      portalGroup.position.set(px, py, 0);
      group.add(portalGroup);
      portalPos = new THREE.Vector3(px, py + 1.4, 0);
    } else {
      const px = pxToX(level.goal.x);
      const py = pxToY(level.goal.y) - 0.9;
      princessRig = new CharacterRig3D('feleksan');
      princessRig.root.position.set(px, py, 0);
      group.add(princessRig.root);

      princessCage = new THREE.Group();
      const barMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        metalness: 0.85,
        roughness: 0.22,
      });
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 8), barMat);
        bar.position.set(Math.cos(a) * 1.12, 1.25, Math.sin(a) * 1.12);
        princessCage.add(bar);
      }
      const cap = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 10, 24), barMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 2.5;
      princessCage.add(cap);
      princessCage.position.set(px, py, 0);
      group.add(princessCage);
      princessPos = new THREE.Vector3(px, py + 1.0, 0);
    }

    return {
      group,
      sunLight,
      solids,
      breakables,
      movingPlatforms,
      crumblePlatforms,
      bouncePads,
      speedRings,
      powerUps,
      coins,
      hazards,
      checkpoints,
      enemies,
      boss,
      portalGroup,
      portalPos,
      portalVortex,
      princessRig,
      princessCage,
      princessPos,
      clouds,
      torchLights,
      lavaMesh,
    };
  }

  private static create3DCloud(): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 });
    const parts = [
      [0, 0, 0, 1.4],
      [-1.15, -0.22, 0, 1.0],
      [1.15, -0.22, 0, 1.05],
      [0.45, 0.45, 0.25, 0.95],
    ];
    for (const [px, py, pz, r] of parts) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
      s.position.set(px, py, pz);
      g.add(s);
    }
    return g;
  }

  private static buildCheckpoint(group: THREE.Group, cp: CheckpointDef): Checkpoint3D {
    const x = pxToX(cp.x);
    const y = pxToY(cp.y);
    const cg = new THREE.Group();
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.62, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7, metalness: 0.3 }),
    );
    pedestal.position.y = 0.3;
    pedestal.castShadow = true;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.5 }),
    );
    pole.position.y = 1.2;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        emissive: '#334155',
        emissiveIntensity: 0.3,
        roughness: 0.18,
        metalness: 0.6,
      }),
    );
    crystal.position.y = 2.15;
    crystal.castShadow = true;
    const light = new THREE.PointLight('#facc15', 0, 8);
    light.position.y = 2.2;
    cg.add(pedestal, pole, crystal, light);
    cg.position.set(x, y, 0);
    group.add(cg);
    return { group: cg, crystal, light, x, y, activated: false };
  }

  private static buildEnemy(group: THREE.Group, def: EnemyDef): Enemy3D {
    const variant = def.variant ?? 'bug';
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const eg = new THREE.Group();

    const bodyCol =
      variant === 'bug'
        ? '#0d9488'
        : variant === 'spirit'
          ? '#22d3ee'
          : variant === 'cloud'
            ? '#4f46e5'
            : '#7e22ce';
    const mat = new THREE.MeshStandardMaterial({
      color: bodyCol,
      emissive: variant === 'spirit' ? '#0891b2' : variant === 'phantom' ? '#581c87' : '#000000',
      emissiveIntensity: variant === 'spirit' ? 0.45 : 0.2,
      roughness: 0.35,
      metalness: 0.22,
    });

    const core =
      variant === 'spirit'
        ? new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat)
        : new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 14), mat);
    core.castShadow = true;
    eg.add(core);

    // Sağa dönük gözler
    const eyeMat = new THREE.MeshBasicMaterial({ color: variant === 'phantom' ? '#fef08a' : '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    for (const sz of [-0.2, 0.2]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), eyeMat);
      eye.position.set(0.42, 0.14, sz);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pupilMat);
      pupil.position.set(0.51, 0.14, sz);
      eg.add(eye, pupil);
    }

    eg.position.set(x, y, 0);
    group.add(eg);

    return {
      group: eg,
      x,
      y,
      originY: y,
      minX: pxToX(def.minX),
      maxX: pxToX(def.maxX),
      speed: def.speed * WORLD_SCALE,
      direction: -1,
      flying: Boolean(def.flying),
      amplitude: (def.amplitude ?? 42) * WORLD_SCALE,
      phase: Math.random() * Math.PI * 2,
      defeated: false,
    };
  }

  private static buildBoss(group: THREE.Group, def: BossDef): Boss3D {
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const bg = new THREE.Group();

    const bodyMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.85, 0.9, 12, 20),
      new THREE.MeshStandardMaterial({
        color: '#581c87',
        emissive: '#3b0764',
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.55,
      }),
    );
    bodyMesh.position.y = 1.25;
    bodyMesh.castShadow = true;
    bg.add(bodyMesh);

    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.9, 1.5),
      new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.65 }),
    );
    cape.position.set(-0.78, 1.15, 0);
    cape.rotation.z = 0.25;
    bg.add(cape);

    const crownMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#ca8a04',
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.15,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.24, 16), crownMat);
    band.position.y = 2.45;
    bg.add(band);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), crownMat);
      tip.position.set(Math.cos(a) * 0.44, 2.72, Math.sin(a) * 0.44);
      bg.add(tip);
    }

    for (const sz of [-0.28, 0.28]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#fef08a' }),
      );
      eye.position.set(0.76, 1.65, sz);
      bg.add(eye);
    }

    bg.position.set(x, y, 0);
    group.add(bg);

    return {
      group: bg,
      x,
      y,
      vy: 0,
      minX: pxToX(def.minX),
      maxX: pxToX(def.maxX),
      direction: -1,
      hp: 3,
      maxHp: 3,
      hurtCooldownMs: 0,
      jumpTimerMs: 2200,
      defeated: false,
      onGround: false,
      bodyMesh,
    };
  }
}
