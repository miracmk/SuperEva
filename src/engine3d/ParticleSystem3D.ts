import * as THREE from 'three';

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export class ParticleSystem3D {
  private readonly scene: THREE.Scene;
  private readonly particles: Particle3D[] = [];
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
  private readonly confettiGeo = new THREE.PlaneGeometry(0.24, 0.14);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public burst(
    pos: THREE.Vector3,
    colorHex: number | string,
    count = 14,
    speed = 6.5,
    gravity = -14,
    sizeScale = 1,
  ): void {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(sizeScale * (0.65 + Math.random() * 0.7));
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * Math.cos(elev) * spd,
        vy: Math.abs(Math.sin(elev)) * spd + 1.8,
        vz: Math.sin(angle) * Math.cos(elev) * spd * 0.65,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.85,
        gravity,
      });
    }
  }

  public spawnConfettiBurst(center: THREE.Vector3, count = 6): void {
    const palette = ['#facc15', '#ec4899', '#38bdf8', '#4ade80', '#f97316', '#c084fc'];
    for (let i = 0; i < count; i += 1) {
      const col = palette[Math.floor(Math.random() * palette.length)];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.set(
        center.x + (Math.random() - 0.5) * 11,
        center.y + 5 + Math.random() * 2,
        center.z + (Math.random() - 0.5) * 4,
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.8,
        vy: -1.8 - Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 1.6,
        rx: (Math.random() - 0.5) * 6,
        ry: (Math.random() - 0.5) * 6,
        rz: (Math.random() - 0.5) * 6,
        life: 3.4 + Math.random() * 1.2,
        maxLife: 4.4,
        gravity: -0.45,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      const ratio = Math.max(0.05, p.life / p.maxLife);
      if (p.mesh.geometry === this.sparkGeo) {
        p.mesh.scale.setScalar(ratio * 1.1);
      }
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles.length = 0;
  }
}
