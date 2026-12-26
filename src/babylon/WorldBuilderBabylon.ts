import {
  Color3,
  Color4,
  DirectionalLight,
  GlowLayer,
  HDRCubeTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  PointLight,
  ShaderMaterial,
  ShadowGenerator,
  TransformNode,
  Vector3,
  VertexBuffer,
} from '@babylonjs/core';
import type { Scene } from '@babylonjs/core';
import { PLATFORM_DEPTH, WORLD_SCALE, pxToX, pxToY } from '../config/gameConfig';
import type {
  BossDef,
  CheckpointDef,
  CrumblePlatformDef,
  EnemyDef,
  LevelData,
  MovingPlatformDef,
  PowerUpType,
  ThemeId,
} from '../levels/LevelTypes';
import { AssetLoaderBabylon, type WorldAssetKey } from './AssetManifest';
import { CharacterActor3D } from './CharacterActor3D';
import { TexturesBabylon, type WorldPropMats } from './TexturesBabylon';

export interface SolidRect3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BreakableBlock3D {
  mesh: Mesh;
  visual?: TransformNode;
  x: number;
  y: number;
  size: number;
  hasStar: boolean;
  broken: boolean;
}

export interface MovingPlatform3D {
  node: TransformNode;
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
  mesh: Mesh;
  def: CrumblePlatformDef;
  originX: number;
  originY: number;
  width: number;
  height: number;
  state: 'solid' | 'shaking' | 'gone';
  timerMs: number;
}

export interface BouncePad3D {
  node: TransformNode;
  cushion: Mesh;
  x: number;
  y: number;
  power: number;
  bounceAnim: number;
}

export interface SpeedRing3D {
  node: TransformNode;
  x: number;
  y: number;
  collected: boolean;
}

export interface PowerUp3D {
  node: TransformNode;
  x: number;
  y: number;
  originY: number;
  type: PowerUpType;
  collected: boolean;
}

export interface Coin3D {
  mesh: Mesh;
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
  node: TransformNode;
  crystal: Mesh;
  light: PointLight;
  x: number;
  y: number;
  activated: boolean;
}

export interface Enemy3D {
  node: TransformNode;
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
  node: TransformNode;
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
  bodyMesh: Mesh;
}

export interface BuiltWorldBabylon {
  root: TransformNode;
  sunLight: DirectionalLight;
  shadowGen: ShadowGenerator;
  propMats: WorldPropMats;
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
  portalPos: Vector3 | null;
  portalVortex: Mesh | null;
  princessActor: CharacterActor3D | null;
  princessCage: TransformNode | null;
  princessPos: Vector3 | null;
  clouds: TransformNode[];
  torchLights: PointLight[];
  waterfallMats: PBRMaterial[];
  waterfallFoamMats: PBRMaterial[];
  foamRings: Mesh[];
  lavaMat: PBRMaterial | null;
  particleSystems: ParticleSystem[];
}

const MENU_WORLD_KEYS: readonly WorldAssetKey[] = [
  'island_chunk',
  'island_med',
  'tree_pixar_1',
  'tree_fruit',
  'tree_common_1',
  'bush_1',
  'bush_fruit',
  'flowers',
  'grass_1',
  'grass_2',
  'mushroom',
  'fence_mid',
  'sign_right',
  'farm_mill',
  'farm_house',
  'farm_well',
  'farm_hay',
  'cloud_1',
  'cloud_2',
  'rock_moss_1',
];

const LEVEL_WORLD_KEYS: readonly WorldAssetKey[] = [
  ...MENU_WORLD_KEYS,
  'tree_common_2',
  'tree_pine',
  'tree_birch',
  'plant_large',
  'ground_corner',
  'ground_side',
  'ground_center',
  'rock_platform_tall',
  'rock_moss_2',
  'bridge_mod',
  'moving_platform',
  'fence_corner',
  'spring',
  'crystal_cube',
  'brick_block',
  'star',
  'heart',
  'gem_blue',
  'gem_pink',
  'crystal_1',
  'spikes',
  'enemy_crab',
  'enemy_bee',
  'enemy_slime',
  'enemy_frog',
  'enemy_wasp',
];

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * SuperEva v4.0 — %100 Gerçek Sculpted CC0 3D Dünya İnşa Motoru!
 * İlkel küre/silindir/kutu ağaç, çalı, bulut, düşman ve düz renk zemin blokları kaldırıldı.
 * Yerine Quaternius CC0 Stylized Nature / Platformer / FarmVille (Değirmen, Ev, Kuyu, Çit)
 * `.glb` modelleri + Poly Haven gerçek 1K PBR kaya/çimen normal-map dokuları kullanılıyor!
 */
export class WorldBuilderBabylon {
  public static preloadMenuPack(scene: Scene): Promise<void> {
    return AssetLoaderBabylon.preloadKeys(MENU_WORLD_KEYS, scene);
  }

  public static preloadLevelPack(scene: Scene): Promise<void> {
    return AssetLoaderBabylon.preloadKeys(LEVEL_WORLD_KEYS, scene);
  }

  public static applyTriPlanarBoxUVs(
    mesh: Mesh,
    width: number,
    height: number,
    depth: number,
    tileSize = 4.6,
  ): void {
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const norm = mesh.getVerticesData(VertexBuffer.NormalKind);
    const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
    if (!pos || !norm || !uvs) return;
    const hw = width * 0.5;
    const hh = height * 0.5;
    const hd = depth * 0.5;
    const vCount = pos.length / 3;
    for (let i = 0; i < vCount; i += 1) {
      const px = pos[i * 3];
      const py = pos[i * 3 + 1];
      const pz = pos[i * 3 + 2];
      const ax = Math.abs(norm[i * 3]);
      const ay = Math.abs(norm[i * 3 + 1]);
      const az = Math.abs(norm[i * 3 + 2]);
      if (ay >= ax && ay >= az) {
        uvs[i * 2] = (px + hw) / tileSize;
        uvs[i * 2 + 1] = (pz + hd) / tileSize;
      } else if (az >= ax) {
        uvs[i * 2] = (px + hw) / tileSize;
        uvs[i * 2 + 1] = (py + hh) / tileSize;
      } else {
        uvs[i * 2] = (pz + hd) / tileSize;
        uvs[i * 2 + 1] = (py + hh) / tileSize;
      }
    }
    mesh.setVerticesData(VertexBuffer.UVKind, uvs);
  }

  public static scaleMeshUVs(mesh: Mesh, uRep: number, vRep: number): void {
    const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
    if (!uvs) return;
    for (let i = 0; i < uvs.length; i += 2) {
      uvs[i] *= uRep;
      uvs[i + 1] *= vRep;
    }
    mesh.setVerticesData(VertexBuffer.UVKind, uvs);
  }

