import * as THREE from 'three';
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
import { CharacterRig3D } from './CharacterRig3D';
import { ParticleSystem3D } from './ParticleSystem3D';
import { PBRTextures } from './PBRTextures';
import { WorldBuilder3D, type BuiltWorld3D } from './WorldBuilder3D';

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

interface FloatingPopup3D {
  id: string;
  pos: THREE.Vector3;
  text: string;
  color: string;
  life: number;
}

interface PlayerState3D {
  config: CharacterConfig;
  rig: CharacterRig3D;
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

export class GameEngine3D {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly particles: ParticleSystem3D;

  private readonly keysDown = new Set<string>();
  private mode: EngineMode = 'menu';
  private levelIndex = 0;
  private levelData: LevelData = LEVELS[0];
  private world: BuiltWorld3D | null = null;
  private dioramaGroup: THREE.Group | null = null;
  private dioramaRigs: CharacterRig3D[] = [];

  private mirac!: PlayerState3D;
  private elis!: PlayerState3D;

  private score = 0;
  private elapsed = 0;
  private rafId = 0;
  private lastFrameMs = 0;
  private accumulator = 0;
  private hudEmitAccum = 0;
  private confettiAccum = 0;
  private highFiveCooldownMs = 0;
  private bossWarnCooldownMs = 0;
  private cubePowerToggle = 0;
  private popupSeq = 0;
  private activeCheckpoint: { x: number; y: number } | null = null;
  private bannerTitle = '';
  private bannerSub = '';
  private bannerMs = 0;
  private transitionTimerMs = 0;
  private pendingTransition: (() => void) | null = null;
  private camX = 8;
  private camY = 5.5;

