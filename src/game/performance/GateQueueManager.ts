export interface GateChannelState {
  id: string;
  x: number;
  z: number;
  axis: 'z' | 'x'; // 'z' for N/S gate or bridge, 'x' for E/W gate
  activeUnitId: number | null;
  lastReleaseAt: number;
  queue: number[];
}

/**
 * GateQueueManager:
 * Coordinates sequential passage through narrow castle gates & river bridges
 * so large squads (20-100+ soldiers) line up cleanly without permanent congestion.
 */
export class GateQueueManager {
  private readonly channels = new Map<string, GateChannelState>();
  private readonly passageIntervalSec = 0.32;
  private readonly releaseTimeoutSec = 1.65;

  private getOrCreate(id: string, x: number, z: number, axis: 'z' | 'x'): GateChannelState {
    let ch = this.channels.get(id);
    if (!ch) {
      ch = {
        id,
        x,
        z,
        axis,
        activeUnitId: null,
        lastReleaseAt: 0,
        queue: [],
      };
      this.channels.set(id, ch);
    } else {
      ch.x = x;
      ch.z = z;
      ch.axis = axis;
    }
    return ch;
  }

  /**
   * Requests passage through a gate/bridge channel.
   * Returns a staging point: the gate center if it's the unit's turn, or a clean
   * staggered queue offset behind the gate if others are passing first.
   */
  requestPassage(
    channelId: string,
    gateX: number,
    gateZ: number,
    axis: 'z' | 'x',
    unitId: number,
    unitX: number,
    unitZ: number,
    nowSec: number,
    out: { x: number; z: number }
  ): boolean {
    const ch = this.getOrCreate(channelId, gateX, gateZ, axis);

    // Clear stale active unit if timed out
    if (ch.activeUnitId !== null && nowSec - ch.lastReleaseAt > this.releaseTimeoutSec) {
      ch.activeUnitId = null;
    }

    // Immediate grant if already active or gate is open
    if (ch.activeUnitId === unitId) {
      out.x = gateX;
      out.z = gateZ;
      return true;
    }

    if (ch.activeUnitId === null && nowSec - ch.lastReleaseAt >= this.passageIntervalSec) {
      if (ch.queue.length === 0 || ch.queue[0] === unitId) {
        if (ch.queue[0] === unitId) ch.queue.shift();
        ch.activeUnitId = unitId;
        ch.lastReleaseAt = nowSec;
        out.x = gateX;
        out.z = gateZ;
        return true;
      }
    }

    // Enqueue unit cleanly with deduplication and cap to prevent unbounded arrays
    let qIdx = ch.queue.indexOf(unitId);
    if (qIdx === -1) {
      if (ch.queue.length >= 48) {
        out.x = gateX;
        out.z = gateZ;
        return false;
      }
      ch.queue.push(unitId);
      qIdx = ch.queue.length - 1;
    }

    // Compute orderly staggered waiting slot outside the narrow opening
    const row = Math.floor(qIdx / 2);
    const lane = (qIdx % 2 === 0 ? -1 : 1) * 1.15;
    const distBack = 2.1 + Math.min(row, 8) * 1.25;

    if (axis === 'z') {
      const sign = unitZ >= gateZ ? 1 : -1;
      out.x = gateX + lane;
      out.z = gateZ + sign * distBack;
    } else {
      const sign = unitX >= gateX ? 1 : -1;
      out.x = gateX + sign * distBack;
      out.z = gateZ + lane;
    }
    return false;
  }

  releaseIfPassed(channelId: string, unitId: number): void {
    const ch = this.channels.get(channelId);
    if (!ch) return;
    if (ch.activeUnitId === unitId) {
      ch.activeUnitId = null;
    }
    const idx = ch.queue.indexOf(unitId);
    if (idx !== -1) ch.queue.splice(idx, 1);
  }

  pruneUnit(unitId: number): void {
    for (const ch of this.channels.values()) {
      if (ch.activeUnitId === unitId) ch.activeUnitId = null;
      const idx = ch.queue.indexOf(unitId);
      if (idx !== -1) ch.queue.splice(idx, 1);
    }
  }

  clear(): void {
    this.channels.clear();
  }
}
