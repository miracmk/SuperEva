import {
  Color3,
  Color4,
  DirectionalLight,
  GlowLayer,
  HDRCubeTexture,
  HemisphericLight,
  Matrix,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  PointLight,
  Quaternion,
  ShaderMaterial,
  ShadowGenerator,
  TransformNode,
  Vector3,
  VertexBuffer,
  VertexData,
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
import { TexturesBabylon, type ThemeGroundMats, type WorldPropMats } from './TexturesBabylon';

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

const MENU_WORLD_KEYS: readonly WorldAssetKey[] = ['cloud_1', 'cloud_2', 'sign_right'];
const LEVEL_WORLD_KEYS: readonly WorldAssetKey[] = [
  'cloud_1',
  'cloud_2',
  'sign_right',
  'spikes',
  'heart',
  'gem_blue',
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
 * Konsept A çiçekleri (beyaz papatya, sarı düğün çiçeği, pembe kır çiçeği)
 * ve canlı bahar çimen tutamları için Thin-Instance toplayıcı (mobil ultra hızlı!).
 */
class FoliageInstancer {
  private readonly petalMeshes: Mesh[] = [];
  private readonly centerMesh: Mesh;
  private readonly tuftMesh: Mesh;
  private readonly petalMats: Matrix[][] = [[], [], [], []];
  private readonly centerMats: Matrix[] = [];
  private readonly tuftMats: Matrix[] = [];

  constructor(parent: TransformNode, scene: Scene) {
    const palette = ['#ffffff', '#fde047', '#fb7185', '#f9a8d4'];
    for (let i = 0; i < palette.length; i += 1) {
      const mat = new PBRMaterial(`ca_petal_mat_${i}`, scene);
      mat.albedoColor = Color3.FromHexString(palette[i]);
      mat.emissiveColor = mat.albedoColor.scale(0.24);
      mat.roughness = 0.55;
      const m = MeshBuilder.CreateSphere(`ca_petal_${i}`, { diameter: 0.24, segments: 8 }, scene);
      m.material = mat;
      m.isPickable = false;
      m.parent = parent;
      this.petalMeshes.push(m);
    }

    const cMat = new PBRMaterial('ca_fctr_mat', scene);
    cMat.albedoColor = Color3.FromHexString('#facc15');
    cMat.emissiveColor = Color3.FromHexString('#d97706');
    cMat.roughness = 0.45;
    this.centerMesh = MeshBuilder.CreateSphere('ca_fctr', { diameter: 0.11, segments: 6 }, scene);
    this.centerMesh.material = cMat;
    this.centerMesh.isPickable = false;
    this.centerMesh.parent = parent;

    const tuftMat = new PBRMaterial('ca_tuft_mat', scene);
    tuftMat.albedoColor = Color3.FromHexString('#6ee236');
    tuftMat.emissiveColor = Color3.FromHexString('#143a08');
    tuftMat.roughness = 0.72;
    this.tuftMesh = MeshBuilder.CreateCylinder(
      'ca_tuft',
      { diameterTop: 0.02, diameterBottom: 0.15, height: 0.34, tessellation: 5 },
      scene,
    );
    this.tuftMesh.material = tuftMat;
    this.tuftMesh.isPickable = false;
    this.tuftMesh.parent = parent;
  }

  public addFlowerCluster(pos: Vector3, seed: number): void {
    const rand = seededRand(seed);
    for (let i = 0; i < 4; i += 1) {
      const fx = pos.x + (rand() - 0.5) * 1.25;
      const fz = pos.z + (rand() - 0.5) * 0.7;
      const h = 0.16 + rand() * 0.12;
      const sc = 0.9 + rand() * 0.45;
      const pIdx = (seed + i) % this.petalMats.length;
      this.petalMats[pIdx].push(
        Matrix.Compose(new Vector3(sc, sc * 0.42, sc), Quaternion.Identity(), new Vector3(fx, pos.y + h, fz)),
      );
      this.centerMats.push(
        Matrix.Compose(new Vector3(sc, sc, sc), Quaternion.Identity(), new Vector3(fx, pos.y + h + 0.04, fz)),
      );
    }
  }

  public addGrassTufts(cx: number, topY: number, width: number, depth: number, seed: number): void {
    const rand = seededRand(seed);
    const count = Math.max(5, Math.min(24, Math.floor(width * 1.5)));
    for (let i = 0; i < count; i += 1) {
      const tx = cx + (rand() - 0.5) * (width - 0.6);
      const tz = (rand() - 0.5) * (depth - 0.5);
      const sy = 0.65 + rand() * 0.7;
      const q = Quaternion.FromEulerAngles((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      this.tuftMats.push(
        Matrix.Compose(new Vector3(1, sy, 1), q, new Vector3(tx, topY + 0.11 * sy, tz)),
      );
    }
  }

  public flush(): void {
    const write = (mesh: Mesh, list: Matrix[]): void => {
      if (list.length === 0) {
        mesh.setEnabled(false);
        return;
      }
      const buf = new Float32Array(list.length * 16);
      for (let i = 0; i < list.length; i += 1) list[i].copyToArray(buf, i * 16);
      mesh.thinInstanceSetBuffer('matrix', buf, 16, true);
      mesh.thinInstanceRefreshBoundingInfo(true);
    };
    for (let i = 0; i < this.petalMeshes.length; i += 1) write(this.petalMeshes[i], this.petalMats[i]);
    write(this.centerMesh, this.centerMats);
    write(this.tuftMesh, this.tuftMats);
  }
}

/**
 * SuperEva v5.0 — Konsept A 1:1 Pixar/Nintendo 3D Dünya İnşa Motoru!
 * - Sıcak karamel yontulmuş uçurumlar + kalın güneşli bahar çimeni + terakota tuğla kenarlıklar
 * - Pürüzsüz çok katmanlı lime/zümrüt Pixar ağaçları (koyu düşük-poli ağaçlar kaldırıldı!)
 * - Parlak pembe-altın sarmal yaylı yıldızlı zıplatma pedleri
 * - Altın çerçeveli parlayan mor ametist hazine küpleri
 * - 3D kabartmalı altın 5 köşeli yıldız halkaları
 * - Thin-Instanced papatya/kır çiçekleri & çimen tutamları (mobilde yüksek FPS!)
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
    scene.environmentIntensity = theme === 'cave' ? 0.45 : theme === 'castle' ? 0.5 : 0.62;

    const skyColors: Record<ThemeId, [string, string, string]> = {
      meadow: ['#1389f5', '#55c0ff', '#d6f2ff'],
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

  /** Konsept A Pofuduk Pamuk Beyazı Bulut */
  private static placeCloud(
    parent: TransformNode,
    pos: Vector3,
    scale: number,
    variant: 0 | 1,
    scene: Scene,
  ): TransformNode {
    const key: WorldAssetKey = variant === 0 ? 'cloud_1' : 'cloud_2';
    const inst = AssetLoaderBabylon.instantiateSync(key, scene, parent, {
      targetHeight: 2.35 * scale,
      forceWhiteCloud: true,
      receiveShadows: false,
    });
    if (inst) {
      inst.node.position.copyFrom(pos);
      return inst.node;
    }
    const g = new TransformNode(`pcloud_${Math.random()}`, scene);
    g.position.copyFrom(pos);
    g.parent = parent;
    const m = new PBRMaterial(`pcm_${Math.random()}`, scene);
    m.albedoColor = Color3.White();
    m.emissiveColor = Color3.FromHexString('#e8f6ff');
    m.roughness = 0.9;
    for (const [cx, cy, cz, d] of [[0, 0.2, 0, 3.0], [-1.4, -0.1, 0, 2.2], [1.45, -0.1, 0, 2.3]]) {
      const s = MeshBuilder.CreateSphere('cp', { diameter: d, segments: 12 }, scene);
      s.position.set(cx, cy, cz);
      s.scaling.y = 0.78;
      s.material = m;
      s.parent = g;
    }
    g.scaling.set(scale, scale, scale);
    return g;
  }

  /** Konsept A Pürüzsüz Çok Katmanlı Güneşli Pixar Ağacı! */
  public static buildPixarTree(
    parent: TransformNode,
    pos: Vector3,
    height: number,
    mats: ThemeGroundMats,
    seed: number,
    scene: Scene,
    shadowGen?: ShadowGenerator,
  ): TransformNode {
    const rand = seededRand(seed);
    const g = new TransformNode(`ptree_${seed}`, scene);
    g.position.copyFrom(pos);
    g.parent = parent;

    const trunkH = height * 0.5;
    const trunk = MeshBuilder.CreateCylinder(
      'pt_trunk',
      { diameterTop: height * 0.085, diameterBottom: height * 0.165, height: trunkH, tessellation: 14 },
      scene,
    );
    trunk.position.y = trunkH * 0.5;
    trunk.material = mats.trunk;
    trunk.parent = g;
    if (shadowGen) shadowGen.addShadowCaster(trunk, false);

    for (const a of [0.58, -0.58]) {
      const br = MeshBuilder.CreateCylinder(
        'pt_br',
        { diameterTop: height * 0.042, diameterBottom: height * 0.078, height: trunkH * 0.52, tessellation: 10 },
        scene,
      );
      br.position.set(Math.sin(a) * height * 0.13, trunkH * 0.76, (rand() - 0.5) * 0.16);
      br.rotation.z = -a * 0.88;
      br.material = mats.trunk;
      br.parent = g;
    }

    const crownY = trunkH + height * 0.18;
    const puffs: [number, number, number, number, PBRMaterial][] = [
      [0, crownY + height * 0.14, 0, height * 0.48, mats.foliageMid],
      [-height * 0.22, crownY + height * 0.02, 0.08 * height, height * 0.37, mats.foliageDark],
      [height * 0.22, crownY + height * 0.03, -0.06 * height, height * 0.37, mats.foliageDark],
      [0, crownY - height * 0.04, height * 0.16, height * 0.34, mats.foliageDark],
      [0, crownY - height * 0.04, -height * 0.15, height * 0.33, mats.foliageDark],
      [-height * 0.14, crownY + height * 0.22, -0.04 * height, height * 0.34, mats.foliageBright],
      [height * 0.15, crownY + height * 0.2, 0.05 * height, height * 0.33, mats.foliageBright],
      [0, crownY + height * 0.3, 0, height * 0.31, mats.foliageBright],
    ];
    for (const [x, y, z, d, mat] of puffs) {
      const sp = MeshBuilder.CreateSphere('pt_leaf', { diameter: d, segments: 16 }, scene);
      sp.position.set(x + (rand() - 0.5) * 0.05, y, z + (rand() - 0.5) * 0.05);
      sp.scaling.set(1.06, 0.86, 1.02);
      sp.material = mat;
      sp.parent = g;
      if (shadowGen) shadowGen.addShadowCaster(sp, false);
    }
    return g;
  }

  /** Konsept A Yuvarlak Çalı Kümesi */
  private static buildBushCluster(
    parent: TransformNode,
    pos: Vector3,
    scale: number,
    mats: ThemeGroundMats,
    scene: Scene,
  ): void {
    const g = new TransformNode('pbush', scene);
    g.position.copyFrom(pos);
    g.parent = parent;
    for (const [x, y, z, d, m] of [
      [0, 0.34, 0, 0.9, mats.foliageMid],
      [-0.4, 0.24, 0.08, 0.65, mats.foliageDark],
      [0.4, 0.24, -0.08, 0.68, mats.foliageDark],
      [0.12, 0.5, -0.08, 0.56, mats.foliageBright],
    ] as [number, number, number, number, PBRMaterial][]) {
      const s = MeshBuilder.CreateSphere('bpuff', { diameter: d, segments: 12 }, scene);
      s.position.set(x, y, z);
      s.scaling.y = 0.8;
      s.material = m;
      s.parent = g;
    }
    g.scaling.set(scale, scale, scale);
  }

  /** Konsept A Bal Meşesi Bahçe Çiti */
  private static buildWoodenFence(
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    posts: number,
    mats: ThemeGroundMats,
    scene: Scene,
  ): void {
    const g = new TransformNode('pfence', scene);
    g.position.set(x, y, z);
    g.parent = parent;
    const spacing = 0.72;
    for (let i = 0; i < posts; i += 1) {
      const post = MeshBuilder.CreateBox('fpost', { width: 0.16, height: 0.86, depth: 0.14 }, scene);
      post.position.set(i * spacing, 0.43, 0);
      post.material = mats.bridgeWood;
      post.parent = g;
    }
    const totalW = (posts - 1) * spacing + 0.25;
    for (const ry of [0.28, 0.62]) {
      const rail = MeshBuilder.CreateBox('frail', { width: totalW, height: 0.12, depth: 0.08 }, scene);
      rail.position.set(((posts - 1) * spacing) / 2, ry, 0);
      rail.material = mats.bridgeWood;
      rail.parent = g;
    }
  }

  /** Konsept A 3D Kabartmalı Altın 5 Köşeli Yıldız */
  public static createStarMesh(name: string, radius: number, mat: PBRMaterial, scene: Scene): Mesh {
    const outerR = radius;
    const innerR = radius * 0.48;
    const depth = radius * 0.24;
    const positions: number[] = [0, 0, depth, 0, 0, -depth];
    const indices: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    }
    for (let i = 0; i < 10; i += 1) {
      const a = 2 + i;
      const b = 2 + ((i + 1) % 10);
      indices.push(0, a, b, 1, b, a);
    }
    const mesh = new Mesh(name, scene);
    const vData = new VertexData();
    vData.positions = positions;
    vData.indices = indices;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vData.normals = normals;
    vData.applyToMesh(mesh);
    mesh.material = mat;
    return mesh;
  }

  /** Konsept A Parlayan Mor Ametist & Altın Çerçeveli Hazine Küpü! */
  public static buildTreasureCube(
    parent: TransformNode,
    pos: Vector3,
    size: number,
    propMats: WorldPropMats,
    scene: Scene,
    shadowGen?: ShadowGenerator,
  ): Mesh {
    const core = MeshBuilder.CreateBox('tcube_core', { width: size * 0.86, height: size * 0.86, depth: size * 0.86 }, scene);
    core.position.copyFrom(pos);
    core.material = propMats.starCubeCore;
    core.parent = parent;
    if (shadowGen) shadowGen.addShadowCaster(core, false);

    const half = size * 0.45;
    const t = size * 0.14;
    const edges: [number, number, number, number, number, number][] = [
      [0, half, half, size, t, t], [0, half, -half, size, t, t],
      [0, -half, half, size, t, t], [0, -half, -half, size, t, t],
      [half, half, 0, t, t, size], [-half, half, 0, t, t, size],
      [half, -half, 0, t, t, size], [-half, -half, 0, t, t, size],
      [half, 0, half, t, size, t], [-half, 0, half, t, size, t],
      [half, 0, -half, t, size, t], [-half, 0, -half, t, size, t],
    ];
    for (const [ex, ey, ez, w, h, d] of edges) {
      const bar = MeshBuilder.CreateBox('tc_bar', { width: w, height: h, depth: d }, scene);
      bar.position.set(ex, ey, ez);
      bar.material = propMats.starCubeFrame;
      bar.parent = core;
    }
    return core;
  }

  /** Konsept A Metal Sarmal Yaylı Pembe-Altın Yıldızlı Zıplatma Pedi! */
  public static buildSpringBouncePad(
    parent: TransformNode,
    bx: number,
    by: number,
    propMats: WorldPropMats,
    scene: Scene,
  ): { node: TransformNode; cushion: Mesh } {
    const node = new TransformNode(`bp_${bx}`, scene);
    node.position.set(bx, by, 0);
    node.parent = parent;

    const base = MeshBuilder.CreateCylinder(
      'bpb',
      { diameterTop: 1.38, diameterBottom: 1.56, height: 0.18, tessellation: 20 },
      scene,
    );
    base.position.y = 0.09;
    base.material = propMats.bounceBase;
    base.parent = node;

    const path: Vector3[] = [];
    for (let i = 0; i <= 42; i += 1) {
      const t = i / 42;
      const ang = t * 3.5 * Math.PI * 2;
      path.push(new Vector3(Math.cos(ang) * 0.36, 0.18 + t * 0.34, Math.sin(ang) * 0.36));
    }
    const spring = MeshBuilder.CreateTube('bp_spring', { path, radius: 0.055, tessellation: 8 }, scene);
    spring.material = propMats.bounceSpring;
    spring.parent = node;

    const cushion = MeshBuilder.CreateCylinder(
      'bpc',
      { diameterTop: 1.36, diameterBottom: 1.42, height: 0.2, tessellation: 22 },
      scene,
    );
    cushion.position.y = 0.56;
    cushion.material = propMats.bouncePad;
    cushion.parent = node;

    const rim = MeshBuilder.CreateTorus('bp_rim', { diameter: 1.4, thickness: 0.085, tessellation: 24 }, scene);
    rim.position.y = 0.01;
    rim.material = propMats.bounceBase;
    rim.parent = cushion;

    const star = this.createStarMesh('bp_star', 0.36, propMats.goldCoin, scene);
    star.rotation.x = Math.PI / 2;
    star.position.y = 0.13;
    star.parent = cushion;

    return { node, cushion };
  }

  /** Konsept A Yüzen Şelaleli Çimen-Karamel Ada */
  private static buildConceptIsland(
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    groundMats: ThemeGroundMats,
    propMats: WorldPropMats,
    wfFoamMat: PBRMaterial,
    withWaterfall: boolean,
    withFence: boolean,
    seed: number,
    scene: Scene,
  ): { mist: ParticleSystem | null; foamRing: Mesh | null } {
    const g = new TransformNode(`fisland_${seed}`, scene);
    g.position.set(x, y, z);
    g.parent = parent;

    const cliff = MeshBuilder.CreateCylinder(
      `fi_cliff_${seed}`,
      { diameterTop: radius * 2.0, diameterBottom: radius * 0.92, height, tessellation: 14 },
      scene,
    );
    cliff.position.y = -height * 0.5;
    this.scaleMeshUVs(cliff, Math.max(2.0, radius * 0.75), Math.max(1.2, height / 3.4));
    cliff.material = groundMats.body;
    cliff.receiveShadows = true;
    cliff.parent = g;

    const grass = MeshBuilder.CreateCylinder(
      `fi_grass_${seed}`,
      { diameterTop: radius * 2.18, diameterBottom: radius * 2.06, height: 0.86, tessellation: 16 },
      scene,
    );
    grass.position.y = 0.22;
    this.scaleMeshUVs(grass, Math.max(1.8, radius * 0.6), 1.4);
    grass.material = groundMats.top;
    grass.receiveShadows = true;
    grass.parent = g;

    this.buildPixarTree(g, new Vector3(-radius * 0.36, 0.55, 0.2), radius * 1.15, groundMats, seed + 3, scene);
    this.buildBushCluster(g, new Vector3(radius * 0.4, 0.55, 0.3), 1.05, groundMats, scene);
    if (withFence) this.buildWoodenFence(g, -0.4, 0.58, -radius * 0.42, 4, groundMats, scene);

    if (withWaterfall) {
      const wfH = height + 9.2;
      const wf = MeshBuilder.CreatePlane('fi_wf', { width: radius * 0.66, height: wfH }, scene);
      wf.position.set(radius * 0.14, -wfH * 0.5 + 0.35, -radius * 0.94);
      wf.material = propMats.waterfall;
      wf.parent = g;

      const wfFoam = MeshBuilder.CreatePlane('fi_wf_foam', { width: radius * 0.44, height: wfH }, scene);
      wfFoam.position.set(radius * 0.14, -wfH * 0.5 + 0.35, -radius * 0.98);
      wfFoam.material = wfFoamMat;
      wfFoam.parent = g;

      const foamRing = MeshBuilder.CreateDisc(`fi_wf_ring_${seed}`, { radius: radius * 0.72, tessellation: 24 }, scene);
      foamRing.rotation.x = Math.PI / 2;
      foamRing.position.set(radius * 0.14, -wfH + 0.65, -radius * 0.96);
      foamRing.material = propMats.waterfallFoamRing;
      foamRing.parent = g;

      const mist = new ParticleSystem(`fi_mist_${seed}`, 65, scene);
      mist.emitter = new Vector3(x + radius * 0.14, y - height + 0.5, z - radius * 0.96);
      mist.minEmitBox = new Vector3(-1.2, 0, -0.4);
      mist.maxEmitBox = new Vector3(1.2, 0.5, 0.4);
      mist.color1 = new Color4(0.92, 0.98, 1, 0.55);
      mist.color2 = new Color4(0.65, 0.9, 1, 0.3);
      mist.colorDead = new Color4(1, 1, 1, 0);
      mist.minSize = 0.65;
      mist.maxSize = 1.7;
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
    groundMats: ThemeGroundMats,
    propMats: WorldPropMats,
    scene: Scene,
  ): { foamRings: Mesh[]; wfFoamMat: PBRMaterial } {
    this.buildPixarTree(parent, new Vector3(-4.6, 0.2, 2.5), 4.9, groundMats, 101, scene);
    this.buildPixarTree(parent, new Vector3(4.6, 0.2, 2.6), 5.2, groundMats, 202, scene);
    this.buildBushCluster(parent, new Vector3(-3.3, 0.22, 1.5), 1.0, groundMats, scene);
    this.buildBushCluster(parent, new Vector3(3.4, 0.22, 1.5), 1.0, groundMats, scene);
    this.buildWoodenFence(parent, -2.1, 0.22, 2.6, 7, groundMats, scene);
    const sign = AssetLoaderBabylon.instantiateSync('sign_right', scene, parent, { targetHeight: 1.32, rotY: Math.PI - 0.22 });
    if (sign) sign.node.position.set(3.55, 0.24, 0.9);

    const foliage = new FoliageInstancer(parent, scene);
    foliage.addFlowerCluster(new Vector3(-3.2, 0.26, -1.2), 11);
    foliage.addFlowerCluster(new Vector3(3.2, 0.26, -1.0), 22);
    foliage.addFlowerCluster(new Vector3(-0.8, 0.26, -2.1), 33);
    foliage.addFlowerCluster(new Vector3(1.1, 0.26, -2.0), 44);
    foliage.addGrassTufts(0, 0.24, 9.6, 5.2, 55);
    foliage.flush();

    this.placeCloud(parent, new Vector3(-8.5, 7.6, 22), 1.3, 0, scene);
    this.placeCloud(parent, new Vector3(8.2, 7.2, 24), 1.4, 1, scene);
    this.placeCloud(parent, new Vector3(0, 9.6, 28), 1.1, 0, scene);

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
    const f1 = this.buildConceptIsland(parent, 0.3, 2.1, 19, 3.6, 5.0, groundMats, propMats, wfFoamMat, true, true, 777, scene);
    if (f1.foamRing) foamRings.push(f1.foamRing);
    this.buildConceptIsland(parent, -10.8, 2.4, 21, 3.0, 4.0, groundMats, propMats, wfFoamMat, false, false, 888, scene);
    const f3 = this.buildConceptIsland(parent, 11.4, 2.8, 23, 3.2, 4.4, groundMats, propMats, wfFoamMat, true, true, 999, scene);
    if (f3.foamRing) foamRings.push(f3.foamRing);

    return { foamRings, wfFoamMat };
  }

  public static buildPowerUpMesh(type: PowerUpType, scene: Scene): TransformNode {
    const n = new TransformNode(`pu_${type}_${Math.random()}`, scene);
    if (type === 'star_power') {
      const m = new PBRMaterial(`pm_star_${Math.random()}`, scene);
      m.albedoColor = Color3.FromHexString('#ffd43b');
      m.emissiveColor = Color3.FromHexString('#f59e0b');
      m.metallic = 0.8;
      m.roughness = 0.16;
      this.createStarMesh('pu_star', 0.55, m, scene).parent = n;
    } else if (type === 'shield') {
      const inst = AssetLoaderBabylon.instantiateSync('gem_blue', scene, n, { targetHeight: 0.9, alignBottom: false, emissiveBoost: 0.45 });
      if (!inst) {
        const g = MeshBuilder.CreatePolyhedron('pu_sh', { type: 1, size: 0.48 }, scene);
        g.parent = n;
      }
    } else {
      const inst = AssetLoaderBabylon.instantiateSync('heart', scene, n, { targetHeight: 0.88, alignBottom: false, emissiveBoost: 0.4 });
      if (!inst) {
        const s = MeshBuilder.CreateSphere('pu_ht', { diameter: 0.65 }, scene);
        s.parent = n;
      }
    }
    const pl = new PointLight('pu_l', Vector3.Zero(), scene);
    pl.diffuse = Color3.FromHexString(type === 'star_power' ? '#facc15' : type === 'shield' ? '#22d3ee' : '#fb7185');
    pl.intensity = 2.0;
    pl.range = 6;
    pl.parent = n;
    return n;
  }

  public static async buildLevel(
    level: LevelData,
    scene: Scene,
    isMobile = false,
  ): Promise<BuiltWorldBabylon> {
    const theme = level.theme;
    const rand = seededRand(level.id * 997 + 13);
    const root = new TransformNode(`world_${level.id}`, scene);

    await this.preloadLevelPack(scene);
    this.applyPixarSky(scene, theme.id);

    const hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, -0.4), scene);
    hemi.intensity = theme.id === 'cave' ? 0.58 : theme.id === 'castle' ? 0.62 : 0.72;
    hemi.diffuse = Color3.FromHexString(
      theme.id === 'castle' ? '#fbcfe8' : theme.id === 'cave' ? '#bae6fd' : '#e6f4ff',
    );
    hemi.groundColor = Color3.FromHexString(
      theme.id === 'meadow' ? '#4fa62e' : theme.id === 'cave' ? '#1e3a8a' : '#3b1d70',
    );

    const sunLight = new DirectionalLight('sun', new Vector3(-0.35, -0.78, 0.48), scene);
    sunLight.position = new Vector3(12, 26, -16);
    sunLight.intensity = theme.id === 'cave' ? 1.25 : theme.id === 'castle' ? 1.45 : 1.78;
    sunLight.diffuse = Color3.FromHexString('#fff4d6');
    sunLight.shadowMinZ = 1;
    sunLight.shadowMaxZ = 70;

    const shadowGen = new ShadowGenerator(isMobile ? 1024 : 2048, sunLight);
    shadowGen.usePercentageCloserFiltering = true;
    shadowGen.filteringQuality = isMobile ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM;
    shadowGen.bias = 0.0008;
    shadowGen.normalBias = 0.025;

    const glow = new GlowLayer('glow', scene, { blurKernelSize: isMobile ? 24 : 32, mainTextureFixedSize: isMobile ? 256 : 512 });
    glow.intensity = theme.id === 'cave' ? 0.65 : 0.42;

    const groundMats = TexturesBabylon.createThemeGround(scene, theme.id);
    const propMats = TexturesBabylon.createPropMaterials(scene);
    const worldM = level.worldWidth * WORLD_SCALE;
    const foliage = new FoliageInstancer(root, scene);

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

    // 1. Bulutlar
    if (theme.id === 'meadow' || theme.id === 'sky') {
      for (let x = -12; x < worldM + 25; x += 22) {
        clouds.push(
          this.placeCloud(
            root,
            new Vector3(x + (rand() - 0.5) * 6, 10.6 + rand() * 3.8, 22 + rand() * 12),
            0.95 + rand() * 0.55,
            Math.floor(rand() * 2) as 0 | 1,
            scene,
          ),
        );
      }
    }

    // 2. Uzak göl & güneşli tepeler (SU KESİNLİKLE z >= +9 arkasında!)
    if (theme.id !== 'castle') {
      const lakeMat = new PBRMaterial('valley_lake', scene);
      lakeMat.albedoColor = Color3.FromHexString(theme.id === 'cave' ? '#0284c7' : '#29b6f6');
      lakeMat.emissiveColor = Color3.FromHexString(theme.id === 'cave' ? '#082f49' : '#0288d1');
      lakeMat.roughness = 0.16;
      lakeMat.metallic = 0.18;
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

    for (let x = 13; x < worldM + 20; x += 21) {
      const hasWf = (theme.id === 'meadow' || theme.id === 'sky') && Math.floor(x) % 42 < 21;
      const builtIsl = this.buildConceptIsland(
        root,
        x + (rand() - 0.5) * 4,
        4.8 + rand() * 2.4,
        16 + rand() * 11,
        3.2 + rand() * 2.0,
        4.6 + rand() * 2.8,
        groundMats,
        propMats,
        wfFoamMat,
        hasWf,
        theme.id === 'meadow',
        Math.floor(x * 13 + 7),
        scene,
      );
      if (builtIsl.mist) particleSystems.push(builtIsl.mist);
      if (builtIsl.foamRing) foamRings.push(builtIsl.foamRing);
    }

    // Güneş parıltıları
    const motes = new ParticleSystem('sun_motes', isMobile ? 40 : 80, scene);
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
    motes.emitRate = isMobile ? 8 : 12;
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

    // 3. Oynanabilir Konsept A Platformları (Sıcak Karamel Uçurum + Kalın Bahar Çimeni + Terakota Tuğla Bordür!)
    const solids: SolidRect3D[] = [];
    for (const p of level.platforms) {
      const w = p.width * WORLD_SCALE;
      const h = Math.max(0.65, p.height * WORLD_SCALE);
      const cx = pxToX(p.x) + w / 2;
      const topY = pxToY(p.y);

      if (p.style === 'ledge') {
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
        for (const sx of [-w / 2 + 0.35, w / 2 - 0.35]) {
          const post = MeshBuilder.CreateBox(`bpost_${p.x}_${sx}`, { width: 0.3, height: 0.85, depth: 0.3 }, scene);
          post.position.set(cx + sx, topY + 0.42, PLATFORM_DEPTH * 0.42);
          post.material = groundMats.bridgeWood;
          post.parent = root;
        }
      } else {
        const visualH = topY + 20;
        const visualCy = topY - visualH / 2;
        const body = MeshBuilder.CreateBox(`plat_${p.x}`, { width: w, height: visualH, depth: PLATFORM_DEPTH }, scene);
        body.position.set(cx, visualCy, 0);
        this.applyTriPlanarBoxUVs(body, w, visualH, PLATFORM_DEPTH, 4.6);
        body.material = groundMats.body;
        body.alwaysSelectAsActiveMesh = true;
        body.receiveShadows = true;
        body.parent = root;

        const crustH = 0.56;
        const crust = MeshBuilder.CreateBox(
          `crust_${p.x}`,
          { width: w + 0.28, height: crustH, depth: PLATFORM_DEPTH + 0.36 },
          scene,
        );
        crust.position.set(cx, topY - crustH / 2 + 0.06, 0);
        this.applyTriPlanarBoxUVs(crust, w + 0.28, crustH, PLATFORM_DEPTH + 0.36, 3.8);
        crust.material = groundMats.top;
        crust.receiveShadows = true;
        crust.parent = root;
        shadowGen.addShadowCaster(crust, false);

        // Konsept A köşe terakota tuğla bordürleri!
        if (theme.id === 'meadow' && w >= 6) {
          for (let bx = -w * 0.46; bx <= w * 0.46; bx += 0.92) {
            if (Math.abs(bx) > w * 0.3) {
              const br = MeshBuilder.CreateBox('trim_br', { width: 0.86, height: 0.42, depth: 0.5 }, scene);
              br.position.set(cx + bx, topY - 0.16, -PLATFORM_DEPTH * 0.52);
              br.material = groundMats.brickTrim;
              br.parent = root;
            }
          }
        }

        if (theme.id === 'meadow' || theme.id === 'sky') {
          if (w >= 9) {
            this.buildPixarTree(
              root,
              new Vector3(cx - w * 0.38, topY, PLATFORM_DEPTH * 0.6 + 0.9),
              6.6 + rand() * 1.4,
              groundMats,
              Math.floor(cx * 11),
              scene,
              shadowGen,
            );
            this.buildPixarTree(
              root,
              new Vector3(cx + w * 0.36, topY, PLATFORM_DEPTH * 0.6 + 1.0),
              6.2 + rand() * 1.2,
              groundMats,
              Math.floor(cx * 17),
              scene,
              shadowGen,
            );
            this.buildWoodenFence(root, cx - 2.2, topY, PLATFORM_DEPTH * 0.46, 6, groundMats, scene);
            if (p.x === 0) {
              const sign = AssetLoaderBabylon.instantiateSync('sign_right', scene, root, { targetHeight: 1.35, rotY: Math.PI });
              if (sign) sign.node.position.set(cx - w * 0.44, topY, PLATFORM_DEPTH * 0.42);
            }
          }
          foliage.addGrassTufts(cx, topY + 0.02, w, PLATFORM_DEPTH, Math.floor(cx * 29 + 3));
          for (let ox = -w * 0.42; ox <= w * 0.42; ox += 3.2) {
            foliage.addFlowerCluster(
              new Vector3(cx + ox, topY + 0.04, -PLATFORM_DEPTH * 0.4),
              Math.floor((cx + ox) * 13 + 5),
            );
            if (rand() > 0.5) {
              this.buildBushCluster(root, new Vector3(cx + ox + 1.1, topY - 0.02, PLATFORM_DEPTH * 0.44), 0.85 + rand() * 0.28, groundMats, scene);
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

    // 4. Konsept A Altın Çerçeveli Mor Ametist Hazine Küpleri & Rün Blokları!
    const breakables: BreakableBlock3D[] = [];
    for (const b of level.breakableBricks) {
      const bx = pxToX(b.x + 22);
      const by = pxToY(b.y + 22);
      let mesh: Mesh;
      if (b.hasStar) {
        mesh = this.buildTreasureCube(root, new Vector3(bx, by, 0), 0.96, propMats, scene, shadowGen);
        glow.addIncludedOnlyMesh(mesh);
      } else {
        mesh = MeshBuilder.CreateBox(`blk_${b.x}_${b.y}`, { width: 0.96, height: 0.96, depth: 1.08 }, scene);
        mesh.position.set(bx, by, 0);
        mesh.material = propMats.runeBlock;
        mesh.receiveShadows = true;
        mesh.parent = root;
        shadowGen.addShadowCaster(mesh, false);
        glow.addIncludedOnlyMesh(mesh);
      }
      breakables.push({ mesh, x: bx, y: by, size: 0.96, hasStar: Boolean(b.hasStar), broken: false });
    }

    // 5. Hareketli Bal Meşesi & Terakota Asansör Platformları
    const movingPlatforms: MovingPlatform3D[] = [];
    for (const mp of level.movingPlatforms) {
      const w = mp.width * WORLD_SCALE;
      const h = 0.52;
      const ox = pxToX(mp.x);
      const oy = pxToY(mp.y);
      const node = new TransformNode(`mp_${mp.x}`, scene);
      node.position.set(ox, oy, 0);
      node.parent = root;
      const deck = MeshBuilder.CreateBox(`mpd_${mp.x}`, { width: w, height: h, depth: 2.6 }, scene);
      deck.material = groundMats.bridgeWood;
      deck.receiveShadows = true;
      deck.parent = node;
      shadowGen.addShadowCaster(deck, false);
      const trim = MeshBuilder.CreateBox(`mpt_${mp.x}`, { width: w + 0.16, height: 0.18, depth: 2.76 }, scene);
      trim.position.y = -0.22;
      trim.material = groundMats.brickTrim;
      trim.parent = node;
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

    // 6. Çöken Platformlar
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

    // 7. Konsept A Pembe-Altın Yıldızlı Metal Yaylı Zıplatma Pedleri!
    const bouncePads: BouncePad3D[] = level.bouncePads.map((bp) => {
      const bx = pxToX(bp.x);
      const by = pxToY(bp.y);
      const built = this.buildSpringBouncePad(root, bx, by, propMats, scene);
      return {
        node: built.node,
        cushion: built.cushion,
        x: bx,
        y: by,
        power: Math.abs(bp.power ?? -780) * WORLD_SCALE * 1.15,
        bounceAnim: 0,
      };
    });

    // 8. Hız Halkaları
    const speedRings: SpeedRing3D[] = [];
    for (const sr of level.speedRings) {
      const sx = pxToX(sr.x);
      const sy = pxToY(sr.y);
      const node = new TransformNode(`sr_${sr.x}`, scene);
      node.position.set(sx, sy, 0);
      node.parent = root;
      const ring = MeshBuilder.CreateTorus(`srr_${sr.x}`, { diameter: 1.75, thickness: 0.24, tessellation: 28 }, scene);
      ring.material = propMats.hoverGlow;
      ring.parent = node;
      glow.addIncludedOnlyMesh(ring);
      speedRings.push({ node, x: sx, y: sy, collected: false });
    }

    // 9. Güçlendirmeler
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

    // 10. Konsept A Kabartmalı 3D Altın 5 Köşeli Yıldızlar!
    const coins: Coin3D[] = [];
    for (const c of level.coins) {
      const cx = pxToX(c.x);
      const cy = pxToY(c.y);
      const mesh = this.createStarMesh(`star_${c.x}_${c.y}`, 0.4, propMats.goldCoin, scene);
      mesh.position.set(cx, cy, 0);
      mesh.parent = root;
      glow.addIncludedOnlyMesh(mesh);
      coins.push({
        mesh,
        x: cx,
        y: cy,
        originY: cy,
        value: c.value ?? 100,
        phase: rand() * Math.PI * 2,
        collected: false,
      });
    }

    // 11. Dikenler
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
      if (sp) sp.node.position.set(hx + w * 0.5, hy, 0);
      hazards.push({ minX: hx, maxX: hx + w, minY: hy, maxY: hy + 0.85 });
    }

    // 12. Kontrol Noktaları
    const checkpoints: Checkpoint3D[] = level.checkpoints.map((cp) => this.buildCheckpoint(root, cp, scene, glow));

    // 13. Animasyonlu 3D Düşmanlar & Boss
    const enemies: Enemy3D[] = level.enemies.map((e) => this.buildEnemy(root, e, scene, shadowGen));
    const boss = level.boss ? this.buildBoss(root, level.boss, scene, shadowGen) : null;

    // 14. Portal veya Felekşan
    let portalPos: Vector3 | null = null;
    let portalVortex: Mesh | null = null;
    let princessActor: CharacterActor3D | null = null;
    let princessCage: TransformNode | null = null;
    let princessPos: Vector3 | null = null;

    if (level.goal.type === 'portal') {
      const gx = pxToX(level.goal.x);
      const gy = pxToY(level.goal.y);
      portalPos = new Vector3(gx, gy, 0);
      const arch = MeshBuilder.CreateTorus('portal_arch', { diameter: 3.1, thickness: 0.42, tessellation: 32 }, scene);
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

    foliage.flush();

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
    const ped = MeshBuilder.CreateCylinder(`cpp_${cp.x}`, { diameterTop: 0.9, diameterBottom: 1.25, height: 0.6, tessellation: 12 }, scene);
    ped.position.y = 0.3;
    const pm = new PBRMaterial(`cppm_${cp.x}`, scene);
    pm.albedoColor = Color3.FromHexString('#d49a6a');
    pm.roughness = 0.65;
    ped.material = pm;
    ped.parent = node;

    const crystal = MeshBuilder.CreatePolyhedron(`cpc_${cp.x}`, { type: 1, size: 0.42 }, scene);
    crystal.position.y = 1.85;
    const cm = new PBRMaterial(`cpcm_${cp.x}`, scene);
    cm.albedoColor = Color3.FromHexString('#38bdf8');
    cm.emissiveColor = Color3.FromHexString('#0284c7');
    cm.metallic = 0.35;
    cm.roughness = 0.16;
    crystal.material = cm;
    crystal.parent = node;
    glow.addIncludedOnlyMesh(crystal);

    const light = new PointLight(`cpl_${cp.x}`, new Vector3(0, 2.0, 0), scene);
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
      bug: { key: 'enemy_frog', h: 0.9, anim: ['Idle', 'Walk', 'Jump'] },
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
      const fb = MeshBuilder.CreateSphere(`en_fb_${def.x}`, { diameter: 0.92 }, scene);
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
    const crown = MeshBuilder.CreateCylinder('bcrown', { diameterTop: 1.32, diameterBottom: 1.0, height: 0.48, tessellation: 10 }, scene);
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
