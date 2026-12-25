import * as THREE from 'three';
import type { CharacterId } from '../config/characterConfig';
import { PBRTextures } from './PBRTextures';

export interface RigAnimParams {
  vx: number;
  vy: number;
  onGround: boolean;
  facingDir: 1 | -1;
  faceCamera?: boolean;
  starPower: boolean;
  shield: boolean;
  inBubble: boolean;
  celebrating?: boolean;
}

/**
 * Gerçek hiyerarşik 3D eklemli karakter (Unity/Unreal tarzı):
 * - Miraç: Gri-kahve hoodie, zeytin-haki pantolon, akıllı saat, koyu ayakkabı, kısa sakal
 * - Elis Eva: Lacivert "FİNAL EST. 1980 SCHOOLS" hoodie, ekose kapüşon, kırmızı-beyaz şeritli siyah eşofman,
 *   beyaz spor ayakkabı ve fiziksel sallanan iki örgülü saç kuyruğu!
 * - Feleksan: Mor-zümrüt prenses elbisesi, pelerin ve parlayan altın taç!
 */
export class CharacterRig3D {
  public readonly id: CharacterId;
  public readonly root = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly braidL = new THREE.Group();
  private readonly braidR = new THREE.Group();
  private readonly starAuraGroup = new THREE.Group();
  private readonly shieldMesh: THREE.Mesh;
  private readonly bubbleMesh: THREE.Mesh;
  private readonly bodyScaleFactor: number;

  private animPhase = Math.random() * Math.PI * 2;
  private targetYaw = Math.PI / 2;
  private flipAngle = 0;
  private flipping = false;
  private squashY = 1;
  private squashXZ = 1;
  private wasOnGround = true;