  private popups: FloatingPopup3D[] = [];
  private readonly onHudUpdate: (state: HudState) => void;
  private readonly onLabelsUpdate: (labels: ProjectedLabel[]) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (state: HudState) => void,
    onLabelsUpdate: (labels: ProjectedLabel[]) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onLabelsUpdate = onLabelsUpdate;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 420);
    this.particles = new ParticleSystem3D(this.scene);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.showMenu();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private clearScene(): void {
    this.particles.clear();
    this.popups = [];
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world = null;
    }
    if (this.dioramaGroup) {
      this.scene.remove(this.dioramaGroup);
      this.dioramaGroup = null;
      this.dioramaRigs = [];
    }
    if (this.mirac) this.scene.remove(this.mirac.rig.root);
    if (this.elis) this.scene.remove(this.elis.rig.root);
    this.scene.fog = null;
  }

  public showMenu(): void {
    this.clearScene();
    this.mode = 'menu';
    this.pendingTransition = null;
    this.bannerMs = 0;
    this.bannerTitle = '';
    this.bannerSub = '';

    const g = new THREE.Group();
    this.dioramaGroup = g;
    this.scene.add(g);
    this.scene.fog = new THREE.FogExp2('#1e3a8a', 0.014);

    // Sky dome
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 28, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#0f172a') },
          bottomColor: { value: new THREE.Color('#2563eb') },
        },
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*1.2+0.4,0.0,1.0); gl_FragColor=vec4(mix(bottomColor,topColor,h),1.0); }`,
      }),
    );
    g.add(sky);

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#14532d', 1.25);
    const sun = new THREE.DirectionalLight('#fffbeb', 2.2);
    sun.position.set(8, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    g.add(hemi, sun);

    const mats = PBRTextures.getThemeGroundMaterials('meadow');
    const island = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 4.4, 2.2, 32), mats.body);
    island.position.y = -1.3;
    island.receiveShadow = true;
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.8, 0.55, 32), mats.top);
    grass.position.y = 0;
    grass.receiveShadow = true;
    g.add(island, grass);

    const m = new CharacterRig3D('mirac');
    m.root.position.set(-2.2, 0.25, 0.4);
    const f = new CharacterRig3D('feleksan');
    f.root.position.set(0, 0.25, -0.5);
    const e = new CharacterRig3D('elis_eva');
    e.root.position.set(2.2, 0.25, 0.4);
    g.add(m.root, f.root, e.root);
    this.dioramaRigs = [m, f, e];

    this.camera.position.set(0, 2.6, 10.6);
    this.camera.lookAt(0, 1.3, 0);
    this.emitHud();
  }

  public startLevel(levelIndex: number, keepScore = false, spawnAt?: { x: number; y: number }): void {
    audioSystem.unlock();
    this.clearScene();
    this.levelIndex = THREE.MathUtils.clamp(levelIndex, 0, LEVELS.length - 1);
    this.levelData = LEVELS[this.levelIndex];
    if (!keepScore) {
      this.score = 0;
    }
    this.activeCheckpoint = spawnAt ?? null;
    this.mode = 'playing';
    this.pendingTransition = null;
    this.highFiveCooldownMs = 0;
    this.bossWarnCooldownMs = 0;
    this.cubePowerToggle = 0;

    const fogCol =
      this.levelData.theme.id === 'cave'
        ? '#0f172a'
        : this.levelData.theme.id === 'castle'
          ? '#270a18'
          : this.levelData.theme.id === 'sky'
            ? '#7dd3fc'
            : '#7dd3fc';
    this.scene.fog = new THREE.FogExp2(fogCol, this.levelData.theme.id === 'cave' ? 0.012 : 0.0065);

    this.world = WorldBuilder3D.buildLevel(this.levelData);
    this.scene.add(this.world.group);

    const mx = spawnAt ? spawnAt.x - 0.8 : pxToX(this.levelData.spawns.mirac.x);
    const my = spawnAt ? spawnAt.y + 0.6 : pxToY(this.levelData.spawns.mirac.y);
    const ex = spawnAt ? spawnAt.x + 0.8 : pxToX(this.levelData.spawns.elis_eva.x);
    const ey = spawnAt ? spawnAt.y + 0.6 : pxToY(this.levelData.spawns.elis_eva.y);

    this.mirac = this.createPlayerState(CHARACTER_CONFIGS.mirac, mx, my);
    this.elis = this.createPlayerState(CHARACTER_CONFIGS.elis_eva, ex, ey);
    this.scene.add(this.mirac.rig.root, this.elis.rig.root);

    this.camX = (mx + ex) / 2;
    this.camY = Math.max(4.6, (my + ey) / 2 + 1.5);
    this.camera.position.set(this.camX, this.camY + 1.8, 19.5);
    this.camera.lookAt(this.camX, this.camY, 0);

    this.showBanner(`Bölüm ${this.levelData.id}: ${this.levelData.name}`, this.levelData.subtitle, 2200);
    this.emitHud();
  }

  public showVictory(): void {
    this.clearScene();
    this.mode = 'victory';
    audioSystem.playVictoryFanfare();

    const g = new THREE.Group();
    this.dioramaGroup = g;
    this.scene.add(g);
    this.scene.fog = new THREE.FogExp2('#312e81', 0.012);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 28, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#1e1b4b') },
          bottomColor: { value: new THREE.Color('#a21caf') },
        },
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*1.2+0.4,0.0,1.0); gl_FragColor=vec4(mix(bottomColor,topColor,h),1.0); }`,
      }),
    );
    g.add(sky);
    g.add(new THREE.HemisphereLight('#fde047', '#312e81', 1.3));
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(6, 14, 10);
    key.castShadow = true;
    g.add(key);

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.8, 1.4, 32),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.72, roughness: 0.2 }),
    );
    stage.position.y = -0.7;
    stage.receiveShadow = true;
    g.add(stage);

    const m = new CharacterRig3D('mirac');
    m.root.position.set(-2.3, 0, 0);
    const f = new CharacterRig3D('feleksan');
    f.root.position.set(0, 0, 0.2);
    const e = new CharacterRig3D('elis_eva');
    e.root.position.set(2.3, 0, 0);
    g.add(m.root, f.root, e.root);
    this.dioramaRigs = [m, f, e];

    this.camera.position.set(0, 2.5, 9.6);
    this.camera.lookAt(0, 1.4, 0);
    this.emitHud();
  }

  public toggleMute(): void {
    audioSystem.toggleMute();
    this.emitHud();
  }

  public restartCurrentLevel(): void {
    this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
  }

  private createPlayerState(config: CharacterConfig, x: number, y: number): PlayerState3D {
    const rig = new CharacterRig3D(config.id);
    rig.root.position.set(x, y, 0);
    return {
      config,
      rig,
      x,
      y,
      vx: 0,
      vy: 0,
      halfW: config.id === 'elis_eva' ? 0.36 : 0.42,
      height: config.id === 'elis_eva' ? 1.52 : 1.88,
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

  private showBanner(title: string, sub: string, durationMs: number): void {
    this.bannerTitle = title;
    this.bannerSub = sub;
    this.bannerMs = durationMs;
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popupSeq += 1;
    this.popups.push({
      id: `pop_${this.popupSeq}`,
      pos: new THREE.Vector3(x, y, 0.5),
      text,
      color,
      life: 1.05,
    });
  }

  private getPowerHud(p: PlayerState3D): ActivePowerHud | null {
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

  private projectPoint(pos: THREE.Vector3): { x: number; y: number } | null {
    const v = pos.clone().project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  private updateLabels(dt: number): void {
    const labels: ProjectedLabel[] = [];
    if (this.mode === 'playing' && this.world) {
      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        const scr = this.projectPoint(new THREE.Vector3(p.x, p.y + p.height + 0.42, 0));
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
      if (this.world.princessPos && this.world.princessRig) {
        const scr = this.projectPoint(this.world.princessPos.clone().add(new THREE.Vector3(0, 1.3, 0)));
        if (scr) {
          labels.push({ id: 'feleksan', text: 'Feleksan', x: scr.x, y: scr.y, color: '#fde047', size: 'md' });
        }
      }
      if (this.world.boss && !this.world.boss.defeated) {
        const scr = this.projectPoint(new THREE.Vector3(this.world.boss.x, this.world.boss.y + 3.25, 0));
        if (scr) {
          labels.push({ id: 'boss', text: '👑 Gölge Kralı', x: scr.x, y: scr.y, color: '#fca5a5', size: 'md' });
        }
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
      if (scr) {
        labels.push({ id: pop.id, text: pop.text, x: scr.x, y: scr.y, color: pop.color, size: 'lg' });
      }
    }

    this.onLabelsUpdate(labels);
  }

  private damagePlayer(p: PlayerState3D, knockVx: number, ignoreShield = false): void {
    if (p.downed || (p.invulnMs > 0 && !ignoreShield)) return;
    if (p.starMs > 0 && !ignoreShield) return;

    if (p.shieldMs > 0 && !ignoreShield) {
      p.shieldMs = 0;
      p.invulnMs = 1100;
      p.vx = knockVx;
      p.vy = 7.5;
      audioSystem.playShieldBreak();
      this.particles.burst(new THREE.Vector3(p.x, p.y + 0.9, 0), '#22d3ee', 18, 6.5);
      this.addPopup(p.x, p.y + 1.9, '🛡️ Kalkan Korudu!', '#22d3ee');
      this.emitHud();
      return;
    }

    p.hearts = Math.max(0, p.hearts - 1);
    audioSystem.playHurt();
    this.particles.burst(new THREE.Vector3(p.x, p.y + 0.9, 0), '#ef4444', 12, 5.5);

    if (p.hearts <= 0) {
      p.downed = true;
      p.respawnMs = PHYSICS_CONSTANTS.respawnDelayMs;
      p.rig.setVisible(false);
    } else {
      p.invulnMs = PHYSICS_CONSTANTS.invulnerabilityMs;
      p.vx = knockVx;
      p.vy = 8.0;
    }
    this.emitHud();
  }

  private respawnInBubble(p: PlayerState3D, x: number, y: number, restoreHearts?: number): void {
    p.downed = false;
    p.respawnMs = 0;
    if (typeof restoreHearts === 'number') {
      p.hearts = Math.min(p.config.maxHearts, restoreHearts);
    }
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 3.5;
    p.bubbleMs = 950;
    p.invulnMs = PHYSICS_CONSTANTS.respawnInvulnerabilityMs;
    p.rig.setVisible(true);
    audioSystem.playBubbleTeleport();
    this.particles.burst(new THREE.Vector3(x, y + 0.9, 0), '#7dd3fc', 16, 5.5);
  }

  private stepPhysics(dt: number): void {
    if (!this.world || this.mode !== 'playing') return;
    const dtMs = dt * 1000;
    const w = this.world;

    // 1. Moving platforms
    for (const mp of w.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      const off = Math.sin(this.elapsed * mp.def.speed + mp.phase) * mp.def.range * WORLD_SCALE;
      mp.x = mp.def.axis === 'x' ? mp.originX + off : mp.originX;
      mp.y = mp.def.axis === 'y' ? mp.originY + off : mp.originY;
      mp.group.position.set(mp.x, mp.y, 0);
    }

    // 2. Crumbling platforms
    for (const cp of w.crumblePlatforms) {
      if (cp.state === 'shaking') {
        cp.timerMs -= dtMs;
        cp.mesh.position.x = cp.originX + Math.sin(this.elapsed * 58) * 0.08;
        if (cp.timerMs <= 0) {
          cp.state = 'gone';
          cp.timerMs = PHYSICS_CONSTANTS.crumbleRespawnMs;
          cp.mesh.visible = false;
          audioSystem.playCrumble();
          this.particles.burst(new THREE.Vector3(cp.originX, cp.originY, 0), '#d97706', 14, 5.5);
        }
      } else if (cp.state === 'gone') {
        cp.timerMs -= dtMs;
        if (cp.timerMs <= 0) {
          cp.state = 'solid';
          cp.mesh.visible = true;
          cp.mesh.position.set(cp.originX, cp.originY, 0);
        }
      }
    }

    // 3. Player controls & collisions
    const worldMaxX = this.levelData.worldWidth * WORLD_SCALE - 0.8;
    const configs: Array<{ p: PlayerState3D; left: boolean; right: boolean; jump: boolean }> = [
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

    for (const { p, left, right, jump } of configs) {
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
        p.vx = THREE.MathUtils.lerp(p.vx, dir * moveSpeed, Math.min(1, dt * 14));
      } else {
        p.vx = THREE.MathUtils.lerp(p.vx, 0, Math.min(1, dt * 12));
      }

      if (p.onGround) {
        p.coyoteMs = p.config.coyoteTimeMs;
        p.airJumps = 1;
        p.lastSafeX = p.x;
        p.lastSafeY = p.y;
      } else {
        p.coyoteMs = Math.max(0, p.coyoteMs - dtMs);
      }

      if (justPressed) {
        p.jumpBufferMs = p.config.jumpBufferMs;
      } else {
        p.jumpBufferMs = Math.max(0, p.jumpBufferMs - dtMs);
      }

      if (p.jumpBufferMs > 0 && p.coyoteMs > 0) {
        p.vy = baseJump;
        p.onGround = false;
        p.coyoteMs = 0;
        p.jumpBufferMs = 0;
        p.rig.triggerTakeoffStretch();
        audioSystem.playJump(p.config.id === 'elis_eva');
        this.particles.burst(new THREE.Vector3(p.x, p.y, 0), '#e2e8f0', 5, 2.2, -4, 0.55);
      } else if (justPressed && !p.onGround && p.coyoteMs <= 0 && p.airJumps > 0) {
        const mult =
          p.config.id === 'elis_eva'
            ? PHYSICS_CONSTANTS.doubleJumpElisMultiplier
            : PHYSICS_CONSTANTS.doubleJumpMiracMultiplier;
        p.vy = baseJump * mult;
        p.airJumps -= 1;
        p.jumpBufferMs = 0;
        p.rig.triggerDoubleJumpFlip();
        audioSystem.playDoubleJump(p.config.id === 'elis_eva');
        this.particles.burst(new THREE.Vector3(p.x, p.y + 0.2, 0), '#fde047', 12, 5.2, -8, 0.85);
      }

      if (!jump && p.vy > 4) {
        p.vy *= 0.86;
      }

      p.vy = Math.max(-19.5, p.vy + GRAVITY_3D * dt);

      // Horizontal step & collision
      const prevX = p.x;
      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, 0.8, worldMaxX);
      for (const s of w.solids) {
        if (p.y + p.height > s.minY + 0.08 && p.y < s.maxY - 0.08) {
          if (p.x + p.halfW > s.minX && p.x - p.halfW < s.maxX) {
            if (prevX <= s.minX) p.x = s.minX - p.halfW;
            else if (prevX >= s.maxX) p.x = s.maxX + p.halfW;
            p.vx = 0;
          }
        }
      }

      // Vertical step & collision
      const prevY = p.y;
      p.y += p.vy * dt;
      p.onGround = false;

      // Solid platforms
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

      // Breakable crystal blocks
      for (const b of w.breakables) {
        if (b.broken) continue;
        const half = b.size / 2;
        if (p.x + p.halfW > b.x - half && p.x - p.halfW < b.x + half) {
          if (p.vy <= 0 && prevY >= b.y + half - 0.16 && p.y <= b.y + half) {
            p.y = b.y + half;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy > 0 && prevY + p.height <= b.y - half + 0.25 && p.y + p.height >= b.y - half) {
            b.broken = true;
            w.group.remove(b.mesh);
            p.vy = -2.2;
            audioSystem.playBrickBreak();
            this.score += SCORE_VALUES.brickBreak;
            this.particles.burst(new THREE.Vector3(b.x, b.y, 0), '#a855f7', 16, 6.8);
            if (b.hasStar) {
              const pType: PowerUpType =
                p.hearts < p.config.maxHearts
                  ? 'heart'
                  : this.cubePowerToggle++ % 2 === 0
                    ? 'star_power'
                    : 'shield';
              const pg = WorldBuilder3D.buildPowerUpMesh(pType);
              pg.position.set(b.x, b.y + 1.0, 0);
              w.group.add(pg);
              w.powerUps.push({
                group: pg,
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

      // Moving hover platforms (carry players smoothly)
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

      // Crumbling platforms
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

      // Bounce pads
      for (const bp of w.bouncePads) {
        if (Math.abs(p.x - bp.x) < 0.85 && Math.abs(p.y - bp.y) < 0.55 && p.vy <= 1.2) {
          p.vy = bp.power;
          p.onGround = false;
          p.airJumps = 1;
          bp.bounceAnim = 1;
          p.rig.triggerTakeoffStretch();
          audioSystem.playBouncePad();
          this.particles.burst(new THREE.Vector3(bp.x, bp.y + 0.2, 0), '#f472b6', 14, 6.2);
        }
      }

      // Speed rings (consumed immediately!)
      for (const sr of w.speedRings) {
        if (sr.collected) continue;
        if (Math.hypot(p.x - sr.x, p.y + p.height * 0.5 - sr.y) < 1.15) {
          sr.collected = true;
          w.group.remove(sr.group);
          p.speedMs = PHYSICS_CONSTANTS.speedBoostDurationMs;
          this.score += SCORE_VALUES.speedRingBonus;
          audioSystem.playSpeedRing();
          this.particles.burst(new THREE.Vector3(sr.x, sr.y, 0), '#38bdf8', 22, 7.5);
          this.addPopup(sr.x, sr.y + 0.8, `💨 Hız Halkası! +${SCORE_VALUES.speedRingBonus}`, '#7dd3fc');
          this.emitHud();
        }
      }

      // Power-up crystals (consumed immediately!)
      for (const pu of w.powerUps) {
        if (pu.collected) continue;
        if (Math.hypot(p.x - pu.x, p.y + p.height * 0.5 - pu.y) < 1.05) {
          pu.collected = true;
          w.group.remove(pu.group);
          if (pu.type === 'star_power') {
            p.starMs = PHYSICS_CONSTANTS.starPowerDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.particles.burst(new THREE.Vector3(pu.x, pu.y, 0), '#facc15', 24, 8);
            this.addPopup(pu.x, pu.y + 0.9, '⚡ YILDIZ GÜCÜ!', '#facc15');
          } else if (pu.type === 'shield') {
            p.shieldMs = PHYSICS_CONSTANTS.shieldDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.particles.burst(new THREE.Vector3(pu.x, pu.y, 0), '#22d3ee', 24, 7.2);
            this.addPopup(pu.x, pu.y + 0.9, '🛡️ KRİSTAL KALKAN!', '#22d3ee');
          } else {
            if (p.hearts < p.config.maxHearts) {
              p.hearts += 1;
              audioSystem.playPowerUp();
              this.addPopup(pu.x, pu.y + 0.9, '❤️ +1 CAN!', '#fb7185');
            } else {
              this.score += SCORE_VALUES.bonusStar;
              audioSystem.playCoin();
              this.addPopup(pu.x, pu.y + 0.9, `❤️ +${SCORE_VALUES.bonusStar}`, '#fb7185');
            }
            this.particles.burst(new THREE.Vector3(pu.x, pu.y, 0), '#f43f5e', 18, 6.5);
          }
          this.emitHud();
        }
      }

      // Coins
      for (const c of w.coins) {
        if (c.collected) continue;
        if (Math.hypot(p.x - c.x, p.y + p.height * 0.5 - c.y) < 0.95) {
          c.collected = true;
          w.group.remove(c.mesh);
          this.score += c.value;
          audioSystem.playCoin();
          this.particles.burst(new THREE.Vector3(c.x, c.y, 0), '#facc15', 8, 4.5, -10, 0.7);
          this.emitHud();
        }
      }

      // Hazard crystal spikes
      for (const h of w.hazards) {
        if (p.x + p.halfW > h.minX && p.x - p.halfW < h.maxX && p.y < h.maxY && p.y + p.height > h.minY) {
          this.damagePlayer(p, p.facingDir * -5.5);
        }
      }

      // Checkpoints
      for (const cp of w.checkpoints) {
        if (!cp.activated && Math.abs(p.x - cp.x) < 1.1 && Math.abs(p.y - cp.y) < 2.2) {
          cp.activated = true;
          const cm = cp.crystal.material as THREE.MeshStandardMaterial;
          cm.color.set('#facc15');
          cm.emissive.set('#f59e0b');
          cm.emissiveIntensity = 1.1;
          cp.light.intensity = 3.2;
          this.activeCheckpoint = { x: cp.x, y: cp.y };
          audioSystem.playCheckpoint();
          this.particles.burst(new THREE.Vector3(cp.x, cp.y + 2.0, 0), '#fef08a', 20, 6.5);
          this.addPopup(cp.x, cp.y + 3.0, 'Kontrol Noktası Kaydedildi!', '#fef08a');
        }
      }

      // Portal / Princess goal
      if (w.portalPos && p.x > w.portalPos.x - 1.1 && p.x < w.portalPos.x + 1.1 && Math.abs(p.y + 0.9 - w.portalPos.y) < 2.1) {
        this.mode = 'level_clear';
        this.score += SCORE_VALUES.levelClearBonus;
        audioSystem.playLevelClear();
        this.particles.burst(w.portalPos, '#c084fc', 32, 8.5);
        this.showBanner('Yıldız Geçidi Açıldı!', `+${SCORE_VALUES.levelClearBonus} Bonus Puan`, 1800);
        this.transitionTimerMs = 1850;
        this.pendingTransition = () => {
          if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1, true);
          else this.showVictory();
        };
        this.emitHud();
        return;
      }

      if (w.princessPos && Math.hypot(p.x - w.princessPos.x, p.y + 0.8 - w.princessPos.y) < 1.8) {
        if (w.boss && !w.boss.defeated) {
          if (this.bossWarnCooldownMs <= 0) {
            this.bossWarnCooldownMs = 1600;
            this.addPopup(w.princessPos.x, w.princessPos.y + 2.2, 'Önce Gölge Kralı’nı Yen!', '#fca5a5');
          }
        } else {
          this.mode = 'level_clear';
          this.score += SCORE_VALUES.levelClearBonus * 2;
          if (w.princessCage) w.group.remove(w.princessCage);
          this.particles.burst(w.princessPos, '#facc15', 38, 9.5);
          this.showBanner('Feleksan Kurtarıldı!', 'Harikasınız Miraç ve Elis Eva!', 1900);
          audioSystem.playVictoryFanfare();
          this.transitionTimerMs = 2000;
          this.pendingTransition = () => this.showVictory();
          this.emitHud();
          return;
        }
      }

      // Update visual rig
      p.rig.root.position.set(p.x, p.y, 0);
      p.rig.root.visible = p.invulnMs > 0 ? Math.floor(p.invulnMs / 90) % 2 === 0 : true;
      p.rig.updateAnimation(dt, {
        vx: p.vx,
        vy: p.vy,
        onGround: p.onGround,
        facingDir: p.facingDir,
        starPower: p.starMs > 0,
        shield: p.shieldMs > 0,
        inBubble: p.bubbleMs > 0,
      });
    }

    // 4. Enemies
    for (const e of w.enemies) {
      if (e.defeated) continue;
      if (e.x <= e.minX) e.direction = 1;
      else if (e.x >= e.maxX) e.direction = -1;
      e.x += e.direction * e.speed * dt;
      e.phase += dt * 4.5;
      e.y = e.flying ? e.originY + Math.sin(e.phase) * e.amplitude : e.originY;
      e.group.position.set(e.x, e.y, 0);
      e.group.rotation.y = THREE.MathUtils.lerp(
        e.group.rotation.y,
        e.direction > 0 ? 0 : Math.PI,
        Math.min(1, dt * 10),
      );

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        if (Math.hypot(p.x - e.x, p.y + 0.65 - e.y) < 0.92) {
          if (p.starMs > 0) {
            e.defeated = true;
            w.group.remove(e.group);
            this.score += SCORE_VALUES.starSmashBonus;
            audioSystem.playEnemyStomp();
            this.particles.burst(new THREE.Vector3(e.x, e.y, 0), '#facc15', 18, 7.5);
            this.addPopup(e.x, e.y + 0.8, `+${SCORE_VALUES.starSmashBonus}`, '#facc15');
            this.emitHud();
          } else if (p.vy < -0.5 && p.y > e.y + 0.25) {
            e.defeated = true;
            w.group.remove(e.group);
            p.vy = 10.6;
            p.airJumps = 1;
            this.score += SCORE_VALUES.enemyStomp;
            audioSystem.playEnemyStomp();
            this.particles.burst(new THREE.Vector3(e.x, e.y, 0), '#22d3ee', 14, 6);
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < e.x ? -6.5 : 6.5);
          }
        }
      }
    }

    // 5. Boss (Gölge Kralı)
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
      b.group.position.set(b.x, b.y, 0);
      b.group.rotation.y = THREE.MathUtils.lerp(
        b.group.rotation.y,
        b.direction > 0 ? 0 : Math.PI,
        Math.min(1, dt * 8),
      );
      b.bodyMesh.visible = b.hurtCooldownMs > 0 ? Math.floor(b.hurtCooldownMs / 90) % 2 === 0 : true;

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        if (Math.abs(p.x - b.x) < 1.25 && p.y < b.y + 2.5 && p.y + p.height > b.y) {
          const isStomp = p.vy < -0.2 && p.y > b.y + 1.55;
          if ((isStomp || p.starMs > 0) && b.hurtCooldownMs <= 0) {
            b.hp -= 1;
            b.hurtCooldownMs = 1100;
            p.vy = 12.2;
            p.airJumps = 1;
            if (b.hp <= 0) {
              b.defeated = true;
              w.group.remove(b.group);
              this.score += SCORE_VALUES.bossDefeatBonus;
              audioSystem.playBossDefeat();
              this.particles.burst(new THREE.Vector3(b.x, b.y + 1.5, 0), '#facc15', 40, 10);
              this.showBanner('Gölge Kralı Yenildi!', 'Feleksan’a Koşun!', 2000);
            } else {
              audioSystem.playBossHit();
              this.particles.burst(new THREE.Vector3(b.x, b.y + 1.8, 0), '#f43f5e', 20, 7.5);
              this.addPopup(b.x, b.y + 3.0, 'Tam İsabet!', '#fde047');
            }
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < b.x ? -8 : 8);
          }
        }
      }
    }

    // 6. Co-op respawn, pit rescue, lag catch-up, High-Five
    this.highFiveCooldownMs = Math.max(0, this.highFiveCooldownMs - dtMs);
    this.bossWarnCooldownMs = Math.max(0, this.bossWarnCooldownMs - dtMs);

    if (this.mirac.downed && !this.elis.downed) {
      this.mirac.respawnMs -= dtMs;
      if (this.mirac.respawnMs <= 0) {
        this.respawnInBubble(this.mirac, Math.max(1, this.elis.x - 1.2), this.elis.y + 1.2, 2);
      }
    }
    if (this.elis.downed && !this.mirac.downed) {
      this.elis.respawnMs -= dtMs;
      if (this.elis.respawnMs <= 0) {
        this.respawnInBubble(this.elis, Math.max(1, this.mirac.x + 1.2), this.mirac.y + 1.2, 2);
      }
    }

    for (const p of [this.mirac, this.elis]) {
      if (p.downed) continue;
      if (p.y < -3.0) {
        const partner = p === this.mirac ? this.elis : this.mirac;
        this.damagePlayer(p, 0, true);
        if (!p.downed) {
          if (!partner.downed) {
            this.respawnInBubble(p, Math.max(1, partner.x - 1.1), partner.y + 1.5);
          } else {
            this.respawnInBubble(p, p.lastSafeX, p.lastSafeY + 1.0);
          }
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
        Math.hypot(this.mirac.x - this.elis.x, this.mirac.y - this.elis.y) < 1.6 &&
        (!this.mirac.onGround || !this.elis.onGround)
      ) {
        this.highFiveCooldownMs = PHYSICS_CONSTANTS.highFiveCooldownMs;
        this.score += SCORE_VALUES.highFiveBonus;
        audioSystem.playHighFive();
        const mx = (this.mirac.x + this.elis.x) / 2;
        const my = (this.mirac.y + this.elis.y) / 2 + 1.5;
        this.particles.burst(new THREE.Vector3(mx, my, 0), '#fde047', 16, 6);
        this.addPopup(mx, my + 0.5, `Takım Gücü! +${SCORE_VALUES.highFiveBonus}`, '#fde047');
        this.emitHud();
      }
    }

    if (this.mirac.downed && this.elis.downed) {
      this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
      return;
    }

    // 7. Smooth 3D side-scrolling perspective camera (NEVER shrinks weirdly!)
    const active = [this.mirac, this.elis].filter((p) => !p.downed);
    const avgX = active.reduce((s, p) => s + p.x, 0) / active.length;
    const avgY = active.reduce((s, p) => s + p.y, 0) / active.length;
    this.camX = THREE.MathUtils.lerp(this.camX, avgX, Math.min(1, dt * 5.2));
    this.camY = THREE.MathUtils.lerp(this.camY, THREE.MathUtils.clamp(avgY + 2.2, 5.2, 8.6), Math.min(1, dt * 3.8));
    this.camera.position.set(this.camX, this.camY + 1.7, 19.6);
    this.camera.lookAt(this.camX, this.camY - 0.1, 0);

    // Shadow camera follows active area so shadows stay razor-sharp
    w.sunLight.position.set(this.camX + 10, 26, 18);
    w.sunLight.target.position.set(this.camX, 4, 0);
  }

  private animateWorldProps(dt: number): void {
    if (!this.world) return;
    const w = this.world;
    for (const c of w.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.1;
      c.mesh.position.y = c.originY + Math.sin(this.elapsed * 3.2 + c.phase) * 0.22;
    }
    for (const pu of w.powerUps) {
      if (pu.collected) continue;
      pu.group.rotation.y += dt * 2.4;
      pu.group.position.y = pu.originY + Math.sin(this.elapsed * 3.5) * 0.22;
    }
    for (const sr of w.speedRings) {
      if (sr.collected) continue;
      sr.group.rotation.y += dt * 2.2;
    }
    for (const bp of w.bouncePads) {
      if (bp.bounceAnim > 0) {
        bp.bounceAnim = Math.max(0, bp.bounceAnim - dt * 5);
        bp.cushion.position.y = 0.16 + Math.sin(bp.bounceAnim * Math.PI) * 0.22;
        bp.cushion.scale.set(1 + bp.bounceAnim * 0.16, 1 - bp.bounceAnim * 0.3, 1 + bp.bounceAnim * 0.16);
      }
    }
    for (const cp of w.checkpoints) {
      cp.crystal.rotation.y += dt * (cp.activated ? 3.5 : 1.0);
    }
    if (w.portalVortex) {
      w.portalVortex.rotation.z += dt * 1.4;
    }
    if (w.princessRig) {
      w.princessRig.updateAnimation(dt, {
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
    for (const cl of w.clouds) {
      cl.position.x += dt * 0.35;
    }
    for (const tl of w.torchLights) {
      tl.intensity = 2.6 + Math.sin(this.elapsed * 9 + tl.position.x) * 0.6;
    }
    if (w.lavaMesh) {
      (w.lavaMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
        1.05 + Math.sin(this.elapsed * 3.5) * 0.25;
    }
  }

  private loop = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const frameDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.elapsed += frameDt;

    if (this.bannerMs > 0) {
      this.bannerMs = Math.max(0, this.bannerMs - frameDt * 1000);
      if (this.bannerMs === 0) this.emitHud();
    }

    if (this.mode === 'menu' && this.dioramaGroup) {
      this.dioramaGroup.rotation.y = Math.sin(this.elapsed * 0.28) * 0.16;
      this.dioramaRigs.forEach((rig) => {
        rig.updateAnimation(frameDt, {
          vx: 0,
          vy: 0,
          onGround: true,
          facingDir: 1,
          faceCamera: true,
          starPower: false,
          shield: false,
          inBubble: false,
        });
      });
    } else if (this.mode === 'victory' && this.dioramaGroup) {
      this.dioramaRigs.forEach((rig) => {
        rig.updateAnimation(frameDt, {
          vx: 0,
          vy: 0,
          onGround: true,
          facingDir: 1,
          faceCamera: true,
          starPower: false,
          shield: false,
          inBubble: false,
          celebrating: true,
        });
      });
      this.confettiAccum += frameDt;
      if (this.confettiAccum >= 0.08) {
        this.confettiAccum = 0;
        this.particles.spawnConfettiBurst(new THREE.Vector3(0, 1.8, 0), 4);
      }
    } else if (this.mode === 'playing') {
      this.accumulator += frameDt;
      const fixedDt = 1 / 60;
      while (this.accumulator >= fixedDt) {
        this.stepPhysics(fixedDt);
        this.accumulator -= fixedDt;
      }
      this.animateWorldProps(frameDt);
      this.hudEmitAccum += frameDt;
      if (this.hudEmitAccum >= 0.12) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.mode === 'level_clear') {
      this.animateWorldProps(frameDt);
      this.transitionTimerMs -= frameDt * 1000;
      if (this.transitionTimerMs <= 0 && this.pendingTransition) {
        const fn = this.pendingTransition;
        this.pendingTransition = null;
        fn();
      }
    }

    this.particles.update(frameDt);
    this.updateLabels(frameDt);
    this.renderer.render(this.scene, this.camera);
  };

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    audioSystem.unlock();
    this.keysDown.add(e.code);

    if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'KeyR' && this.mode === 'playing') {
      this.restartCurrentLevel();
    } else if (e.code === 'Escape' && this.mode !== 'menu') {
      this.showMenu();
    } else if (e.code === 'Enter' && this.mode === 'menu') {
      this.startLevel(0, false);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