  public static applyPixarSky(scene: Scene, theme: ThemeId): void {
    try {
      const envTex = new HDRCubeTexture(
        `./assets/env/hdri/${theme}.hdr`,
        scene,
        256,
        false,
        true,
        false,
        true,
        undefined,
        () => {
          if (!scene.isDisposed) {
            scene.createDefaultEnvironment({ createSkybox: false, createGround: false });
          }
        },
      );
      scene.environmentTexture = envTex;
    } catch {
      scene.createDefaultEnvironment({ createSkybox: false, createGround: false });
    }
    scene.environmentIntensity = theme === 'cave' ? 0.45 : theme === 'castle' ? 0.5 : 0.6;

    const skyColors: Record<ThemeId, [string, string, string]> = {
      meadow: ['#0b7ce0', '#4eb8ff', '#cceeff'],
      sky: ['#3b82f6', '#f472b6', '#fde68a'],
      cave: ['#0f172a', '#1e3a8a', '#0c4a6e'],
      castle: ['#2e1065', '#6b21a8', '#b45309'],
    };
    const [topHex, midHex, botHex] = skyColors[theme];

    const skyMat = new ShaderMaterial(
      'pixar_sky_mat',
      scene,
      {
        vertexSource: `
          precision highp float;
          attribute vec3 position;
          uniform mat4 worldViewProjection;
          varying vec3 vPos;
          void main(void) {
            vPos = position;
            gl_Position = worldViewProjection * vec4(position, 1.0);
          }
        `,
        fragmentSource: `
          precision highp float;
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 botColor;
          varying vec3 vPos;
          void main(void) {
            float h = clamp(normalize(vPos).y * 1.45 + 0.15, 0.0, 1.0);
            vec3 col = mix(botColor, midColor, smoothstep(0.0, 0.45, h));
            col = mix(col, topColor, smoothstep(0.38, 1.0, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      },
      { attributes: ['position'], uniforms: ['worldViewProjection', 'topColor', 'midColor', 'botColor'] },
    );
    skyMat.setColor3('topColor', Color3.FromHexString(topHex));
    skyMat.setColor3('midColor', Color3.FromHexString(midHex));
    skyMat.setColor3('botColor', Color3.FromHexString(botHex));
    skyMat.backFaceCulling = false;

    const dome = MeshBuilder.CreateSphere('pixar_sky_dome', { diameter: 900, segments: 24 }, scene);
    dome.material = skyMat;
    dome.infiniteDistance = true;
    dome.applyFog = false;
  }

  /** Gerçek sculpted 3D bulut (GLB). */
  private static placeCloud(
    parent: TransformNode,
    pos: Vector3,
    scale: number,
    variant: 0 | 1,
    scene: Scene,
  ): TransformNode {
    const key: WorldAssetKey = variant === 0 ? 'cloud_1' : 'cloud_2';
    const inst = AssetLoaderBabylon.instantiateSync(key, scene, parent, {
      targetHeight: 2.3 * scale,
      forceWhiteCloud: true,
      receiveShadows: false,
    });
    if (inst) {
      inst.node.position.copyFrom(pos);
      return inst.node;
    }
    const fb = MeshBuilder.CreateSphere('cloud_fb', { diameter: 2.4 * scale, segments: 12 }, scene);
    fb.position.copyFrom(pos);
    fb.parent = parent;
    return fb;
  }

  /** Gerçek sculpted 3D ağaç (Quaternius Tree / Tree_Fruit / CommonTree / Pine / Birch). */
  private static placeTree(
    parent: TransformNode,
    pos: Vector3,
    height: number,
    theme: ThemeId,
    seed: number,
    scene: Scene,
    shadowGen?: ShadowGenerator,
  ): void {
    const keys: WorldAssetKey[] =
      theme === 'sky'
        ? ['tree_birch', 'tree_fruit', 'tree_pixar_1']
        : theme === 'cave' || theme === 'castle'
          ? ['tree_pine', 'tree_common_2']
          : ['tree_fruit', 'tree_pixar_1', 'tree_common_1', 'tree_common_2'];
    const key = keys[Math.abs(seed) % keys.length];
    const inst = AssetLoaderBabylon.instantiateSync(key, scene, parent, {
      targetHeight: height,
      rotY: ((seed * 73) % 360) * (Math.PI / 180),
      shadowGen,
      receiveShadows: true,
    });
    if (inst) {
      inst.node.position.copyFrom(pos);
    }
  }

  /** Gerçek Poly Haven PBR kaya + taşan çimen şapkalı yüzen şelaleli FarmVille/Pixar adası! */
  private static buildFarmIsland(
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    theme: ThemeId,
    groundMats: { top: PBRMaterial; body: PBRMaterial },
    propMats: WorldPropMats,
    wfFoamMat: PBRMaterial,
    withWaterfall: boolean,
    farmProp: 'mill' | 'house' | 'well' | 'none',
    seed: number,
    scene: Scene,
  ): { mist: ParticleSystem | null; foamRing: Mesh | null } {
    const g = new TransformNode(`fisland_${seed}`, scene);
    g.position.set(x, y, z);
    g.parent = parent;

    const cliff = MeshBuilder.CreateCylinder(
      `fi_cliff_${seed}`,
      { diameterTop: width * 0.94, diameterBottom: width * 0.46, height, tessellation: 14 },
      scene,
    );
    cliff.position.y = -0.18;
    this.scaleMeshUVs(cliff, Math.max(2.2, width * 0.35), Math.max(1.2, height / 3.2));
    cliff.material = groundMats.body;
    cliff.receiveShadows = true;
    cliff.parent = g;

    const grassCap = MeshBuilder.CreateCylinder(
      `fi_grass_${seed}`,
      { diameterTop: width * 1.02, diameterBottom: width * 0.96, height: 0.78, tessellation: 16 },
      scene,
    );
    grassCap.position.y = height * 0.5 - 0.12;
    this.scaleMeshUVs(grassCap, Math.max(2.0, width * 0.28), 1.4);
    grassCap.material = groundMats.top;
    grassCap.receiveShadows = true;
    grassCap.parent = g;

    // Kaya kenar çıkıntıları (doğal uçurum silueti!)
    for (const side of [-1, 1]) {
      const ledge = AssetLoaderBabylon.instantiateSync(side > 0 ? 'rock_moss_1' : 'rock_moss_2', scene, g, {
        targetHeight: height * 0.34,
        rotY: seed + side,
        tintHex: '#b88656',
      });
      if (ledge) ledge.node.position.set(side * width * 0.34, -height * 0.12, -width * 0.18);
    }

    const topY = height * 0.5 + 0.26;

    // FarmVille atmosferi: değirmen, kır evi veya kuyu + ağaçlar + saman!
    if (farmProp === 'mill') {
      const mill = AssetLoaderBabylon.instantiateSync('farm_mill', scene, g, { targetHeight: 4.5, rotY: -0.35 });
      if (mill) mill.node.position.set(0.2, topY, 0.2);
      const hay = AssetLoaderBabylon.instantiateSync('farm_hay', scene, g, { targetHeight: 0.85 });
      if (hay) hay.node.position.set(-1.5, topY, -0.5);
    } else if (farmProp === 'house') {
      const house = AssetLoaderBabylon.instantiateSync('farm_house', scene, g, { targetHeight: 3.5, rotY: 0.28 });
      if (house) house.node.position.set(0, topY, 0.1);
      const bush = AssetLoaderBabylon.instantiateSync('bush_fruit', scene, g, { targetHeight: 1.0 });
      if (bush) bush.node.position.set(1.5, topY, -0.6);
    } else if (farmProp === 'well') {
      const well = AssetLoaderBabylon.instantiateSync('farm_well', scene, g, { targetHeight: 2.0 });
      if (well) well.node.position.set(0.3, topY, -0.3);
    }

    this.placeTree(g, new Vector3(-width * 0.28, topY, 0.3), 3.6 + (seed % 3) * 0.5, theme, seed + 5, scene);
    const bush = AssetLoaderBabylon.instantiateSync('bush_1', scene, g, { targetHeight: 0.95 });
    if (bush) bush.node.position.set(width * 0.28, topY, -0.2);

    if (withWaterfall) {
      const wfH = height + 9.2;
      const wf = MeshBuilder.CreatePlane('fi_wf', { width: width * 0.22, height: wfH }, scene);
      wf.position.set(width * 0.08, topY - wfH * 0.5 - 0.1, -width * 0.44);
      wf.material = propMats.waterfall;
      wf.parent = g;

      const wfFoam = MeshBuilder.CreatePlane('fi_wf_foam', { width: width * 0.15, height: wfH }, scene);
      wfFoam.position.set(width * 0.08, topY - wfH * 0.5 - 0.1, -width * 0.47);
      wfFoam.material = wfFoamMat;
      wfFoam.parent = g;

      const foamRing = MeshBuilder.CreateDisc(`fi_wf_ring_${seed}`, { radius: width * 0.24, tessellation: 24 }, scene);
      foamRing.rotation.x = Math.PI / 2;
      foamRing.position.set(width * 0.08, topY - wfH + 0.5, -width * 0.46);
      foamRing.material = propMats.waterfallFoamRing;
      foamRing.parent = g;

      const mist = new ParticleSystem(`fi_mist_${seed}`, 70, scene);
      mist.emitter = new Vector3(x + width * 0.08, y - height * 0.5, z - width * 0.46);
      mist.minEmitBox = new Vector3(-1.1, 0, -0.4);
      mist.maxEmitBox = new Vector3(1.1, 0.5, 0.4);
      mist.color1 = new Color4(0.92, 0.98, 1, 0.55);
      mist.color2 = new Color4(0.65, 0.9, 1, 0.3);
      mist.colorDead = new Color4(1, 1, 1, 0);
      mist.minSize = 0.65;
      mist.maxSize = 1.75;
      mist.emitRate = 20;
      mist.minLifeTime = 1.0;
      mist.maxLifeTime = 1.9;
      mist.direction1 = new Vector3(-0.8, 0.5, -0.3);
      mist.direction2 = new Vector3(0.8, 1.5, 0.3);
      mist.start();
      return { mist, foamRing };
    }
    return { mist: null, foamRing: null };
  }

  public static populateMenuDiorama(
    parent: TransformNode,
    propMats: WorldPropMats,
    scene: Scene,
  ): { foamRings: Mesh[]; wfFoamMat: PBRMaterial } {
    // Menü adasının kenarlarında gerçek 3D meyveli & yapraklı ağaçlar, çitler, çiçekler, mantarlar!
    this.placeTree(parent, new Vector3(-4.5, 0.24, 2.3), 5.0, 'meadow', 101, scene);
    this.placeTree(parent, new Vector3(4.5, 0.24, 2.3), 5.3, 'meadow', 202, scene);
    this.placeTree(parent, new Vector3(-5.6, 0.12, 0.2), 3.6, 'meadow', 303, scene);

    for (const [bx, bz, sc, key] of [
      [-3.1, 1.6, 1.1, 'bush_fruit'],
      [3.1, 1.5, 1.15, 'bush_1'],
      [-1.9, 2.5, 0.95, 'bush_1'],
      [2.0, 2.5, 0.95, 'bush_fruit'],
    ] as const) {
      const b = AssetLoaderBabylon.instantiateSync(key, scene, parent, { targetHeight: sc });
      if (b) b.node.position.set(bx, 0.24, bz);
    }

    // Ahşap çiftlik çitleri & yön tabelası
    for (const fx of [-2.4, -1.1, 0.2, 1.5]) {
      const fn = AssetLoaderBabylon.instantiateSync('fence_mid', scene, parent, {
        targetHeight: 0.92,
      });
      if (fn) fn.node.position.set(fx, 0.24, 2.45);
    }
    const sign = AssetLoaderBabylon.instantiateSync('sign_right', scene, parent, {
      targetHeight: 1.35,
      rotY: Math.PI - 0.22,
    });
    if (sign) sign.node.position.set(3.55, 0.24, 0.9);

    // Gerçek 3D çiçekler, çimen tutamları, mantarlar, saman balyası!
    const hay = AssetLoaderBabylon.instantiateSync('farm_hay', scene, parent, { targetHeight: 0.8 });
    if (hay) hay.node.position.set(-3.55, 0.24, -0.45);

    for (const [fx, fz, k, h] of [
      [-2.9, -1.2, 'flowers', 0.55],
      [2.9, -1.1, 'flowers', 0.58],
      [-0.8, -1.9, 'flowers', 0.52],
      [1.1, -1.85, 'flowers', 0.56],
      [-2.0, -1.5, 'grass_2', 0.45],
      [2.0, -1.4, 'grass_1', 0.45],
      [-3.8, 0.4, 'mushroom', 0.58],
      [3.7, 0.4, 'mushroom', 0.52],
      [0.1, -2.2, 'grass_2', 0.42],
    ] as const) {
      const obj = AssetLoaderBabylon.instantiateSync(k, scene, parent, { targetHeight: h });
      if (obj) obj.node.position.set(fx, 0.24, fz);
    }

    // Gerçek 3D pamuk bulutlar
    this.placeCloud(parent, new Vector3(-8.5, 7.6, 22), 1.35, 0, scene);
    this.placeCloud(parent, new Vector3(8.2, 7.2, 24), 1.45, 1, scene);
    this.placeCloud(parent, new Vector3(0, 9.6, 28), 1.15, 0, scene);

    const wfFoamMat = propMats.waterfall.clone('menu_wf_foam');
    if (wfFoamMat.albedoTexture) {
      const clonedTex = wfFoamMat.albedoTexture.clone();
      if (clonedTex) {
        wfFoamMat.albedoTexture = clonedTex;
        wfFoamMat.emissiveTexture = clonedTex;
      }
    }
    wfFoamMat.alpha = 0.55;

    const foamRings: Mesh[] = [];
    const menuGroundMats = TexturesBabylon.createThemeGround(scene, 'meadow');
    // Arka plan FarmVille yüzen şelaleli adalar (değirmen SuperEva başlığının altında temiz görünür!)
    const f1 = this.buildFarmIsland(
      parent, 0.3, 1.35, 19, 8.2, 4.8, 'meadow', menuGroundMats, propMats, wfFoamMat, true, 'mill', 777, scene,
    );
    if (f1.foamRing) foamRings.push(f1.foamRing);
    this.buildFarmIsland(
      parent, -11.2, 2.2, 21, 7.4, 4.4, 'meadow', menuGroundMats, propMats, wfFoamMat, false, 'house', 888, scene,
    );
    const f3 = this.buildFarmIsland(
      parent, 11.4, 2.4, 22, 7.4, 4.6, 'meadow', menuGroundMats, propMats, wfFoamMat, true, 'well', 999, scene,
    );
    if (f3.foamRing) foamRings.push(f3.foamRing);

    return { foamRings, wfFoamMat };
  }

  public static buildPowerUpMesh(type: PowerUpType, scene: Scene): TransformNode {
    const n = new TransformNode(`pu_${type}_${Math.random()}`, scene);
    const key: WorldAssetKey = type === 'star_power' ? 'star' : type === 'shield' ? 'gem_blue' : 'heart';
    const inst = AssetLoaderBabylon.instantiateSync(key, scene, n, {
      targetHeight: 0.92,
      alignBottom: false,
      emissiveBoost: 0.42,
    });
    if (!inst) {
      const s = MeshBuilder.CreatePolyhedron(`pu_fb_${type}`, { type: 1, size: 0.48 }, scene);
      s.parent = n;
    }
    const pl = new PointLight('pu_l', Vector3.Zero(), scene);
    pl.diffuse = Color3.FromHexString(type === 'star_power' ? '#facc15' : type === 'shield' ? '#22d3ee' : '#fb7185');
    pl.intensity = 2.0;
    pl.range = 6;
    pl.parent = n;
    return n;
  }

  public static async buildLevel(level: LevelData, scene: Scene): Promise<BuiltWorldBabylon> {
    const theme = level.theme;
    const rand = seededRand(level.id * 997 + 13);
    const root = new TransformNode(`world_${level.id}`, scene);

    // 1. Gerçek 3D GLB varlık paketini tek seferde paralel önyükle!
    await this.preloadLevelPack(scene);
    this.applyPixarSky(scene, theme.id);

    const hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, -0.4), scene);
    hemi.intensity = theme.id === 'cave' ? 0.58 : theme.id === 'castle' ? 0.62 : 0.72;
    hemi.diffuse = Color3.FromHexString(
      theme.id === 'castle' ? '#fbcfe8' : theme.id === 'cave' ? '#bae6fd' : '#e6f4ff',
    );
    hemi.groundColor = Color3.FromHexString(
      theme.id === 'meadow' ? '#48962e' : theme.id === 'cave' ? '#1e3a8a' : '#3b1d70',
    );

    const sunLight = new DirectionalLight('sun', new Vector3(-0.35, -0.78, 0.48), scene);
    sunLight.position = new Vector3(12, 26, -16);
    sunLight.intensity = theme.id === 'cave' ? 1.25 : theme.id === 'castle' ? 1.45 : 1.75;
    sunLight.diffuse = Color3.FromHexString('#fff4d6');
    sunLight.shadowMinZ = 1;
    sunLight.shadowMaxZ = 70;

    const shadowGen = new ShadowGenerator(2048, sunLight);
    shadowGen.usePercentageCloserFiltering = true;
    shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadowGen.bias = 0.0008;
    shadowGen.normalBias = 0.025;

    const glow = new GlowLayer('glow', scene, { blurKernelSize: 32, mainTextureFixedSize: 512 });
    glow.intensity = theme.id === 'cave' ? 0.65 : 0.4;

    const groundMats = TexturesBabylon.createThemeGround(scene, theme.id);
    const propMats = TexturesBabylon.createPropMaterials(scene);
    const worldM = level.worldWidth * WORLD_SCALE;

    const torchLights: PointLight[] = [];
    const waterfallMats: PBRMaterial[] = [propMats.waterfall];
    const waterfallFoamMats: PBRMaterial[] = [];
    const foamRings: Mesh[] = [];
    const particleSystems: ParticleSystem[] = [];
    const clouds: TransformNode[] = [];
    let lavaMat: PBRMaterial | null = null;

    const wfFoamMat = propMats.waterfall.clone('lvl_wf_foam');
    if (wfFoamMat.albedoTexture) {
      const clonedTex = wfFoamMat.albedoTexture.clone();
      if (clonedTex) {
        wfFoamMat.albedoTexture = clonedTex;
        wfFoamMat.emissiveTexture = clonedTex;
      }
    }
    wfFoamMat.alpha = 0.52;
    waterfallFoamMats.push(wfFoamMat);

    // 2. Gerçek 3D bulutlar
    if (theme.id === 'meadow' || theme.id === 'sky') {
      for (let x = -12; x < worldM + 25; x += 22) {
        const cl = this.placeCloud(
          root,
          new Vector3(x + (rand() - 0.5) * 6, 10.6 + rand() * 3.8, 22 + rand() * 12),
          0.95 + rand() * 0.55,
          Math.floor(rand() * 2) as 0 | 1,
          scene,
        );
        clouds.push(cl);
      }
    }

    // 3. Uzak göl & güneşli tepeler (SU KESİNLİKLE z >= +9 arkasında!)
    if (theme.id !== 'castle') {
      const lakeMat = new PBRMaterial('valley_lake', scene);
      lakeMat.albedoColor = Color3.FromHexString(theme.id === 'cave' ? '#0284c7' : '#0ea5e9');
      lakeMat.emissiveColor = Color3.FromHexString(theme.id === 'cave' ? '#082f49' : '#0369a1');
      lakeMat.roughness = 0.18;
      lakeMat.metallic = 0.2;
      lakeMat.alpha = 0.92;
      const lake = MeshBuilder.CreateBox('valley_river', { width: worldM + 120, height: 0.9, depth: 50 }, scene);
      lake.position.set(worldM * 0.5, -2.4, 34);
      lake.material = lakeMat;
      lake.parent = root;

      for (let hx = -18; hx < worldM + 35; hx += 24) {
        const hill = MeshBuilder.CreateSphere(`dist_hill_${hx}`, { diameter: 30, segments: 14 }, scene);
        hill.scaling.set(1.4, 0.36 + rand() * 0.14, 0.8);
        hill.position.set(hx, -4.2, 32 + rand() * 10);
        hill.material = groundMats.top;
        hill.parent = root;
      }
    }

    // Arka plan FarmVille yüzen şelaleli adaları!
    const farmCycle: ('mill' | 'house' | 'well' | 'none')[] = ['mill', 'house', 'well', 'none'];
    let islIdx = 0;
    for (let x = 14; x < worldM + 20; x += 22) {
      const hasWf = (theme.id === 'meadow' || theme.id === 'sky') && islIdx % 2 === 0;
      const builtIsl = this.buildFarmIsland(
        root,
        x + (rand() - 0.5) * 4,
        4.4 + rand() * 2.0,
        17 + rand() * 10,
        7.8 + rand() * 2.5,
        4.6 + rand() * 2.2,
        theme.id,
        groundMats,
        propMats,
        wfFoamMat,
        hasWf,
        theme.id === 'meadow' ? farmCycle[islIdx % farmCycle.length] : 'none',
        Math.floor(x * 13 + 7),
        scene,
      );
      islIdx += 1;
      if (builtIsl.mist) particleSystems.push(builtIsl.mist);
      if (builtIsl.foamRing) foamRings.push(builtIsl.foamRing);
    }

    // Güneş tozu partikülleri
    const motes = new ParticleSystem('sun_motes', 80, scene);
    motes.emitter = new Vector3(worldM * 0.5, 5.5, -1);
    motes.minEmitBox = new Vector3(-worldM * 0.55, -3, -2);
    motes.maxEmitBox = new Vector3(worldM * 0.55, 6, 8);
    motes.color1 =
      theme.id === 'cave'
        ? new Color4(0.3, 0.9, 1, 0.75)
        : theme.id === 'castle'
          ? new Color4(1, 0.6, 0.2, 0.75)
          : new Color4(1, 0.96, 0.55, 0.65);
    motes.color2 = new Color4(1, 1, 1, 0.3);
    motes.colorDead = new Color4(1, 1, 1, 0);
    motes.minSize = 0.06;
    motes.maxSize = 0.16;
    motes.emitRate = 12;
    motes.minLifeTime = 4.0;
    motes.maxLifeTime = 7.0;
    motes.direction1 = new Vector3(-0.3, 0.15, -0.2);
    motes.direction2 = new Vector3(0.3, 0.45, 0.2);
    motes.start();
    particleSystems.push(motes);

    if (theme.id === 'castle') {
      lavaMat = new PBRMaterial('lava_mat', scene);
      lavaMat.albedoColor = Color3.FromHexString('#f97316');
      lavaMat.emissiveColor = Color3.FromHexString('#ea580c');
      lavaMat.roughness = 0.25;
      const lava = MeshBuilder.CreateBox('lava_sea', { width: worldM + 60, height: 1.2, depth: 36 }, scene);
      lava.position.set(worldM * 0.5, -2.2, 6);
      lava.material = lavaMat;
      lava.parent = root;
      for (let x = 8; x < worldM; x += 18) {
        const tl = new PointLight(`torch_${x}`, new Vector3(x, 2.4, 3.2), scene);
        tl.diffuse = Color3.FromHexString('#fb923c');
        tl.intensity = 2.8;
        tl.range = 14;
        tl.parent = root;
        torchLights.push(tl);
      }
    }

    // 4. Oynanabilir Gerçek Sculpted 3D Platformlar (Physics solids AABB %100 aynı!)
    const solids: SolidRect3D[] = [];
    for (const p of level.platforms) {
      const w = p.width * WORLD_SCALE;
      const h = Math.max(0.65, p.height * WORLD_SCALE);
      const cx = pxToX(p.x) + w / 2;
      const topY = pxToY(p.y);

      if (p.style === 'ledge') {
        // Sağlam Poly Haven ahşap güverte + yan korkuluk direkleri (içi boş görünmez!)
        const plank = MeshBuilder.CreateBox(
          `bridge_${p.x}`,
          { width: w, height: h, depth: PLATFORM_DEPTH * 0.92 },
          scene,
        );
        plank.position.set(cx, topY - h / 2, 0);
        this.applyTriPlanarBoxUVs(plank, w, h, PLATFORM_DEPTH * 0.92, 3.0);
        plank.material = groundMats.bridgeWood;
        plank.receiveShadows = true;
        plank.parent = root;
        shadowGen.addShadowCaster(plank, false);
        const rail = MeshBuilder.CreateBox(
          `bridge_rail_${p.x}`,
          { width: w + 0.14, height: 0.22, depth: PLATFORM_DEPTH * 0.98 },
          scene,
        );
        rail.position.set(cx, topY - h + 0.08, 0);
        rail.material = groundMats.brickTrim;
        rail.parent = root;
        for (const sx of [-w / 2 + 0.3, 0, w / 2 - 0.3]) {
          const post = AssetLoaderBabylon.instantiateSync('fence_mid', scene, root, {
            targetHeight: 0.72,
          });
          if (post) post.node.position.set(cx + sx, topY, PLATFORM_DEPTH * 0.42);
        }
      } else {
        // Gerçek Poly Haven 1K PBR kaya uçurum gövdesi (aşağı y=-20'ye kadar sağlam iner!)
        const visualH = topY + 20;
        const visualCy = topY - visualH / 2;
        const body = MeshBuilder.CreateBox(
          `plat_${p.x}`,
          { width: w, height: visualH, depth: PLATFORM_DEPTH },
          scene,
        );
        body.position.set(cx, visualCy, 0);
        this.applyTriPlanarBoxUVs(body, w, visualH, PLATFORM_DEPTH, 4.8);
        body.material = groundMats.body;
        body.alwaysSelectAsActiveMesh = true;
        body.receiveShadows = true;
        body.parent = root;

        // Gerçek Poly Haven 1K PBR çimen üst şapka
        const crustH = 0.52;
        const crust = MeshBuilder.CreateBox(
          `crust_${p.x}`,
          { width: w + 0.24, height: crustH, depth: PLATFORM_DEPTH + 0.34 },
          scene,
        );
        crust.position.set(cx, topY - crustH / 2 + 0.05, 0);
        this.applyTriPlanarBoxUVs(crust, w + 0.24, crustH, PLATFORM_DEPTH + 0.34, 3.6);
        crust.material = groundMats.top;
        crust.receiveShadows = true;
        crust.parent = root;
        shadowGen.addShadowCaster(crust, false);

        // Ön uçurum yüzüne sıcak kumtaşı renkli sculpted 3D kaya çıkıntıları (çimene taşmaz!)
        for (let rx = -w * 0.4; rx <= w * 0.4; rx += 6.2) {
          const rkKey: WorldAssetKey = rand() > 0.5 ? 'rock_moss_1' : 'rock_moss_2';
          const rk = AssetLoaderBabylon.instantiateSync(rkKey, scene, root, {
            targetHeight: 1.2 + rand() * 0.55,
            rotY: rand() * Math.PI * 2,
            tintHex: theme.id === 'meadow' ? '#b07b4d' : theme.id === 'cave' ? '#3d5185' : '#6b5882',
          });
          if (rk) rk.node.position.set(cx + rx, topY - 2.65 - rand() * 1.4, -PLATFORM_DEPTH * 0.42);
        }

        // Gerçek 3D sculpted ağaçlar, meyveli çalılar, çitler, tabela, çiçekler, mantarlar!
        if (theme.id === 'meadow' || theme.id === 'sky') {
          if (w >= 8) {
            this.placeTree(
              root,
              new Vector3(cx - w * 0.34, topY, PLATFORM_DEPTH * 0.58 + 0.8),
              6.6 + rand() * 1.4,
              theme.id,
              Math.floor(cx * 11 + 3),
              scene,
              shadowGen,
            );
            this.placeTree(
              root,
              new Vector3(cx + w * 0.34, topY, PLATFORM_DEPTH * 0.58 + 0.9),
              6.2 + rand() * 1.4,
              theme.id,
              Math.floor(cx * 17 + 5),
              scene,
              shadowGen,
            );
            // Modüler gerçek 3D çiftlik çitleri
            for (let fi = 0; fi < 3; fi += 1) {
              const fn = AssetLoaderBabylon.instantiateSync('fence_mid', scene, root, { targetHeight: 0.95 });
              if (fn) fn.node.position.set(cx - 2.6 + fi * 1.55, topY, PLATFORM_DEPTH * 0.46);
            }
            if (p.x === 0) {
              const sign = AssetLoaderBabylon.instantiateSync('sign_right', scene, root, { targetHeight: 1.38, rotY: Math.PI });
              if (sign) sign.node.position.set(cx - w * 0.44, topY, PLATFORM_DEPTH * 0.42);
              const hay = AssetLoaderBabylon.instantiateSync('farm_hay', scene, root, { targetHeight: 0.85 });
              if (hay) hay.node.position.set(cx - w * 0.24, topY, PLATFORM_DEPTH * 0.4);
            }
          }
          for (let ox = -w * 0.42; ox <= w * 0.42; ox += 3.6) {
            const decoKey: WorldAssetKey = rand() > 0.4 ? 'flowers' : 'mushroom';
            const d = AssetLoaderBabylon.instantiateSync(decoKey, scene, root, {
              targetHeight: decoKey === 'flowers' ? 0.62 : 0.6,
              rotY: rand() * Math.PI * 2,
            });
            if (d) d.node.position.set(cx + ox, topY, -PLATFORM_DEPTH * 0.34 + (rand() - 0.5) * 0.45);

            if (rand() > 0.5) {
              const bKey: WorldAssetKey = rand() > 0.45 ? 'bush_fruit' : 'bush_1';
              const b = AssetLoaderBabylon.instantiateSync(bKey, scene, root, { targetHeight: 1.05 + rand() * 0.25 });
              if (b) b.node.position.set(cx + ox + 0.9, topY, PLATFORM_DEPTH * 0.46);
            }
          }
        }
      }

      solids.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minY: p.style !== 'ledge' ? -20 : topY - h,
        maxY: topY,
      });
    }

    // 5. Kırılabilir Hazine Sandıkları (`crystal_cube.glb`) & Tuğla Bloklar (`brick_block.glb`)!
    const breakables: BreakableBlock3D[] = [];
    for (const b of level.breakableBricks) {
      const bx = pxToX(b.x + 22);
      const by = pxToY(b.y + 22);
      const hitMesh = MeshBuilder.CreateBox(`blk_hit_${b.x}_${b.y}`, { width: 0.96, height: 0.96, depth: 1.0 }, scene);
      hitMesh.position.set(bx, by, 0);
      hitMesh.isVisible = false;
      hitMesh.parent = root;

      let visual: TransformNode | undefined;
      if (b.hasStar) {
        const chest = AssetLoaderBabylon.instantiateSync('crystal_cube', scene, root, {
          targetHeight: 0.95,
          alignBottom: false,
          shadowGen,
          glow,
        });
        if (chest) {
          chest.node.position.set(bx, by, 0);
          const gem = AssetLoaderBabylon.instantiateSync('gem_pink', scene, chest.node, {
            targetHeight: 0.52,
            alignBottom: false,
            glow,
            emissiveBoost: 0.65,
          });
          if (gem) gem.node.position.set(0, 0.78, 0);
          visual = chest.node;
        }
      } else {
        const brk = AssetLoaderBabylon.instantiateSync('brick_block', scene, root, {
          targetWidth: 0.98,
          targetHeight: 0.98,
          targetDepth: 1.02,
          alignBottom: false,
          shadowGen,
        });
        if (brk) {
          brk.node.position.set(bx, by, 0);
          visual = brk.node;
        }
      }
      if (!visual) {
        hitMesh.isVisible = true;
        hitMesh.material = b.hasStar ? propMats.starCubeCore : propMats.runeBlock;
        glow.addIncludedOnlyMesh(hitMesh);
      }
      breakables.push({ mesh: hitMesh, visual, x: bx, y: by, size: 0.96, hasStar: Boolean(b.hasStar), broken: false });
    }

    // 6. Gerçek 3D Hareketli Platformlar (`moving_platform.glb`)
    const movingPlatforms: MovingPlatform3D[] = [];
    for (const mp of level.movingPlatforms) {
      const w = mp.width * WORLD_SCALE;
      const h = 0.52;
      const ox = pxToX(mp.x);
      const oy = pxToY(mp.y);
      const node = new TransformNode(`mp_${mp.x}`, scene);
      node.position.set(ox, oy, 0);
      node.parent = root;
      const inst = AssetLoaderBabylon.instantiateSync('moving_platform', scene, node, {
        targetWidth: w,
        targetHeight: 0.75,
        targetDepth: 2.5,
        alignBottom: false,
        shadowGen,
      });
      if (!inst) {
        const deck = MeshBuilder.CreateBox(`mpd_${mp.x}`, { width: w, height: h, depth: 2.5 }, scene);
        deck.material = groundMats.bridgeWood;
        deck.parent = node;
      }
      movingPlatforms.push({
        node,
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

    // 7. Çöken Platformlar
    const crumblePlatforms: CrumblePlatform3D[] = [];
    for (const cp of level.crumblePlatforms) {
      const w = (cp.width ?? 110) * WORLD_SCALE;
      const h = 0.58;
      const ox = pxToX(cp.x);
      const oy = pxToY(cp.y);
      const mesh = MeshBuilder.CreateBox(`cr_${cp.x}`, { width: w, height: h, depth: 2.4 }, scene);
      mesh.position.set(ox, oy, 0);
      mesh.material = propMats.crumble;
      mesh.receiveShadows = true;
      mesh.parent = root;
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

    // 8. Gerçek 3D Animasyonlu Zıplatma Yay Pedi (`spring.glb` / `Bouncer.glb`)!
    const bouncePads: BouncePad3D[] = level.bouncePads.map((bp) => {
      const bx = pxToX(bp.x);
      const by = pxToY(bp.y);
      const node = new TransformNode(`bp_${bx}`, scene);
      node.position.set(bx, by, 0);
      node.parent = root;
      const dummyCushion = MeshBuilder.CreateCylinder(`bpc_${bx}`, { diameter: 0.1, height: 0.1 }, scene);
      dummyCushion.isVisible = false;
      dummyCushion.parent = node;

      const glb = AssetLoaderBabylon.instantiateSync('spring', scene, node, {
        targetHeight: 0.78,
        shadowGen,
        playAnim: ['Idle'],
      });
      if (!glb) {
        dummyCushion.isVisible = true;
        dummyCushion.scaling.set(14, 2, 14);
        dummyCushion.position.y = 0.4;
        dummyCushion.material = propMats.bouncePad;
      }
      return {
        node,
        cushion: dummyCushion,
        x: bx,
        y: by,
        power: Math.abs(bp.power ?? -780) * WORLD_SCALE * 1.15,
        bounceAnim: 0,
      };
    });

    // 9. Hız Halkaları
    const speedRings: SpeedRing3D[] = [];
    for (const sr of level.speedRings) {
      const sx = pxToX(sr.x);
      const sy = pxToY(sr.y);
      const node = new TransformNode(`sr_${sr.x}`, scene);
      node.position.set(sx, sy, 0);
      node.parent = root;
      const ring = MeshBuilder.CreateTorus(
        `srr_${sr.x}`,
        { diameter: 1.75, thickness: 0.24, tessellation: 28 },
        scene,
      );
      ring.material = propMats.hoverGlow;
      ring.parent = node;
      glow.addIncludedOnlyMesh(ring);
      speedRings.push({ node, x: sx, y: sy, collected: false });
    }

    // 10. Gerçek 3D Güçlendirmeler (`star`, `gem_blue`, `heart`)
    const powerUps: PowerUp3D[] = [];
    for (const pu of level.powerUps) {
      const px = pxToX(pu.x);
      const py = pxToY(pu.y);
      const node = this.buildPowerUpMesh(pu.type, scene);
      node.position.set(px, py, 0);
      node.parent = root;
      for (const ch of node.getChildMeshes()) {
        if (ch instanceof Mesh) glow.addIncludedOnlyMesh(ch);
      }
      powerUps.push({ node, x: px, y: py, originY: py, type: pu.type, collected: false });
    }

    // 11. Gerçek 3D Sculpted Altın Yıldızlar (`star.glb`)!
    const coins: Coin3D[] = [];
    for (const c of level.coins) {
      const cx = pxToX(c.x);
      const cy = pxToY(c.y);
      const pivot = MeshBuilder.CreateBox(`star_p_${c.x}_${c.y}`, { size: 0.01 }, scene);
      pivot.isVisible = false;
      pivot.position.set(cx, cy, 0);
      pivot.parent = root;
      const inst = AssetLoaderBabylon.instantiateSync('star', scene, pivot, {
        targetHeight: 0.78,
        alignBottom: false,
        glow,
        tintHex: '#ffd43b',
        emissiveBoost: 0.45,
      });
      if (!inst) {
        pivot.isVisible = true;
        pivot.scaling.set(45, 45, 45);
        pivot.material = propMats.goldCoin;
      }
      coins.push({
        mesh: pivot,
        x: cx,
        y: cy,
        originY: cy,
        value: c.value ?? 100,
        phase: rand() * Math.PI * 2,
        collected: false,
      });
    }

    // 12. Gerçek 3D Dikenler (`spikes.glb`)
    const hazards: Hazard3D[] = [];
    for (const hz of level.hazards) {
      const hx = pxToX(hz.x);
      const hy = pxToY(hz.y);
      const count = hz.count ?? 3;
      const w = count * 0.62;
      const sp = AssetLoaderBabylon.instantiateSync('spikes', scene, root, {
        targetWidth: w,
        targetHeight: 0.85,
        targetDepth: 1.0,
      });
      if (sp) {
        sp.node.position.set(hx + w * 0.5, hy, 0);
      }
      hazards.push({ minX: hx, maxX: hx + w, minY: hy, maxY: hy + 0.85 });
    }

    // 13. Kontrol Noktaları (`crystal_1.glb` + `rock_moss_1.glb`)
    const checkpoints: Checkpoint3D[] = level.checkpoints.map((cp) => {
      const builtCp = this.buildCheckpoint(root, cp, scene, glow);
      return builtCp;
    });

    // 14. Gerçek 3D Animasyonlu Düşmanlar (`Crab`, `Bee`, `Slime`, `Frog`, `Wasp`) & Boss
    const enemies: Enemy3D[] = level.enemies.map((e) => this.buildEnemy(root, e, scene, shadowGen));
    const boss = level.boss ? this.buildBoss(root, level.boss, scene, shadowGen) : null;

    // 15. Portal veya Felekşan (Gerçek 3D İskeletli!)
    let portalPos: Vector3 | null = null;
    let portalVortex: Mesh | null = null;
    let princessActor: CharacterActor3D | null = null;
    let princessCage: TransformNode | null = null;
    let princessPos: Vector3 | null = null;

    if (level.goal.type === 'portal') {
      const gx = pxToX(level.goal.x);
      const gy = pxToY(level.goal.y);
      portalPos = new Vector3(gx, gy, 0);
      const arch = MeshBuilder.CreateTorus(
        'portal_arch',
        { diameter: 3.1, thickness: 0.42, tessellation: 32 },
        scene,
      );
      arch.position.copyFrom(portalPos);
      arch.material = propMats.portalArch;
      arch.parent = root;
      portalVortex = MeshBuilder.CreateDisc('portal_vortex', { radius: 1.32, tessellation: 24 }, scene);
      portalVortex.position.copyFrom(portalPos);
      portalVortex.material = propMats.portalVortex;
      portalVortex.parent = root;
      glow.addIncludedOnlyMesh(portalVortex);
    } else {
      const px = pxToX(level.goal.x);
      const py = pxToY(level.goal.y);
      princessPos = new Vector3(px, py, 0);
      princessActor = new CharacterActor3D('feleksan', scene, shadowGen);
      princessActor.root.position.set(px, py, 0);
      princessActor.root.parent = root;
      await princessActor.waitUntilReady();

      princessCage = new TransformNode('princess_cage', scene);
      princessCage.position.set(px, py + 1.15, 0);
      princessCage.parent = root;
      const barMat = new PBRMaterial('cage_bar', scene);
      barMat.albedoColor = Color3.FromHexString('#cbd5e1');
      barMat.metallic = 0.85;
      barMat.roughness = 0.25;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const bar = MeshBuilder.CreateCylinder(`cbar_${i}`, { diameter: 0.08, height: 2.5, tessellation: 8 }, scene);
        bar.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95);
        bar.material = barMat;
        bar.parent = princessCage;
      }
    }

    return {
      root,
      sunLight,
      shadowGen,
      propMats,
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
      portalPos,
      portalVortex,
      princessActor,
      princessCage,
      princessPos,
      clouds,
      torchLights,
      waterfallMats,
      waterfallFoamMats,
      foamRings,
      lavaMat,
      particleSystems,
    };
  }

  private static buildCheckpoint(
    root: TransformNode,
    cp: CheckpointDef,
    scene: Scene,
    glow: GlowLayer,
  ): Checkpoint3D {
    const x = pxToX(cp.x);
    const y = pxToY(cp.y);
    const node = new TransformNode(`cp_${cp.x}`, scene);
    node.position.set(x, y, 0);
    node.parent = root;

    AssetLoaderBabylon.instantiateSync('rock_moss_1', scene, node, { targetHeight: 0.8 });

    const crystal = MeshBuilder.CreatePolyhedron(`cpc_${cp.x}`, { type: 1, size: 0.42 }, scene);
    crystal.position.y = 1.7;
    const cm = new PBRMaterial(`cpcm_${cp.x}`, scene);
    cm.albedoColor = Color3.FromHexString('#38bdf8');
    cm.emissiveColor = Color3.FromHexString('#0284c7');
    cm.metallic = 0.35;
    cm.roughness = 0.16;
    crystal.material = cm;
    crystal.parent = node;
    glow.addIncludedOnlyMesh(crystal);

    const light = new PointLight(`cpl_${cp.x}`, new Vector3(0, 1.9, 0), scene);
    light.diffuse = Color3.FromHexString('#facc15');
    light.intensity = 0;
    light.range = 9;
    light.parent = node;
    return { node, crystal, light, x, y, activated: false };
  }

  private static buildEnemy(
    root: TransformNode,
    def: EnemyDef,
    scene: Scene,
    shadowGen: ShadowGenerator,
  ): Enemy3D {
    const variant = def.variant ?? 'bug';
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const node = new TransformNode(`en_${def.x}`, scene);
    node.position.set(x, y, 0);
    node.parent = root;

    const modelMap: Record<string, { key: WorldAssetKey; h: number; anim: readonly string[] }> = {
      bug: { key: 'enemy_frog', h: 0.92, anim: ['Idle', 'Walk', 'Jump'] },
      spirit: { key: 'enemy_bee', h: 0.82, anim: ['Flying', 'Idle'] },
      cloud: { key: 'enemy_wasp', h: 0.84, anim: ['Flying', 'Idle'] },
      slime: { key: 'enemy_slime', h: 0.85, anim: ['Idle', 'Walk'] },
    };
    const spec = modelMap[variant] ?? { key: 'enemy_crab', h: 0.88, anim: ['Idle', 'Walk'] };

    const inst = AssetLoaderBabylon.instantiateSync(spec.key, scene, node, {
      targetHeight: spec.h,
      alignBottom: false,
      shadowGen,
      playAnim: spec.anim,
      rotY: Math.PI / 2,
    });
    if (!inst) {
      const fb = MeshBuilder.CreateSphere(`en_fb_${def.x}`, { diameter: 0.95 }, scene);
      fb.parent = node;
    }

    return {
      node,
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

  private static buildBoss(
    root: TransformNode,
    def: BossDef,
    scene: Scene,
    shadowGen: ShadowGenerator,
  ): Boss3D {
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const node = new TransformNode('boss_shadow_king', scene);
    node.position.set(x, y, 0);
    node.parent = root;

    const bm = new PBRMaterial('boss_mat', scene);
    bm.albedoColor = Color3.FromHexString('#7e22ce');
    bm.emissiveColor = Color3.FromHexString('#3b0764');
    bm.metallic = 0.2;
    bm.roughness = 0.3;

    const bodyMesh = MeshBuilder.CreateCapsule('boss_body', { radius: 0.9, height: 2.5 }, scene);
    bodyMesh.position.y = 1.25;
    bodyMesh.material = bm;
    bodyMesh.parent = node;
    shadowGen.addShadowCaster(bodyMesh, false);

    const crownMat = new PBRMaterial('bcrown_mat', scene);
    crownMat.albedoColor = Color3.FromHexString('#ffd43b');
    crownMat.emissiveColor = Color3.FromHexString('#b45309');
    crownMat.metallic = 0.85;
    crownMat.roughness = 0.18;
    const crown = MeshBuilder.CreateCylinder(
      'bcrown',
      { diameterTop: 1.32, diameterBottom: 1.0, height: 0.48, tessellation: 10 },
      scene,
    );
    crown.position.y = 2.65;
    crown.material = crownMat;
    crown.parent = node;

    const eyeMat = new PBRMaterial('beye_mat', scene);
    eyeMat.albedoColor = Color3.FromHexString('#fef08a');
    eyeMat.emissiveColor = Color3.FromHexString('#facc15');
    for (const sz of [-0.32, 0.32]) {
      const e = MeshBuilder.CreateSphere(`beye_${sz}`, { diameter: 0.32, segments: 12 }, scene);
      e.position.set(0.75, 1.7, sz);
      e.material = eyeMat;
      e.parent = node;
    }

    return {
      node,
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