  constructor(id: CharacterId) {
    this.id = id;
    this.bodyScaleFactor = id === 'elis_eva' ? 0.8 : id === 'feleksan' ? 0.94 : 1.0;

    this.root.add(this.pivot);
    this.pivot.add(this.bodyGroup);
    this.bodyGroup.scale.setScalar(this.bodyScaleFactor);

    this.buildCharacterGeometry();

    // 3D Yıldız Gücü Aurası (dönen 3D yıldızlar + ışık)
    const starMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.8,
    });
    const miniGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < 4; i += 1) {
      const m = new THREE.Mesh(miniGeo, starMat);
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.88, 0.95 + (i % 2) * 0.25, Math.sin(a) * 0.88);
      this.starAuraGroup.add(m);
    }
    const auraLight = new THREE.PointLight('#facc15', 2.4, 5.5);
    auraLight.position.set(0, 1.0, 0);
    this.starAuraGroup.add(auraLight);
    this.starAuraGroup.visible = false;
    this.pivot.add(this.starAuraGroup);

    // 3D Kristal Kalkan Küresi
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.08 * this.bodyScaleFactor + 0.14, 24, 20),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.2,
      }),
    );
    this.shieldMesh.position.y = 0.95 * this.bodyScaleFactor;
    this.shieldMesh.visible = false;
    this.pivot.add(this.shieldMesh);

    // 3D Baloncuk Kurtarma Küresi
    this.bubbleMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.22 * this.bodyScaleFactor + 0.12, 24, 20),
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.38,
        roughness: 0.05,
        metalness: 0.15,
      }),
    );
    this.bubbleMesh.position.y = 0.98 * this.bodyScaleFactor;
    this.bubbleMesh.visible = false;
    this.pivot.add(this.bubbleMesh);

    this.pivot.rotation.y = Math.PI / 2;
  }

  private buildCharacterGeometry(): void {
    const isMirac = this.id === 'mirac';
    const isElis = this.id === 'elis_eva';

    const skinMat = new THREE.MeshStandardMaterial({
      color: isMirac ? '#f0bfa0' : '#f7d0b8',
      roughness: 0.55,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: isMirac ? '#2c1e16' : isElis ? '#3f281d' : '#351c14',
      roughness: 0.65,
      metalness: 0.06,
    });
    const topMat = isMirac
      ? new THREE.MeshStandardMaterial({ color: '#6b645c', roughness: 0.85, metalness: 0.03 })
      : isElis
        ? new THREE.MeshStandardMaterial({
            map: PBRTextures.createElisHoodieTexture(),
            roughness: 0.78,
            metalness: 0.04,
          })
        : new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.45, metalness: 0.18 });

    const sleeveMat = isMirac
      ? new THREE.MeshStandardMaterial({ color: '#6b645c', roughness: 0.85 })
      : isElis
        ? new THREE.MeshStandardMaterial({ color: '#14213d', roughness: 0.8 })
        : new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.5 });

    const pantsMat = isMirac
      ? new THREE.MeshStandardMaterial({ color: '#6d6b52', roughness: 0.82 })
      : isElis
        ? new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.8 })
        : new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.5 });

    const shoeMat = isElis
      ? new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.08 })
      : isMirac
        ? new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.45, metalness: 0.12 })
        : new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.6 });

    // GÖVDE
    if (this.id === 'feleksan') {
      const gown = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.92, 18), topMat);
      gown.position.y = 0.78;
      gown.castShadow = true;
      this.bodyGroup.add(gown);
      const sash = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.045, 10, 20),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.2 }),
      );
      sash.rotation.x = Math.PI / 2;
      sash.position.y = 0.94;
      this.bodyGroup.add(sash);
      // Pelerin
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.78, 0.08),
        new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.5 }),
      );
      cape.position.set(0, 0.92, -0.26);
      cape.rotation.x = 0.18;
      cape.castShadow = true;
      this.bodyGroup.add(cape);
    } else {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.34, 10, 18), topMat);
      torso.position.y = 0.98;
      torso.scale.set(1.08, 1, 0.86);
      torso.castShadow = true;
      torso.receiveShadow = true;
      this.bodyGroup.add(torso);

      // Hoodie yakası / kapüşon
      const hoodMat = isElis
        ? new THREE.MeshStandardMaterial({ map: PBRTextures.createPlaidTexture(), roughness: 0.8 })
        : topMat;
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.08, 10, 18), hoodMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.set(0, 1.24, -0.04);
      this.bodyGroup.add(hood);
      const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), topMat);
      hoodBack.scale.set(1.1, 0.7, 0.85);
      hoodBack.position.set(0, 1.18, -0.24);
      this.bodyGroup.add(hoodBack);

      if (isMirac) {
        // Ön kanguru cep
        const pocket = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.18, 0.12),
          new THREE.MeshStandardMaterial({ color: '#5c554e', roughness: 0.88 }),
        );
        pocket.position.set(0, 0.86, 0.2);
        this.bodyGroup.add(pocket);
      }
    }

    // KAFA
    this.headGroup.position.set(0, 1.56, 0.02);
    this.bodyGroup.add(this.headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), skinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.headGroup.add(headMesh);

    // Kulaklar
    const earGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.3, -0.01, -0.02);
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.position.set(0.3, -0.01, -0.02);
    this.headGroup.add(earL, earR);

    // 3D Gözler, Burun & Gülümseme
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1 });
    const irisMat = new THREE.MeshStandardMaterial({ color: '#3b2016', roughness: 0.15 });
    for (const sx of [-0.11, 0.11]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeWhiteMat);
      ew.position.set(sx, 0.04, 0.265);
      ew.scale.set(0.95, 1.15, 0.55);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), irisMat);
      ir.position.set(sx, 0.04, 0.295);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      glint.position.set(sx + 0.014, 0.058, 0.322);
      this.headGroup.add(ew, ir, glint);

      // Kaş
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.03), hairMat);
      brow.position.set(sx, 0.135, 0.275);
      this.headGroup.add(brow);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), skinMat);
    nose.position.set(0, -0.025, 0.315);
    this.headGroup.add(nose);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.016, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: isMirac ? '#9f1239' : '#e11d48', roughness: 0.4 }),
    );
    smile.position.set(0, -0.095, 0.275);
    smile.rotation.z = Math.PI;
    this.headGroup.add(smile);

    // Saç
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.335, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCap.position.set(0, 0.025, -0.02);
    hairCap.rotation.x = -0.25;
    hairCap.castShadow = true;
    this.headGroup.add(hairCap);

    if (isMirac) {
      // Miraç ön saç perçemi & kısa sakal & gümüş küpe
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), hairMat);
      tuft.scale.set(1.5, 0.65, 0.9);
      tuft.position.set(0, 0.27, 0.12);
      this.headGroup.add(tuft);
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 18, 14, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.36),
        hairMat,
      );
      beard.scale.set(1.03, 1.0, 1.05);
      beard.position.set(0, -0.04, 0.02);
      this.headGroup.add(beard);
      const earring = new THREE.Mesh(
        new THREE.TorusGeometry(0.026, 0.008, 8, 12),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.15 }),
      );
      earring.position.set(-0.31, -0.07, -0.01);
      this.headGroup.add(earring);
    } else if (isElis) {
      // Elis Eva iki örgülü saç kuyruğu (hareket ettikçe sallanır!)
      this.braidL.position.set(-0.27, 0.06, -0.1);
      this.braidR.position.set(0.27, 0.06, -0.1);
      for (const bGroup of [this.braidL, this.braidR]) {
        for (let i = 0; i < 3; i += 1) {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.075 - i * 0.01, 10, 10), hairMat);
          bead.position.y = -i * 0.11;
          bead.castShadow = true;
          bGroup.add(bead);
        }
        const tie = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.014, 8, 12),
          new THREE.MeshStandardMaterial({ color: '#ef4444' }),
        );
        tie.rotation.x = Math.PI / 2;
        tie.position.y = -0.25;
        bGroup.add(tie);
      }
      this.headGroup.add(this.braidL, this.braidR);
    } else {
      // Feleksan uzun saç + altın 3D taç
      const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.36, 8, 14), hairMat);
      backHair.position.set(0, -0.16, -0.16);
      this.headGroup.add(backHair);
      const crownMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#b45309',
        emissiveIntensity: 0.25,
        metalness: 0.88,
        roughness: 0.16,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 16), crownMat);
      band.position.y = 0.33;
      this.headGroup.add(band);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), crownMat);
        tip.position.set(Math.sin(a) * 0.16, 0.43, Math.cos(a) * 0.16);
        this.headGroup.add(tip);
      }
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 0.8 }),
      );
      gem.position.set(0, 0.35, 0.2);
      this.headGroup.add(gem);
    }

    // KOLLAR
    this.armL.position.set(-0.34, 1.18, 0);
    this.armR.position.set(0.34, 1.18, 0);
    for (const [idx, arm] of [
      [0, this.armL],
      [1, this.armR],
    ] as const) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 8, 12), sleeveMat);
      sleeve.position.y = -0.22;
      sleeve.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), skinMat);
      hand.position.y = -0.45;
      arm.add(sleeve, hand);
      if (isMirac && idx === 1) {
        // Miraç siyah akıllı saat
        const watch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.095, 0.095, 0.055, 16),
          new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.2 }),
        );
        watch.position.y = -0.35;
        arm.add(watch);
      }
      this.bodyGroup.add(arm);
    }

    // BACAKLAR & SPOR AYAKKABILAR
    this.legL.position.set(-0.14, 0.66, 0);
    this.legR.position.set(0.14, 0.66, 0);
    for (const [idx, leg] of [
      [0, this.legL],
      [1, this.legR],
    ] as const) {
      const trouser = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.32, 8, 12), pantsMat);
      trouser.position.y = -0.24;
      trouser.castShadow = true;
      leg.add(trouser);

      if (isElis) {
        // Kırmızı-beyaz yan şerit
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.44, 0.05),
          new THREE.MeshStandardMaterial({ color: '#ef4444' }),
        );
        stripe.position.set(idx === 0 ? -0.105 : 0.105, -0.24, 0);
        leg.add(stripe);
      }

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.34), shoeMat);
      shoe.position.set(0, -0.56, 0.07);
      shoe.castShadow = true;
      leg.add(shoe);
      this.bodyGroup.add(leg);
    }
  }

  public triggerDoubleJumpFlip(): void {
    this.flipping = true;
    this.flipAngle = 0;
    this.squashY = 1.2;
    this.squashXZ = 0.86;
  }

  public triggerTakeoffStretch(): void {
    this.squashY = 1.18;
    this.squashXZ = 0.88;
  }

  public updateAnimation(dt: number, params: RigAnimParams): void {
    // Yönlü 3D dönüş (Y ekseninde pürüzsüz dönüş!)
    this.targetYaw = params.faceCamera ? 0 : params.facingDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    let diff = this.targetYaw - this.pivot.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.pivot.rotation.y += diff * Math.min(1, dt * 14);

    // Çift zıplama 360° 3D takla!
    if (this.flipping) {
      this.flipAngle += dt * 14.5;
      if (this.flipAngle >= Math.PI * 2) {
        this.flipAngle = 0;
        this.flipping = false;
      }
      this.bodyGroup.rotation.x = this.flipAngle;
    } else {
      const leanTarget = params.onGround ? Math.min(0.2, Math.abs(params.vx) * 0.022) : 0.08;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(
        this.bodyGroup.rotation.x,
        params.faceCamera ? 0 : leanTarget,
        Math.min(1, dt * 10),
      );
    }

    // Yere iniş squashi
    if (params.onGround && !this.wasOnGround) {
      this.squashY = 0.8;
      this.squashXZ = 1.16;
    }
    this.wasOnGround = params.onGround;
    this.squashY = THREE.MathUtils.lerp(this.squashY, 1, Math.min(1, dt * 12));
    this.squashXZ = THREE.MathUtils.lerp(this.squashXZ, 1, Math.min(1, dt * 12));
    const powerSize = params.starPower ? 1.15 : 1.0;
    this.bodyGroup.scale.set(
      this.bodyScaleFactor * this.squashXZ * powerSize,
      this.bodyScaleFactor * this.squashY * powerSize,
      this.bodyScaleFactor * this.squashXZ * powerSize,
    );

    const speed = Math.abs(params.vx);

    if (params.celebrating) {
      this.animPhase += dt * 9;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.animPhase)) * 0.35;
      this.armL.rotation.x = -2.4 + Math.sin(this.animPhase * 2) * 0.35;
      this.armR.rotation.x = -2.4 - Math.sin(this.animPhase * 2) * 0.35;
      this.legL.rotation.x = Math.sin(this.animPhase) * 0.25;
      this.legR.rotation.x = -Math.sin(this.animPhase) * 0.25;
    } else if (!params.onGround) {
      // Zıplama/düşüş dinamik pozu
      this.bodyGroup.position.y = 0;
      const rising = params.vy > 0;
      this.legL.rotation.x = rising ? -0.65 : 0.35;
      this.legR.rotation.x = rising ? 0.5 : -0.25;
      this.armL.rotation.x = rising ? -2.2 : -0.8;
      this.armR.rotation.x = rising ? -1.4 : -0.5;
      this.braidL.rotation.x = rising ? 0.55 : -0.4;
      this.braidR.rotation.x = rising ? 0.55 : -0.4;
    } else if (speed > 0.35) {
      // Gerçek eklemli 3D koşma döngüsü
      this.animPhase += dt * (8 + speed * 1.15);
      const s = Math.sin(this.animPhase);
      this.bodyGroup.position.y = Math.abs(s) * 0.14;
      this.legL.rotation.x = s * 0.95;
      this.legR.rotation.x = -s * 0.95;
      this.armL.rotation.x = -s * 0.85;
      this.armR.rotation.x = s * 0.85;
      this.braidL.rotation.z = 0.22 + Math.abs(s) * 0.25;
      this.braidR.rotation.z = -0.22 - Math.abs(s) * 0.25;
      this.braidL.rotation.x = 0.35 + s * 0.2;
      this.braidR.rotation.x = 0.35 - s * 0.2;
    } else {
      // Idle nefes alma
      this.animPhase += dt * 2.4;
      const b = Math.sin(this.animPhase);
      this.bodyGroup.position.y = b * 0.03;
      this.legL.rotation.x = THREE.MathUtils.lerp(this.legL.rotation.x, 0, Math.min(1, dt * 10));
      this.legR.rotation.x = THREE.MathUtils.lerp(this.legR.rotation.x, 0, Math.min(1, dt * 10));
      this.armL.rotation.x = THREE.MathUtils.lerp(this.armL.rotation.x, b * 0.08, Math.min(1, dt * 10));
      this.armR.rotation.x = THREE.MathUtils.lerp(this.armR.rotation.x, -b * 0.08, Math.min(1, dt * 10));
      this.braidL.rotation.z = 0.12 + b * 0.04;
      this.braidR.rotation.z = -0.12 - b * 0.04;
      this.braidL.rotation.x = 0.08;
      this.braidR.rotation.x = 0.08;
    }

    // Aura & kalkan & baloncuk
    this.starAuraGroup.visible = params.starPower;
    if (params.starPower) {
      this.starAuraGroup.rotation.y += dt * 4.2;
    }
    this.shieldMesh.visible = params.shield;
    if (params.shield) {
      this.shieldMesh.rotation.y += dt * 1.4;
    }
    this.bubbleMesh.visible = params.inBubble;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }
}
