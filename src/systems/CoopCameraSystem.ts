import Phaser from 'phaser';
import { COOP_CONSTANTS, PHYSICS_CONSTANTS } from '../config/gameConfig';
import type { Player } from '../entities/Player';

export interface CoopCameraResult {
  bothDowned: boolean;
}

/**
 * İki oyuncuyu yumuşak lerp ile ekranda tutan dinamik kamera,
 * geride kalma koruması ve boşluğa düşme baloncuk kurtarma sistemi.
 */
export class CoopCameraSystem {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private targetX = 0;
  private targetY = 0;

  constructor(
    camera: Phaser.Cameras.Scene2D.Camera,
    worldWidth: number,
    worldHeight: number,
    initialX: number,
    initialY: number,
  ) {
    this.camera = camera;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.targetX = initialX;
    this.targetY = initialY;
    this.camera.setBounds(0, 0, worldWidth, worldHeight);
    this.camera.centerOn(initialX, initialY);
  }

  public update(dtMs: number, p1: Player, p2: Player): CoopCameraResult {
    const alive = [p1, p2].filter((p) => !p.isDowned);

    if (alive.length === 0) {
      return { bothDowned: true };
    }

    // Düşmüş oyuncu 3 sn sonra yaşayan partnerinin yanında 2 kalple doğar
    if (p1.isDowned && !p2.isDowned && p1.tickRespawn(dtMs)) {
      p1.respawnInBubbleAt(
        Phaser.Math.Clamp(p2.x - 48, 40, this.worldWidth - 40),
        Math.max(80, p2.y - 42),
        PHYSICS_CONSTANTS.respawnHearts,
      );
    }
    if (p2.isDowned && !p1.isDowned && p2.tickRespawn(dtMs)) {
      p2.respawnInBubbleAt(
        Phaser.Math.Clamp(p1.x + 48, 40, this.worldWidth - 40),
        Math.max(80, p1.y - 42),
        PHYSICS_CONSTANTS.respawnHearts,
      );
    }

    // Boşluğa düşme kurtarma
    for (const player of [p1, p2]) {
      if (player.isDowned) continue;
      if (player.y > this.worldHeight + COOP_CONSTANTS.pitMargin) {
        const partner = player === p1 ? p2 : p1;
        player.takeDamage(0, true);
        if (!player.isDowned) {
          if (!partner.isDowned) {
            player.respawnInBubbleAt(
              Phaser.Math.Clamp(partner.x - 44, 48, this.worldWidth - 48),
              Math.max(80, partner.y - 52),
            );
          } else {
            player.respawnInBubbleAt(player.lastSafeX, player.lastSafeY - 30);
          }
        }
      }
    }

    // İkisi de hayattaysa geride kalma koruması (can cezası olmadan baloncuk ışınlama)
    if (!p1.isDowned && !p2.isDowned) {
      const dx = Math.abs(p1.x - p2.x);
      if (dx > COOP_CONSTANTS.maxLagDistance) {
        const leader = p1.x >= p2.x ? p1 : p2;
        const lagger = leader === p1 ? p2 : p1;
        lagger.respawnInBubbleAt(
          Phaser.Math.Clamp(leader.x - 52, 48, this.worldWidth - 48),
          Math.max(80, leader.y - 44),
        );
      }
    }

    const active = [p1, p2].filter((p) => !p.isDowned);
    if (active.length === 0) {
      return { bothDowned: true };
    }

    // Kamera orta nokta + dinamik zoom
    let sumX = 0;
    let sumY = 0;
    for (const p of active) {
      sumX += p.x;
      sumY += p.y;
    }
    const desiredX = sumX / active.length;
    const desiredY = Phaser.Math.Clamp(sumY / active.length - 40, 220, this.worldHeight - 220);

    this.targetX = Phaser.Math.Linear(this.targetX, desiredX, COOP_CONSTANTS.cameraLerpX);
    this.targetY = Phaser.Math.Linear(this.targetY, desiredY, COOP_CONSTANTS.cameraLerpY);
    this.camera.centerOn(this.targetX, this.targetY);

    let desiredZoom: number = COOP_CONSTANTS.maxZoom;
    if (active.length === 2) {
      const dist = Phaser.Math.Distance.Between(active[0].x, active[0].y, active[1].x, active[1].y);
      if (dist > COOP_CONSTANTS.zoomStartDistance) {
        const t = Phaser.Math.Clamp(
          (dist - COOP_CONSTANTS.zoomStartDistance) /
            (COOP_CONSTANTS.zoomMaxDistance - COOP_CONSTANTS.zoomStartDistance),
          0,
          1,
        );
        desiredZoom = Phaser.Math.Linear(COOP_CONSTANTS.maxZoom, COOP_CONSTANTS.minZoom, t);
      }
    }
    this.camera.setZoom(Phaser.Math.Linear(this.camera.zoom, desiredZoom, 0.05));

    return { bothDowned: false };
  }
}
