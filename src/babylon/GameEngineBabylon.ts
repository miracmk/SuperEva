import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  FreeCamera,
  HemisphericLight,
  Matrix,
  MeshBuilder,
  ParticleSystem,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  Vector3,
} from '@babylonjs/core';
import { CHARACTER_CONFIGS, type CharacterConfig } from '../config/characterConfig';
import {
  COOP_CONSTANTS,
  GRAVITY_3D,
  PHYSICS_CONSTANTS,
  SCORE_VALUES,
  WORLD_SCALE,
  pxToX,
  pxToY,
} from '../config/gameConfig';
import { LEVELS } from '../levels';
import type { LevelData, PowerUpType } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';
import { CharacterActor3D } from './CharacterActor3D';
import { TexturesBabylon } from './TexturesBabylon';
import { WorldBuilderBabylon, type BuiltWorldBabylon } from './WorldBuilderBabylon';

export type EngineMode = 'menu' | 'playing' | 'level_clear' | 'victory';

export interface ActivePowerHud {
  label: string;
  color: string;
}

export interface HudState {
  mode: EngineMode;
  levelId: number;
  totalLevels: number;
  levelName: string;
  score: number;
  muted: boolean;
  miracHearts: number;
  miracRespawnSec: number;
  miracPower: ActivePowerHud | null;
  elisHearts: number;
  elisRespawnSec: number;
  elisPower: ActivePowerHud | null;
  bossHp: number;
  bossMaxHp: number;
  bannerTitle: string;
  bannerSub: string;
}

export interface ProjectedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

interface FloatingPopup {
  id: string;
  pos: Vector3;
  text: string;
  color: string;
  life: number;
}

interface PlayerState {
  config: CharacterConfig;
  actor: CharacterActor3D;
  x: number;
  y: number;
  vx: number;
  vy: number;
  halfW: number;
  height: number;
  facingDir: 1 | -1;
  onGround: boolean;
  coyoteMs: number;
  jumpBufferMs: number;
  airJumps: number;
  hearts: number;
  invulnMs: number;
  downed: boolean;
  respawnMs: number;
  bubbleMs: number;
  starMs: number;
  shieldMs: number;
  speedMs: number;
  lastSafeX: number;
  lastSafeY: number;
  jumpWasDown: boolean;
}

export class GameEngineBabylon {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;

  private readonly keysDown = new Set<string>();
  private mode: EngineMode = 'menu';
  private levelIndex = 0;
  private levelData: LevelData = LEVELS[0];
  private world: BuiltWorldBabylon | null = null;
  private dioramaActors: CharacterActor3D[] = [];
  private confettiPs: ParticleSystem | null = null;

  private mirac!: PlayerState;
  private elis!: PlayerState;

  private score = 0;
  private elapsed = 0;
  private accumulator = 0;
  private hudAccum = 0;
  private highFiveCooldownMs = 0;
  private bossWarnCooldownMs = 0;
  private cubePowerToggle = 0;
  private popupSeq = 0;
  private activeCheckpoint: { x: number; y: number } | null = null;
  private bannerTitle = '';
  private bannerSub = '';
  private bannerMs = 0;
  private transitionMs = 0;
  private pendingTransition: (() => void) | null = null;
  private camX = 8;
  private camY = 5.5;
  private popups: FloatingPopup[] = [];

