import type { AILodLevel } from './types';

export interface SpatialItem {
  id: number;
  x: number;
  z: number;
  radius?: number;
}

/**
 * SpatialGrid: O(1) cell-bucket partitioning for units and static obstacles.
 * Eliminates O(N^2) / O(N^3) all-to-all loops in targeting, separation & collision.
 * Reuses bucket arrays every frame to avoid GC spikes.
 */
export class SpatialGrid<T extends SpatialItem> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly cells = new Map<number, T[]>();
  private readonly activeKeys: number[] = [];
  private readonly bucketPool: T[][] = [];
  private itemCount = 0;

  constructor(cellSize = 7) {
    this.cellSize = Math.max(2, cellSize);
    this.invCellSize = 1 / this.cellSize;
  }

  private packKey(cx: number, cz: number): number {
    // Pack signed integer grid coords into a single collision-free JS safe integer
    return ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
  }

  clear(): void {
    for (let i = 0; i < this.activeKeys.length; i++) {
      const bucket = this.cells.get(this.activeKeys[i]);
      if (bucket) {
        bucket.length = 0;
        this.bucketPool.push(bucket);
      }
    }
    this.cells.clear();
    this.activeKeys.length = 0;
    this.itemCount = 0;
  }

  insert(item: T): void {
    const cx = Math.floor(item.x * this.invCellSize);
    const cz = Math.floor(item.z * this.invCellSize);
    const key = this.packKey(cx, cz);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = this.bucketPool.pop() ?? [];
      this.cells.set(key, bucket);
      this.activeKeys.push(key);
    }
    bucket.push(item);
    this.itemCount++;
  }

  /**
   * Appends all items whose cell overlaps the query circle (x, z, radius) into `out`.
   * Zero allocations when `out` is reused.
   */
  queryRadius(x: number, z: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) * this.invCellSize);
    const maxCx = Math.floor((x + radius) * this.invCellSize);
    const minCz = Math.floor((z - radius) * this.invCellSize);
    const maxCz = Math.floor((z + radius) * this.invCellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(this.packKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  get size(): number {
    return this.itemCount;
  }

  get bucketCount(): number {
    return this.activeKeys.length;
  }
}

/**
 * NearbyUnitQuery: Shared helper tracking brute-force vs spatial neighbor checks
 * so the profiler reports real saved comparisons (never faked).
 */
export class NearbyUnitQuery<T extends SpatialItem> {
  readonly grid: SpatialGrid<T>;
  public lastFrameChecks = 0;
  public lastFrameNaiveChecks = 0;

  constructor(cellSize = 7) {
    this.grid = new SpatialGrid<T>(cellSize);
  }

  rebuild(items: T[]): void {
    this.grid.clear();
    for (let i = 0; i < items.length; i++) {
      this.grid.insert(items[i]);
    }
    this.lastFrameChecks = 0;
    const n = items.length;
    this.lastFrameNaiveChecks = n * Math.max(0, n - 1);
  }

  query(x: number, z: number, radius: number, out: T[]): T[] {
    const res = this.grid.queryRadius(x, z, radius, out);
    this.lastFrameChecks += res.length;
    return res;
  }

  getSavedPercent(): number {
    if (this.lastFrameNaiveChecks <= 0) return 0;
    const ratio = 1 - this.lastFrameChecks / this.lastFrameNaiveChecks;
    return Math.max(0, Math.min(99.9, Math.round(ratio * 1000) / 10));
  }
}

/**
 * CollisionLODManager: Determines collision separation radius & check cadence
 * per AI LOD tier to keep distant crowds cheap without letting visible soldiers overlap.
 */
export class CollisionLODManager {
  static shouldSeparate(lod: AILodLevel, frameIndex: number, unitId: number): boolean {
    if (lod === 0) return true;
    if (lod === 1) return ((unitId + frameIndex) & 1) === 0;
    if (lod === 2) return ((unitId + frameIndex) & 3) === 0;
    return false;
  }

  static getSeparationScale(lod: AILodLevel): number {
    if (lod === 0) return 1.0;
    if (lod === 1) return 1.65;
    if (lod === 2) return 2.6;
    return 0;
  }
}

/**
 * StaticObstacleGrid: Indexes static buildings, rocks, and trees once at map build
 * (or rebuild) so moving soldiers only test nearby obstacles instead of all M obstacles.
 */
export interface StaticObstacleEntry extends SpatialItem {
  r: number;
}

export class SoldierCollisionManager {
  private obstacleGrid = new SpatialGrid<StaticObstacleEntry>(10);
  private totalObstacles = 0;

  rebuildObstacles(obstacles: { x: number; z: number; r: number }[]): void {
    this.obstacleGrid.clear();
    this.totalObstacles = obstacles.length;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      this.obstacleGrid.insert({ id: i, x: o.x, z: o.z, r: o.r, radius: o.r });
    }
  }

  queryNearbyObstacles(x: number, z: number, radius: number, out: StaticObstacleEntry[]): StaticObstacleEntry[] {
    return this.obstacleGrid.queryRadius(x, z, radius, out);
  }

  get obstacleCount(): number {
    return this.totalObstacles;
  }
}

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * SoldierSpatialGrid: Exact TypeScript port of /native/performance/SoldierSpatialGrid.hpp.
 * Performs O(1) cell-bucket indexing followed by an exact circular distance check
 * (dx * dx + dy * dy <= radiusSquared) with safe guards for cellSize and negative radius.
 */
export class SoldierSpatialGrid {
  private readonly cellSize: number;
  private soldierPositions: Vec2[] = [];
  private readonly grid = new Map<string, number[]>();

  constructor(size = 128) {
    this.cellSize = size > 0 ? size : 128;
  }

  rebuild(positions: Vec2[]): void {
    this.grid.clear();
    this.soldierPositions = positions;

    for (let i = 0; i < positions.length; i++) {
      const key = this.getCellKey(positions[i]);
      let bucket = this.grid.get(key);
      if (!bucket) {
        bucket = [];
        this.grid.set(key, bucket);
      }
      bucket.push(i);
    }
  }

  findNearby(position: Vec2, radius: number): number[] {
    const result: number[] = [];
    if (radius < 0) {
      return result;
    }

    const minX = Math.floor((position.x - radius) / this.cellSize);
    const maxX = Math.floor((position.x + radius) / this.cellSize);
    const minY = Math.floor((position.y - radius) / this.cellSize);
    const maxY = Math.floor((position.y + radius) / this.cellSize);
    const radiusSquared = radius * radius;

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const bucket = this.grid.get(`${x},${y}`);
        if (!bucket) continue;

        for (let b = 0; b < bucket.length; b++) {
          const index = bucket[b];
          const other = this.soldierPositions[index];
          const dx = other.x - position.x;
          const dy = other.y - position.y;

          if (dx * dx + dy * dy <= radiusSquared) {
            result.push(index);
          }
        }
      }
    }

    return result;
  }

  private getCellKey(position: Vec2): string {
    const cx = Math.floor(position.x / this.cellSize);
    const cy = Math.floor(position.y / this.cellSize);
    return `${cx},${cy}`;
  }
}

