import * as THREE from 'three';

/**
 * ProjectilePool: Reuses Three.js bullet meshes instead of allocating/destroying
 * geometries or meshes during massive battles.
 */
export class ProjectilePool {
  private readonly pool: THREE.Mesh[] = [];
  private readonly geometry: THREE.BufferGeometry;
  private readonly playerMat: THREE.Material;
  private readonly enemyMat: THREE.Material;
  public activeCount = 0;
  public reuseCount = 0;

  constructor(
    geometry: THREE.BufferGeometry,
    playerMat: THREE.Material,
    enemyMat: THREE.Material,
    prewarm = 40
  ) {
    this.geometry = geometry;
    this.playerMat = playerMat;
    this.enemyMat = enemyMat;
    for (let i = 0; i < prewarm; i++) {
      const m = new THREE.Mesh(this.geometry, this.playerMat);
      m.visible = false;
      this.pool.push(m);
    }
  }

  acquire(team: 'player' | 'enemy', heavy: boolean): THREE.Mesh {
    let mesh: THREE.Mesh;
    if (this.pool.length > 0) {
      mesh = this.pool.pop()!;
      this.reuseCount++;
    } else {
      mesh = new THREE.Mesh(this.geometry, team === 'player' ? this.playerMat : this.enemyMat);
    }
    mesh.material = team === 'player' ? this.playerMat : this.enemyMat;
    mesh.scale.setScalar(heavy ? 1.35 : 1.0);
    mesh.visible = true;
    this.activeCount++;
    return mesh;
  }

  release(mesh: THREE.Mesh): void {
    mesh.visible = false;
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (this.pool.length < 180) {
      this.pool.push(mesh);
    }
  }
}

/**
 * ParticlePool: Reuses Three.js burst particle meshes AND caches shared
 * MeshBasicMaterial instances per hex color (eliminating material leaks & GC).
 */
export class ParticlePool {
  private readonly pool: THREE.Mesh[] = [];
  private readonly matCache = new Map<number, THREE.MeshBasicMaterial>();
  private readonly geometry: THREE.BufferGeometry;
  public activeCount = 0;
  public reuseCount = 0;

  constructor(geometry: THREE.BufferGeometry, prewarm = 96) {
    this.geometry = geometry;
    const baseMat = this.getMaterial(0xfef08a);
    for (let i = 0; i < prewarm; i++) {
      const m = new THREE.Mesh(this.geometry, baseMat);
      m.visible = false;
      this.pool.push(m);
    }
  }

  private getMaterial(color: number): THREE.MeshBasicMaterial {
    let mat = this.matCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.matCache.set(color, mat);
    }
    return mat;
  }

  acquire(color: number): THREE.Mesh {
    const mat = this.getMaterial(color);
    let mesh: THREE.Mesh;
    if (this.pool.length > 0) {
      mesh = this.pool.pop()!;
      this.reuseCount++;
    } else {
      mesh = new THREE.Mesh(this.geometry, mat);
    }
    mesh.material = mat;
    mesh.scale.setScalar(1.0);
    mesh.visible = true;
    this.activeCount++;
    return mesh;
  }

  release(mesh: THREE.Mesh): void {
    mesh.visible = false;
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (this.pool.length < 320) {
      this.pool.push(mesh);
    }
  }

  dispose(): void {
    this.matCache.forEach((m) => m.dispose());
    this.matCache.clear();
    this.pool.length = 0;
  }
}

/**
 * DustSpritePool: Reuses speed-dust Sprites and their SpriteMaterials.
 */
export class DustSpritePool {
  private readonly pool: THREE.Sprite[] = [];
  private readonly map: THREE.Texture;
  public activeCount = 0;

  constructor(map: THREE.Texture, prewarm = 20) {
    this.map = map;
    for (let i = 0; i < prewarm; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.map,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.pool.push(sp);
    }
  }

  acquire(): THREE.Sprite {
    let sp: THREE.Sprite;
    if (this.pool.length > 0) {
      sp = this.pool.pop()!;
    } else {
      const mat = new THREE.SpriteMaterial({
        map: this.map,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      sp = new THREE.Sprite(mat);
    }
    (sp.material as THREE.SpriteMaterial).opacity = 0.85;
    sp.visible = true;
    this.activeCount++;
    return sp;
  }

  release(sp: THREE.Sprite): void {
    sp.visible = false;
    this.activeCount = Math.max(0, this.activeCount - 1);
    if (this.pool.length < 64) {
      this.pool.push(sp);
    } else {
      (sp.material as THREE.Material).dispose();
    }
  }

  dispose(): void {
    for (const sp of this.pool) {
      (sp.material as THREE.Material).dispose();
    }
    this.pool.length = 0;
  }
}