  private readonly onHudUpdate: (state: HudState) => void;
  private readonly onLabelsUpdate: (labels: ProjectedLabel[]) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (state: HudState) => void,
    onLabelsUpdate: (labels: ProjectedLabel[]) => void,
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onLabelsUpdate = onLabelsUpdate;

    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    this.engine = new Engine(this.canvas, true, { preserveDrawingBuffer: false, stencil: true });
    this.scene = new Scene(this.engine);
    this.camera = new FreeCamera('cam', new Vector3(0, 4, -18), this.scene);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.showMenu();
    this.engine.runRenderLoop(this.renderFrame);
  }

  private resetScene(fogHex: string, fogDensity: number): void {
    this.popups = [];
    this.confettiPs = null;
    this.world = null;
    this.dioramaActors = [];
    this.scene.dispose();

    const s = new Scene(this.engine);
    s.clearColor = Color4.FromHexString(`${fogHex}FF`);
    s.fogMode = Scene.FOGMODE_EXP2;
    s.fogColor = Color3.FromHexString(fogHex);
    s.fogDensity = fogDensity;

    const cam = new FreeCamera('cam', new Vector3(0, 5, -19.5), s);
    cam.fov = 0.72;
    cam.maxZ = 420;
    this.scene = s;
    this.camera = cam;

    // DefaultRenderingPipeline: Bloom, ACES Tone Mapping, FXAA, Vignette!
    const pipe = new DefaultRenderingPipeline('pipeline', true, s, [cam]);
    pipe.bloomEnabled = true;
    pipe.bloomThreshold = 0.72;
    pipe.bloomWeight = 0.32;
    pipe.fxaaEnabled = true;
    pipe.imageProcessingEnabled = true;
    pipe.imageProcessing.toneMappingEnabled = true;
    pipe.imageProcessing.toneMappingType = 1; // ACES
    pipe.imageProcessing.exposure = 1.08;
    pipe.imageProcessing.vignetteEnabled = true;
    pipe.imageProcessing.vignetteWeight = 1.4;
  }

  private burstSparks(pos: Vector3, colorHex: string, count = 18): void {
    const ps = new ParticleSystem('burst', count, this.scene);
    ps.emitter = pos.clone();
    const c = Color3.FromHexString(colorHex);
    ps.color1 = new Color4(c.r, c.g, c.b, 1);
    ps.color2 = new Color4(1, 1, 1, 0.9);
    ps.minSize = 0.16;
    ps.maxSize = 0.38;
    ps.minLifeTime = 0.35;
    ps.maxLifeTime = 0.75;
    ps.direction1 = new Vector3(-3.5, 2, -2);
    ps.direction2 = new Vector3(3.5, 6, 2);
    ps.gravity = new Vector3(0, -10, 0);
    ps.manualEmitCount = count;
    ps.start();
    setTimeout(() => ps.dispose(), 900);
  }

  public showMenu(): void {
    this.resetScene('#2c6ba6', 0.009);
    this.mode = 'menu';
    this.pendingTransition = null;
    this.bannerMs = 0;

    const hemi = new HemisphericLight('mh', new Vector3(0, 1, -0.5), this.scene);
    hemi.intensity = 1.2;
    const sun = new DirectionalLight('ms', new Vector3(-0.35, -0.75, 0.55), this.scene);
    sun.position = new Vector3(8, 16, -12);
    sun.intensity = 1.9;
    const sg = new ShadowGenerator(1024, sun);
    sg.usePercentageCloserFiltering = true;

    const mats = TexturesBabylon.createThemeGround(this.scene, 'meadow');
    const propMats = TexturesBabylon.createPropMaterials(this.scene);

    // Konsept C canlı menü adası + şelale + altın güneş ışını!
    const island = MeshBuilder.CreateCylinder(
      'm_island',
      { diameterTop: 11, diameterBottom: 8.5, height: 2.2, tessellation: 24 },
      this.scene,
    );
    island.position.y = -1.2;
    island.material = mats.body;
    island.receiveShadows = true;

    const grass = MeshBuilder.CreateCylinder(
      'm_grass',
      { diameterTop: 11.4, diameterBottom: 11, height: 0.45, tessellation: 24 },
      this.scene,
    );
    grass.position.y = 0;
    grass.material = mats.top;
    grass.receiveShadows = true;

    const wf = MeshBuilder.CreatePlane('m_wf', { width: 4.5, height: 14 }, this.scene);
    wf.position.set(0, 4.5, 11);
    wf.material = propMats.waterfall;

    const ray = MeshBuilder.CreatePlane('m_ray', { width: 6.5, height: 18 }, this.scene);
    ray.position.set(-2.5, 6, 4);
    ray.rotation.z = -0.35;
    ray.material = propMats.sunbeam;

    const m = new CharacterActor3D('mirac', this.scene, sg);
    m.root.position.set(-2.4, 0.22, -0.3);
    const f = new CharacterActor3D('feleksan', this.scene, sg);
    f.root.position.set(0, 0.22, 0.9);
    const e = new CharacterActor3D('elis_eva', this.scene, sg);
    e.root.position.set(2.4, 0.22, -0.3);
    this.dioramaActors = [m, f, e];

    this.camera.position.set(0, 2.7, -9.8);
    this.camera.setTarget(new Vector3(0, 1.45, 0));
    this.emitHud();
  }

  public startLevel(levelIndex: number, keepScore = false, spawnAt?: { x: number; y: number }): void {
    audioSystem.unlock();
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.levelData = LEVELS[this.levelIndex];
    if (!keepScore) this.score = 0;
    this.activeCheckpoint = spawnAt ?? null;
    this.mode = 'playing';
    this.pendingTransition = null;
    this.highFiveCooldownMs = 0;
    this.bossWarnCooldownMs = 0;
    this.cubePowerToggle = 0;

    const fogHex =
      this.levelData.theme.id === 'cave'
        ? '#0f172a'
        : this.levelData.theme.id === 'castle'
          ? '#270a18'
          : '#78b8e6';
    this.resetScene(fogHex, this.levelData.theme.id === 'cave' ? 0.011 : 0.0055);

    this.world = WorldBuilderBabylon.buildLevel(this.levelData, this.scene);

    const mx = spawnAt ? spawnAt.x - 0.85 : pxToX(this.levelData.spawns.mirac.x);
    const my = spawnAt ? spawnAt.y + 0.5 : pxToY(this.levelData.spawns.mirac.y);
    const ex = spawnAt ? spawnAt.x + 0.85 : pxToX(this.levelData.spawns.elis_eva.x);
    const ey = spawnAt ? spawnAt.y + 0.5 : pxToY(this.levelData.spawns.elis_eva.y);

    this.mirac = this.createPlayerState(CHARACTER_CONFIGS.mirac, mx, my);
    this.elis = this.createPlayerState(CHARACTER_CONFIGS.elis_eva, ex, ey);

    this.camX = (mx + ex) / 2;
    this.camY = Math.max(4.8, (my + ey) / 2 + 1.8);
    this.camera.position.set(this.camX, this.camY + 1.8, -19.2);
    this.camera.setTarget(new Vector3(this.camX, this.camY - 0.1, 0));

    this.showBanner(`Bölüm ${this.levelData.id}: ${this.levelData.name}`, this.levelData.subtitle, 2200);
    this.emitHud();
  }

  public showVictory(): void {
    this.resetScene('#312e81', 0.009);
    this.mode = 'victory';
    audioSystem.playVictoryFanfare();

    new HemisphericLight('vh', new Vector3(0, 1, -0.5), this.scene).intensity = 1.3;
    const sun = new DirectionalLight('vs', new Vector3(-0.3, -0.8, 0.5), this.scene);
    sun.position = new Vector3(6, 14, -10);
    const sg = new ShadowGenerator(1024, sun);

    const stage = MeshBuilder.CreateCylinder(
      'v_stage',
      { diameterTop: 11, diameterBottom: 11.4, height: 1.4, tessellation: 32 },
      this.scene,
    );
    stage.position.y = -0.7;
    const sm = new StandardMaterial('vsm', this.scene);
    sm.diffuseColor = Color3.FromHexString('#facc15');
    sm.emissiveColor = new Color3(0.25, 0.18, 0.02);
    stage.material = sm;
    stage.receiveShadows = true;

    const m = new CharacterActor3D('mirac', this.scene, sg);
    m.root.position.set(-2.5, 0, 0);
    const f = new CharacterActor3D('feleksan', this.scene, sg);
    f.root.position.set(0, 0, 0.25);
    const e = new CharacterActor3D('elis_eva', this.scene, sg);
    e.root.position.set(2.5, 0, 0);
    this.dioramaActors = [m, f, e];

    const ps = new ParticleSystem('confetti', 220, this.scene);
    ps.emitter = new Vector3(0, 7.5, 0);
    ps.minEmitBox = new Vector3(-7, 0, -2);
    ps.maxEmitBox = new Vector3(7, 0, 2);
    ps.color1 = new Color4(1, 0.85, 0.1, 1);
    ps.color2 = new Color4(0.95, 0.28, 0.65, 1);
    ps.colorDead = new Color4(0.22, 0.74, 0.97, 0.2);
    ps.minSize = 0.18;
    ps.maxSize = 0.34;
    ps.emitRate = 55;
    ps.minLifeTime = 2.8;
    ps.maxLifeTime = 4.2;
    ps.gravity = new Vector3(0, -1.8, 0);
    ps.start();
    this.confettiPs = ps;

    this.camera.position.set(0, 2.7, -9.6);
    this.camera.setTarget(new Vector3(0, 1.5, 0));
    this.emitHud();
  }

  public toggleMute(): void {
    audioSystem.toggleMute();
    this.emitHud();
  }

  public restartCurrentLevel(): void {
    this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
  }

  private createPlayerState(config: CharacterConfig, x: number, y: number): PlayerState {
    const actor = new CharacterActor3D(config.id, this.scene, this.world?.shadowGen);
    actor.root.position.set(x, y, 0);
    return {
      config,
      actor,
      x,
      y,
      vx: 0,
      vy: 0,
      halfW: config.id === 'elis_eva' ? 0.38 : 0.44,
      height: config.id === 'elis_eva' ? 1.85 : 2.3,
      facingDir: 1,
      onGround: false,
      coyoteMs: 0,
      jumpBufferMs: 0,
      airJumps: 1,
      hearts: config.maxHearts,
      invulnMs: 0,
      downed: false,
      respawnMs: 0,
      bubbleMs: 0,
      starMs: 0,
      shieldMs: 0,
      speedMs: 0,
      lastSafeX: x,
      lastSafeY: y,
      jumpWasDown: false,
    };
  }

  private showBanner(title: string, sub: string, ms: number): void {
    this.bannerTitle = title;
    this.bannerSub = sub;
    this.bannerMs = ms;
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popupSeq += 1;
    this.popups.push({
      id: `pop_${this.popupSeq}`,
      pos: new Vector3(x, y, -0.5),
      text,
      color,
      life: 1.05,
    });
  }

  private getPowerHud(p: PlayerState): ActivePowerHud | null {
    if (p.starMs > 0) return { label: `⚡ YILDIZ ${Math.ceil(p.starMs / 1000)}s`, color: '#facc15' };
    if (p.shieldMs > 0) return { label: `🛡️ KALKAN ${Math.ceil(p.shieldMs / 1000)}s`, color: '#22d3ee' };
    if (p.speedMs > 0) return { label: `💨 HIZ ${Math.ceil(p.speedMs / 1000)}s`, color: '#7dd3fc' };
    return null;
  }

  private emitHud(): void {
    const boss = this.world?.boss;
    this.onHudUpdate({
      mode: this.mode,
      levelId: this.levelData.id,
      totalLevels: LEVELS.length,
      levelName: this.levelData.name,
      score: this.score,
      muted: audioSystem.isMuted,
      miracHearts: this.mirac ? this.mirac.hearts : 3,
      miracRespawnSec: this.mirac && this.mirac.downed ? Math.max(1, Math.ceil(this.mirac.respawnMs / 1000)) : 0,
      miracPower: this.mirac ? this.getPowerHud(this.mirac) : null,
      elisHearts: this.elis ? this.elis.hearts : 3,
      elisRespawnSec: this.elis && this.elis.downed ? Math.max(1, Math.ceil(this.elis.respawnMs / 1000)) : 0,
      elisPower: this.elis ? this.getPowerHud(this.elis) : null,
      bossHp: boss && !boss.defeated ? boss.hp : 0,
      bossMaxHp: boss && !boss.defeated ? boss.maxHp : 0,
      bannerTitle: this.bannerMs > 0 ? this.bannerTitle : '',
      bannerSub: this.bannerMs > 0 ? this.bannerSub : '',
    });
  }

  private projectPoint(pos: Vector3): { x: number; y: number } | null {
    const rw = this.engine.getRenderWidth();
    const rh = this.engine.getRenderHeight();
    const viewport = this.camera.viewport.toGlobal(rw, rh);
    const p = Vector3.Project(pos, Matrix.Identity(), this.scene.getTransformMatrix(), viewport);
    if (p.z < 0 || p.z > 1) return null;
    const dpr = this.engine.getHardwareScalingLevel();
    return { x: p.x * dpr, y: p.y * dpr };
  }

  private updateLabels(dt: number): void {
    const labels: ProjectedLabel[] = [];
    if (this.mode === 'playing' && this.world) {
      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        const scr = this.projectPoint(new Vector3(p.x, p.y + p.height + 0.35, 0));
        if (scr) {
          labels.push({
            id: p.config.id,
            text: p.config.displayName,
            x: scr.x,
            y: scr.y,
            color: p.config.id === 'mirac' ? '#93c5fd' : '#f9a8d4',
            size: 'sm',
          });
        }
      }
      if (this.world.princessPos) {
        const scr = this.projectPoint(this.world.princessPos.add(new Vector3(0, 1.5, 0)));
        if (scr) labels.push({ id: 'feleksan', text: 'Feleksan', x: scr.x, y: scr.y, color: '#fde047', size: 'md' });
      }
      if (this.world.boss && !this.world.boss.defeated) {
        const scr = this.projectPoint(new Vector3(this.world.boss.x, this.world.boss.y + 3.2, 0));
        if (scr) labels.push({ id: 'boss', text: '👑 Gölge Kralı', x: scr.x, y: scr.y, color: '#fca5a5', size: 'md' });
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.pos.y += dt * 1.45;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      const scr = this.projectPoint(pop.pos);
      if (scr) labels.push({ id: pop.id, text: pop.text, x: scr.x, y: scr.y, color: pop.color, size: 'lg' });
    }
    this.onLabelsUpdate(labels);
  }

  private damagePlayer(p: PlayerState, knockVx: number, ignoreShield = false): void {
    if (p.downed || (p.invulnMs > 0 && !ignoreShield)) return;
    if (p.starMs > 0 && !ignoreShield) return;

    if (p.shieldMs > 0 && !ignoreShield) {
      p.shieldMs = 0;
      p.invulnMs = 1100;
      p.vx = knockVx;
      p.vy = 7.5;
      audioSystem.playShieldBreak();
      this.burstSparks(new Vector3(p.x, p.y + 1.0, 0), '#22d3ee', 20);
      this.addPopup(p.x, p.y + 2.1, '🛡️ Kalkan Korudu!', '#22d3ee');
      this.emitHud();
      return;
    }

    p.hearts = Math.max(0, p.hearts - 1);
    audioSystem.playHurt();
    this.burstSparks(new Vector3(p.x, p.y + 1.0, 0), '#ef4444', 14);
    if (p.hearts <= 0) {
      p.downed = true;
      p.respawnMs = PHYSICS_CONSTANTS.respawnDelayMs;
      p.actor.setVisible(false);
    } else {
      p.invulnMs = PHYSICS_CONSTANTS.invulnerabilityMs;
      p.vx = knockVx;
      p.vy = 8.0;
    }
    this.emitHud();
  }

  private respawnInBubble(p: PlayerState, x: number, y: number, restoreHearts?: number): void {
    p.downed = false;
    p.respawnMs = 0;
    if (typeof restoreHearts === 'number') p.hearts = Math.min(p.config.maxHearts, restoreHearts);
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 3.5;
    p.bubbleMs = 950;
    p.invulnMs = PHYSICS_CONSTANTS.respawnInvulnerabilityMs;
    p.actor.setVisible(true);
    audioSystem.playBubbleTeleport();
    this.burstSparks(new Vector3(x, y + 1.0, 0), '#7dd3fc', 16);
  }

  private stepPhysics(dt: number): void {
    if (!this.world || this.mode !== 'playing') return;
    const dtMs = dt * 1000;
    const w = this.world;

    for (const mp of w.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      const off = Math.sin(this.elapsed * mp.def.speed + mp.phase) * mp.def.range * WORLD_SCALE;
      mp.x = mp.def.axis === 'x' ? mp.originX + off : mp.originX;
      mp.y = mp.def.axis === 'y' ? mp.originY + off : mp.originY;
      mp.node.position.set(mp.x, mp.y, 0);
    }

    for (const cp of w.crumblePlatforms) {
      if (cp.state === 'shaking') {
        cp.timerMs -= dtMs;
        cp.mesh.position.x = cp.originX + Math.sin(this.elapsed * 58) * 0.08;
        if (cp.timerMs <= 0) {
          cp.state = 'gone';
          cp.timerMs = PHYSICS_CONSTANTS.crumbleRespawnMs;
          cp.mesh.setEnabled(false);
          audioSystem.playCrumble();
          this.burstSparks(new Vector3(cp.originX, cp.originY, 0), '#d97706', 14);
        }
      } else if (cp.state === 'gone') {
        cp.timerMs -= dtMs;
        if (cp.timerMs <= 0) {
          cp.state = 'solid';
          cp.mesh.setEnabled(true);
          cp.mesh.position.set(cp.originX, cp.originY, 0);
        }
      }
    }

    const worldMaxX = this.levelData.worldWidth * WORLD_SCALE - 0.8;
    const inputs = [
      {
        p: this.mirac,
        left: this.keysDown.has('ArrowLeft'),
        right: this.keysDown.has('ArrowRight'),
        jump: this.keysDown.has('ArrowUp') || this.keysDown.has('Space'),
      },
      {
        p: this.elis,
        left: this.keysDown.has('KeyA'),
        right: this.keysDown.has('KeyD'),
        jump: this.keysDown.has('KeyW'),
      },
    ];

    for (const { p, left, right, jump } of inputs) {
      if (p.downed) continue;
      const justPressed = jump && !p.jumpWasDown;
      p.jumpWasDown = jump;

      p.invulnMs = Math.max(0, p.invulnMs - dtMs);
      p.bubbleMs = Math.max(0, p.bubbleMs - dtMs);
      p.starMs = Math.max(0, p.starMs - dtMs);
      p.shieldMs = Math.max(0, p.shieldMs - dtMs);
      p.speedMs = Math.max(0, p.speedMs - dtMs);

      const speedMult =
        p.starMs > 0
          ? PHYSICS_CONSTANTS.starPowerSpeedMultiplier
          : p.speedMs > 0
            ? PHYSICS_CONSTANTS.speedBoostMultiplier
            : 1;
      const moveSpeed = p.config.moveSpeed * WORLD_SCALE * speedMult;
      const baseJump = Math.abs(p.config.jumpVelocity) * WORLD_SCALE * (p.starMs > 0 ? 1.1 : 1) * 1.14;

      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (dir !== 0) {
        p.facingDir = dir > 0 ? 1 : -1;
        p.vx += (dir * moveSpeed - p.vx) * Math.min(1, dt * 14);
      } else {
        p.vx += (0 - p.vx) * Math.min(1, dt * 12);
      }

      if (p.onGround) {
        p.coyoteMs = p.config.coyoteTimeMs;
        p.airJumps = 1;
        p.lastSafeX = p.x;
        p.lastSafeY = p.y;
      } else {
        p.coyoteMs = Math.max(0, p.coyoteMs - dtMs);
      }

      if (justPressed) p.jumpBufferMs = p.config.jumpBufferMs;
      else p.jumpBufferMs = Math.max(0, p.jumpBufferMs - dtMs);

      if (p.jumpBufferMs > 0 && p.coyoteMs > 0) {
        p.vy = baseJump;
        p.onGround = false;
        p.coyoteMs = 0;
        p.jumpBufferMs = 0;
        p.actor.triggerTakeoffStretch();
        audioSystem.playJump(p.config.id === 'elis_eva');
      } else if (justPressed && !p.onGround && p.coyoteMs <= 0 && p.airJumps > 0) {
        const mult =
          p.config.id === 'elis_eva'
            ? PHYSICS_CONSTANTS.doubleJumpElisMultiplier
            : PHYSICS_CONSTANTS.doubleJumpMiracMultiplier;
        p.vy = baseJump * mult;
        p.airJumps -= 1;
        p.jumpBufferMs = 0;
        p.actor.triggerDoubleJumpFlip();
        audioSystem.playDoubleJump(p.config.id === 'elis_eva');
        this.burstSparks(new Vector3(p.x, p.y + 0.2, 0), '#fde047', 12);
      }

      if (!jump && p.vy > 4) p.vy *= 0.86;
      p.vy = Math.max(-19.5, p.vy + GRAVITY_3D * dt);

      const prevX = p.x;
      p.x = Math.max(0.8, Math.min(worldMaxX, p.x + p.vx * dt));
      for (const s of w.solids) {
        if (p.y + p.height > s.minY + 0.08 && p.y < s.maxY - 0.08) {
          if (p.x + p.halfW > s.minX && p.x - p.halfW < s.maxX) {
            if (prevX <= s.minX) p.x = s.minX - p.halfW;
            else if (prevX >= s.maxX) p.x = s.maxX + p.halfW;
            p.vx = 0;
          }
        }
      }

      const prevY = p.y;
      p.y += p.vy * dt;
      p.onGround = false;

      for (const s of w.solids) {
        if (p.x + p.halfW > s.minX + 0.04 && p.x - p.halfW < s.maxX - 0.04) {
          if (p.vy <= 0 && prevY >= s.maxY - 0.14 && p.y <= s.maxY) {
            p.y = s.maxY;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy > 0 && prevY + p.height <= s.minY + 0.14 && p.y + p.height >= s.minY) {
            p.y = s.minY - p.height;
            p.vy = 0;
          }
        }
      }

      for (const b of w.breakables) {
        if (b.broken) continue;
        const half = b.size / 2;
        if (p.x + p.halfW > b.x - half && p.x - p.halfW < b.x + half) {
          if (p.vy <= 0 && prevY >= b.y + half - 0.16 && p.y <= b.y + half) {
            p.y = b.y + half;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy > 0 && prevY + p.height <= b.y - half + 0.28 && p.y + p.height >= b.y - half) {
            b.broken = true;
            b.mesh.dispose();
            p.vy = -2.2;
            audioSystem.playBrickBreak();
            this.score += SCORE_VALUES.brickBreak;
            this.burstSparks(new Vector3(b.x, b.y, 0), '#a855f7', 16);
            if (b.hasStar) {
              const pType: PowerUpType =
                p.hearts < p.config.maxHearts
                  ? 'heart'
                  : this.cubePowerToggle++ % 2 === 0
                    ? 'star_power'
                    : 'shield';
              const node = WorldBuilderBabylon.buildPowerUpMesh(pType, this.scene);
              node.position.set(b.x, b.y + 1.0, 0);
              node.parent = w.root;
              w.powerUps.push({
                node,
                x: b.x,
                y: b.y + 1.0,
                originY: b.y + 1.0,
                type: pType,
                collected: false,
              });
            }
            this.emitHud();
          }
        }
      }

      for (const mp of w.movingPlatforms) {
        const halfW = mp.width / 2;
        const top = mp.y + mp.height / 2;
        if (p.x + p.halfW > mp.x - halfW && p.x - p.halfW < mp.x + halfW) {
          if (p.vy <= 0 && prevY >= mp.prevY + mp.height / 2 - 0.25 && p.y <= top + 0.14) {
            p.y = top;
            p.vy = 0;
            p.onGround = true;
            p.x += mp.x - mp.prevX;
          }
        }
      }

      for (const cp of w.crumblePlatforms) {
        if (cp.state === 'gone') continue;
        const halfW = cp.width / 2;
        const top = cp.originY + cp.height / 2;
        if (p.x + p.halfW > cp.originX - halfW && p.x - p.halfW < cp.originX + halfW) {
          if (p.vy <= 0 && prevY >= top - 0.2 && p.y <= top + 0.08) {
            p.y = top;
            p.vy = 0;
            p.onGround = true;
            if (cp.state === 'solid') {
              cp.state = 'shaking';
              cp.timerMs = PHYSICS_CONSTANTS.crumbleDelayMs;
            }
          }
        }
      }

      for (const bp of w.bouncePads) {
        if (Math.abs(p.x - bp.x) < 0.88 && Math.abs(p.y - bp.y) < 0.58 && p.vy <= 1.2) {
          p.vy = bp.power;
          p.onGround = false;
          p.airJumps = 1;
          bp.bounceAnim = 1;
          p.actor.triggerTakeoffStretch();
          audioSystem.playBouncePad();
          this.burstSparks(new Vector3(bp.x, bp.y + 0.2, 0), '#f472b6', 14);
        }
      }

      for (const sr of w.speedRings) {
        if (sr.collected) continue;
        if (Math.hypot(p.x - sr.x, p.y + p.height * 0.5 - sr.y) < 1.2) {
          sr.collected = true;
          sr.node.dispose();
          p.speedMs = PHYSICS_CONSTANTS.speedBoostDurationMs;
          this.score += SCORE_VALUES.speedRingBonus;
          audioSystem.playSpeedRing();
          this.burstSparks(new Vector3(sr.x, sr.y, 0), '#38bdf8', 22);
          this.addPopup(sr.x, sr.y + 0.8, `💨 Hız Halkası! +${SCORE_VALUES.speedRingBonus}`, '#7dd3fc');
          this.emitHud();
        }
      }

      for (const pu of w.powerUps) {
        if (pu.collected) continue;
        if (Math.hypot(p.x - pu.x, p.y + p.height * 0.5 - pu.y) < 1.1) {
          pu.collected = true;
          pu.node.dispose();
          if (pu.type === 'star_power') {
            p.starMs = PHYSICS_CONSTANTS.starPowerDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#facc15', 24);
            this.addPopup(pu.x, pu.y + 1.0, '⚡ YILDIZ GÜCÜ!', '#facc15');
          } else if (pu.type === 'shield') {
            p.shieldMs = PHYSICS_CONSTANTS.shieldDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#22d3ee', 24);
            this.addPopup(pu.x, pu.y + 1.0, '🛡️ KRİSTAL KALKAN!', '#22d3ee');
          } else {
            if (p.hearts < p.config.maxHearts) {
              p.hearts += 1;
              audioSystem.playPowerUp();
              this.addPopup(pu.x, pu.y + 1.0, '❤️ +1 CAN!', '#fb7185');
            } else {
              this.score += SCORE_VALUES.bonusStar;
              audioSystem.playCoin();
              this.addPopup(pu.x, pu.y + 1.0, `❤️ +${SCORE_VALUES.bonusStar}`, '#fb7185');
            }
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#f43f5e', 18);
          }
          this.emitHud();
        }
      }

      for (const c of w.coins) {
        if (c.collected) continue;
        if (Math.hypot(p.x - c.x, p.y + p.height * 0.5 - c.y) < 1.0) {
          c.collected = true;
          c.mesh.dispose();
          this.score += c.value;
          audioSystem.playCoin();
          this.burstSparks(new Vector3(c.x, c.y, 0), '#facc15', 10);
          this.emitHud();
        }
      }

      for (const h of w.hazards) {
        if (p.x + p.halfW > h.minX && p.x - p.halfW < h.maxX && p.y < h.maxY && p.y + p.height > h.minY) {
          this.damagePlayer(p, p.facingDir * -5.5);
        }
      }

      for (const cp of w.checkpoints) {
        if (!cp.activated && Math.abs(p.x - cp.x) < 1.1 && Math.abs(p.y - cp.y) < 2.2) {
          cp.activated = true;
          const cm = cp.crystal.material as StandardMaterial;
          cm.diffuseColor = Color3.FromHexString('#facc15');
          cm.emissiveColor = Color3.FromHexString('#f59e0b');
          cp.light.intensity = 3.2;
          this.activeCheckpoint = { x: cp.x, y: cp.y };
          audioSystem.playCheckpoint();
          this.burstSparks(new Vector3(cp.x, cp.y + 2.0, 0), '#fef08a', 20);
          this.addPopup(cp.x, cp.y + 3.0, 'Kontrol Noktası Kaydedildi!', '#fef08a');
        }
      }

      if (w.portalPos && Math.abs(p.x - w.portalPos.x) < 1.25 && Math.abs(p.y + 0.9 - w.portalPos.y) < 2.2) {
        this.mode = 'level_clear';
        this.score += SCORE_VALUES.levelClearBonus;
        audioSystem.playLevelClear();
        this.burstSparks(w.portalPos, '#facc15', 32);
        this.showBanner('Yıldız Geçidi Açıldı!', `+${SCORE_VALUES.levelClearBonus} Bonus Puan`, 1800);
        this.transitionMs = 1850;
        this.pendingTransition = () => {
          if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1, true);
          else this.showVictory();
        };
        this.emitHud();
        return;
      }

      if (w.princessPos && Math.hypot(p.x - w.princessPos.x, p.y + 0.8 - w.princessPos.y) < 1.85) {
        if (w.boss && !w.boss.defeated) {
          if (this.bossWarnCooldownMs <= 0) {
            this.bossWarnCooldownMs = 1600;
            this.addPopup(w.princessPos.x, w.princessPos.y + 2.4, 'Önce Gölge Kralı’nı Yen!', '#fca5a5');
          }
        } else {
          this.mode = 'level_clear';
          this.score += SCORE_VALUES.levelClearBonus * 2;
          w.princessCage?.dispose();
          this.burstSparks(w.princessPos, '#facc15', 36);
          this.showBanner('Feleksan Kurtarıldı!', 'Harikasınız Miraç ve Elis Eva!', 1900);
          audioSystem.playVictoryFanfare();
          this.transitionMs = 2000;
          this.pendingTransition = () => this.showVictory();
          this.emitHud();
          return;
        }
      }

      p.actor.root.position.set(p.x, p.y, 0);
      p.actor.setVisible(p.invulnMs > 0 ? Math.floor(p.invulnMs / 90) % 2 === 0 : true);
      p.actor.update(dt, {
        vx: p.vx,
        vy: p.vy,
        onGround: p.onGround,
        facingDir: p.facingDir,
        starPower: p.starMs > 0,
        shield: p.shieldMs > 0,
        inBubble: p.bubbleMs > 0,
      });
    }

    for (const e of w.enemies) {
      if (e.defeated) continue;
      if (e.x <= e.minX) e.direction = 1;
      else if (e.x >= e.maxX) e.direction = -1;
      e.x += e.direction * e.speed * dt;
      e.phase += dt * 4.5;
      e.y = e.flying ? e.originY + Math.sin(e.phase) * e.amplitude : e.originY;
      e.node.position.set(e.x, e.y, 0);
      e.node.rotation.y += ((e.direction > 0 ? 0 : Math.PI) - e.node.rotation.y) * Math.min(1, dt * 10);

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        if (Math.hypot(p.x - e.x, p.y + 0.7 - e.y) < 0.96) {
          if (p.starMs > 0) {
            e.defeated = true;
            e.node.dispose();
            this.score += SCORE_VALUES.starSmashBonus;
            audioSystem.playEnemyStomp();
            this.burstSparks(new Vector3(e.x, e.y, 0), '#facc15', 18);
            this.addPopup(e.x, e.y + 0.9, `+${SCORE_VALUES.starSmashBonus}`, '#facc15');
            this.emitHud();
          } else if (p.vy < -0.5 && p.y > e.y + 0.25) {
            e.defeated = true;
            e.node.dispose();
            p.vy = 10.6;
            p.airJumps = 1;
            this.score += SCORE_VALUES.enemyStomp;
            audioSystem.playEnemyStomp();
            this.burstSparks(new Vector3(e.x, e.y, 0), '#22d3ee', 14);
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < e.x ? -6.5 : 6.5);
          }
        }
      }
    }

    if (w.boss && !w.boss.defeated) {
      const b = w.boss;
      b.hurtCooldownMs = Math.max(0, b.hurtCooldownMs - dtMs);
      if (b.x <= b.minX) b.direction = 1;
      else if (b.x >= b.maxX) b.direction = -1;
      const bSpeed = b.hp === 1 ? 4.4 : b.hp === 2 ? 3.5 : 2.7;
      b.x += b.direction * bSpeed * dt;
      b.vy += GRAVITY_3D * dt;
      b.y += b.vy * dt;
      const floorY = pxToY(580);
      if (b.y <= floorY) {
        b.y = floorY;
        b.vy = 0;
        b.onGround = true;
      }
      b.jumpTimerMs -= dtMs;
      if (b.jumpTimerMs <= 0 && b.onGround) {
        b.vy = b.hp === 1 ? 11.8 : 9.8;
        b.onGround = false;
        b.jumpTimerMs = b.hp === 1 ? 1700 : 2400;
      }
      b.node.position.set(b.x, b.y, 0);
      b.node.rotation.y += ((b.direction > 0 ? 0 : Math.PI) - b.node.rotation.y) * Math.min(1, dt * 8);
      b.bodyMesh.setEnabled(b.hurtCooldownMs > 0 ? Math.floor(b.hurtCooldownMs / 90) % 2 === 0 : true);

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        if (Math.abs(p.x - b.x) < 1.28 && p.y < b.y + 2.55 && p.y + p.height > b.y) {
          const isStomp = p.vy < -0.2 && p.y > b.y + 1.55;
          if ((isStomp || p.starMs > 0) && b.hurtCooldownMs <= 0) {
            b.hp -= 1;
            b.hurtCooldownMs = 1100;
            p.vy = 12.2;
            p.airJumps = 1;
            if (b.hp <= 0) {
              b.defeated = true;
              b.node.dispose();
              this.score += SCORE_VALUES.bossDefeatBonus;
              audioSystem.playBossDefeat();
              this.burstSparks(new Vector3(b.x, b.y + 1.5, 0), '#facc15', 36);
              this.showBanner('Gölge Kralı Yenildi!', 'Feleksan’a Koşun!', 2000);
            } else {
              audioSystem.playBossHit();
              this.burstSparks(new Vector3(b.x, b.y + 1.8, 0), '#f43f5e', 18);
              this.addPopup(b.x, b.y + 3.0, 'Tam İsabet!', '#fde047');
            }
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < b.x ? -8 : 8);
          }
        }
      }
    }

    this.highFiveCooldownMs = Math.max(0, this.highFiveCooldownMs - dtMs);
    this.bossWarnCooldownMs = Math.max(0, this.bossWarnCooldownMs - dtMs);

    if (this.mirac.downed && !this.elis.downed) {
      this.mirac.respawnMs -= dtMs;
      if (this.mirac.respawnMs <= 0) this.respawnInBubble(this.mirac, Math.max(1, this.elis.x - 1.2), this.elis.y + 1.2, 2);
    }
    if (this.elis.downed && !this.mirac.downed) {
      this.elis.respawnMs -= dtMs;
      if (this.elis.respawnMs <= 0) this.respawnInBubble(this.elis, Math.max(1, this.mirac.x + 1.2), this.mirac.y + 1.2, 2);
    }

    for (const p of [this.mirac, this.elis]) {
      if (p.downed) continue;
      if (p.y < -3.0) {
        const partner = p === this.mirac ? this.elis : this.mirac;
        this.damagePlayer(p, 0, true);
        if (!p.downed) {
          if (!partner.downed) this.respawnInBubble(p, Math.max(1, partner.x - 1.1), partner.y + 1.5);
          else this.respawnInBubble(p, p.lastSafeX, p.lastSafeY + 1.0);
        }
      }
    }

    if (!this.mirac.downed && !this.elis.downed) {
      const maxLag = COOP_CONSTANTS.maxLagDistance * WORLD_SCALE;
      if (Math.abs(this.mirac.x - this.elis.x) > maxLag) {
        const leader = this.mirac.x >= this.elis.x ? this.mirac : this.elis;
        const lagger = leader === this.mirac ? this.elis : this.mirac;
        this.respawnInBubble(lagger, Math.max(1, leader.x - 1.4), leader.y + 1.2);
      }

      if (
        this.highFiveCooldownMs <= 0 &&
        Math.hypot(this.mirac.x - this.elis.x, this.mirac.y - this.elis.y) < 1.7 &&
        (!this.mirac.onGround || !this.elis.onGround)
      ) {
        this.highFiveCooldownMs = PHYSICS_CONSTANTS.highFiveCooldownMs;
        this.score += SCORE_VALUES.highFiveBonus;
        audioSystem.playHighFive();
        const mx = (this.mirac.x + this.elis.x) / 2;
        const my = (this.mirac.y + this.elis.y) / 2 + 1.7;
        this.burstSparks(new Vector3(mx, my, 0), '#fde047', 16);
        this.addPopup(mx, my + 0.5, `Takım Gücü! +${SCORE_VALUES.highFiveBonus}`, '#fde047');
        this.emitHud();
      }
    }

    if (this.mirac.downed && this.elis.downed) {
      this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
      return;
    }

    // Smooth locked-distance 3D camera
    const active = [this.mirac, this.elis].filter((p) => !p.downed);
    const avgX = active.reduce((s, p) => s + p.x, 0) / active.length;
    const avgY = active.reduce((s, p) => s + p.y, 0) / active.length;
    this.camX += (avgX - this.camX) * Math.min(1, dt * 5.2);
    const desiredY = Math.max(5.2, Math.min(8.6, avgY + 2.3));
    this.camY += (desiredY - this.camY) * Math.min(1, dt * 3.8);
    this.camera.position.set(this.camX, this.camY + 1.8, -19.2);
    this.camera.setTarget(new Vector3(this.camX, this.camY - 0.1, 0));

    w.sunLight.position = new Vector3(this.camX + 10, 24, -14);
  }

  private animateWorld(dt: number): void {
    if (!this.world) return;
    const w = this.world;

    for (const mat of w.waterfallMats) {
      const tex = mat.diffuseTexture as Texture | null;
      if (tex) tex.vOffset -= dt * 1.15;
    }
    for (const c of w.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.0;
      c.mesh.position.y = c.originY + Math.sin(this.elapsed * 3.2 + c.phase) * 0.22;
    }
    for (const pu of w.powerUps) {
      if (pu.collected) continue;
      pu.node.rotation.y += dt * 2.4;
      pu.node.position.y = pu.originY + Math.sin(this.elapsed * 3.5) * 0.22;
    }
    for (const sr of w.speedRings) {
      if (sr.collected) continue;
      sr.node.rotation.y += dt * 2.4;
    }
    for (const bp of w.bouncePads) {
      if (bp.bounceAnim > 0) {
        bp.bounceAnim = Math.max(0, bp.bounceAnim - dt * 5);
        bp.cushion.position.y = 0.16 + Math.sin(bp.bounceAnim * Math.PI) * 0.24;
      }
    }
    for (const cp of w.checkpoints) {
      cp.crystal.rotation.y += dt * (cp.activated ? 3.5 : 1.0);
    }
    if (w.portalVortex) w.portalVortex.rotation.z += dt * 1.5;
    if (w.princessActor) {
      w.princessActor.update(dt, {
        vx: 0,
        vy: 0,
        onGround: true,
        facingDir: -1,
        faceCamera: true,
        starPower: false,
        shield: false,
        inBubble: false,
        celebrating: this.mode === 'level_clear',
      });
    }
    for (const cl of w.clouds) cl.position.x += dt * 0.35;
    for (const tl of w.torchLights) tl.intensity = 2.8 + Math.sin(this.elapsed * 9 + tl.position.x) * 0.6;
    if (w.lavaMat) {
      const pulse = 0.8 + Math.sin(this.elapsed * 3.5) * 0.2;
      w.lavaMat.emissiveColor = new Color3(pulse, pulse * 0.22, 0.08);
    }
  }

  private renderFrame = (): void => {
    const dt = Math.min(0.05, Math.max(0.001, this.engine.getDeltaTime() / 1000));
    this.elapsed += dt;

    if (this.bannerMs > 0) {
      this.bannerMs = Math.max(0, this.bannerMs - dt * 1000);
      if (this.bannerMs === 0) this.emitHud();
    }

    if (this.mode === 'menu' || this.mode === 'victory') {
      const celebrating = this.mode === 'victory';
      this.dioramaActors.forEach((a) =>
        a.update(dt, {
          vx: 0,
          vy: 0,
          onGround: true,
          facingDir: 1,
          faceCamera: true,
          starPower: false,
          shield: false,
          inBubble: false,
          celebrating,
        }),
      );
      if (this.mode === 'menu') {
        this.camera.position.x = Math.sin(this.elapsed * 0.32) * 1.4;
        this.camera.setTarget(new Vector3(0, 1.45, 0));
      }
      void this.confettiPs;
    } else if (this.mode === 'playing') {
      this.accumulator += dt;
      const fixedDt = 1 / 60;
      while (this.accumulator >= fixedDt) {
        this.stepPhysics(fixedDt);
        this.accumulator -= fixedDt;
      }
      this.animateWorld(dt);
      this.hudAccum += dt;
      if (this.hudAccum >= 0.12) {
        this.hudAccum = 0;
        this.emitHud();
      }
    } else if (this.mode === 'level_clear') {
      this.animateWorld(dt);
      this.transitionMs -= dt * 1000;
      if (this.transitionMs <= 0 && this.pendingTransition) {
        const fn = this.pendingTransition;
        this.pendingTransition = null;
        fn();
      }
    }

    this.updateLabels(dt);
    this.scene.render();
  };

  private handleResize = (): void => {
    this.engine.resize();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    audioSystem.unlock();
    this.keysDown.add(e.code);
    if (e.code === 'KeyM') this.toggleMute();
    else if (e.code === 'KeyR' && this.mode === 'playing') this.restartCurrentLevel();
    else if (e.code === 'Escape' && this.mode !== 'menu') this.showMenu();
    else if (e.code === 'Enter' && this.mode === 'menu') this.startLevel(0, false);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.engine.dispose();
  }
}
