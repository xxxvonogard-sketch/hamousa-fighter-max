/**
 * ArmyNavigationManager + PathRequestScheduler + NavigationCache + NavigationRecoveryManager:
 * Reuses coarse cell-to-cell waypoints (river bridges, castle gates, perimeter gates)
 * so hundreds of soldiers heading to the same area share path queries instead of
 * recalculating waypoints every single frame.
 */
interface CachedWaypoint {
  x: number;
  z: number;
  frame: number;
  goalX: number;
  goalZ: number;
}

export class NavigationCache {
  private readonly cache = new Map<string, CachedWaypoint>();
  private readonly ttlFrames: number;
  private readonly maxEntries: number;
  public hits = 0;
  public misses = 0;
  private requestsThisWindow = 0;
  private lastWindowTime = 0;
  public requestsPerSec = 0;

  constructor(ttlFrames = 18, maxEntries = 1024) {
    this.ttlFrames = ttlFrames;
    this.maxEntries = maxEntries;
  }

  private keyFor(px: number, pz: number, gx: number, gz: number): string {
    // 4m coarse buckets allow whole squads to share the same bridge/gate waypoint
    const pbx = Math.floor(px * 0.25);
    const pbz = Math.floor(pz * 0.25);
    const gbx = Math.floor(gx * 0.25);
    const gbz = Math.floor(gz * 0.25);
    return `${pbx},${pbz}>${gbx},${gbz}`;
  }

  lookup(
    frameIndex: number,
    px: number,
    pz: number,
    gx: number,
    gz: number,
    out: { x: number; z: number }
  ): boolean {
    const key = this.keyFor(px, pz, gx, gz);
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (frameIndex - entry.frame > this.ttlFrames) {
      this.cache.delete(key);
      return false;
    }
    const dg = (entry.goalX - gx) * (entry.goalX - gx) + (entry.goalZ - gz) * (entry.goalZ - gz);
    if (dg > 16) return false; // goal moved > 4m
    out.x = entry.x;
    out.z = entry.z;
    this.hits++;
    return true;
  }

  store(
    frameIndex: number,
    px: number,
    pz: number,
    gx: number,
    gz: number,
    wx: number,
    wz: number
  ): void {
    if (this.cache.size >= this.maxEntries) {
      this.cache.clear();
    }
    const key = this.keyFor(px, pz, gx, gz);
    this.cache.set(key, { x: wx, z: wz, frame: frameIndex, goalX: gx, goalZ: gz });
    this.misses++;
    this.requestsThisWindow++;
  }

  sampleWindow(nowMs: number): void {
    if (this.lastWindowTime === 0) {
      this.lastWindowTime = nowMs;
      return;
    }
    const dtSec = (nowMs - this.lastWindowTime) / 1000;
    if (dtSec >= 1.0) {
      this.requestsPerSec = Math.round(this.requestsThisWindow / dtSec);
      this.requestsThisWindow = 0;
      this.lastWindowTime = nowMs;
    }
  }

  getHitRatePct(): number {
    const total = this.hits + this.misses;
    if (total === 0) return 100;
    return Math.round((this.hits / total) * 1000) / 10;
  }

  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
  }

  invalidate(): void {
    this.cache.clear();
  }
}
