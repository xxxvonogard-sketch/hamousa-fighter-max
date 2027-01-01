import type { FormationSlot, FormationType, SquadState } from './types';

export interface MinimalSoldierInfo {
  id: number;
  x: number;
  z: number;
  kind: string;
  role: 'base' | 'assist' | 'protect';
}

const SQUAD_SIZE = 10;

/**
 * SquadManager & SquadLeaderController:
 * Partitions following soldiers into structured squads (8-12 soldiers each)
 * with assigned squad leaders and tactical roles.
 */
export class SquadManager {
  readonly squads: SquadState[] = [];
  private lastMemberSignature = '';

  rebuildIfNeeded(soldiers: MinimalSoldierInfo[]): boolean {
    let sig = `${soldiers.length}:`;
    // Fast structural hash so we only rebuild when army composition actually changes
    let sum = 0;
    for (let i = 0; i < soldiers.length; i++) {
      sum = (sum * 31 + soldiers[i].id) | 0;
    }
    sig += sum;
    if (sig === this.lastMemberSignature) return false;
    this.lastMemberSignature = sig;

    this.squads.length = 0;
    const roles: SquadState['role'][] = ['front', 'flank_left', 'flank_right', 'rear', 'reserve'];

    for (let i = 0; i < soldiers.length; i += SQUAD_SIZE) {
      const idx = this.squads.length;
      const chunk = soldiers.slice(i, i + SQUAD_SIZE);
      const leader =
        chunk.find((s) => s.kind === 'blue_captain') ??
        chunk.find((s) => s.kind === 'blue_strong') ??
        chunk[0];

      let cx = 0;
      let cz = 0;
      for (const m of chunk) {
        cx += m.x;
        cz += m.z;
      }
      const inv = 1 / Math.max(1, chunk.length);
      this.squads.push({
        id: idx,
        leaderId: leader?.id ?? null,
        memberIds: chunk.map((m) => m.id),
        anchorX: leader?.x ?? cx * inv,
        anchorZ: leader?.z ?? cz * inv,
        centerX: cx * inv,
        centerZ: cz * inv,
        role: roles[idx % roles.length],
      });
    }
    return true;
  }

  get squadCount(): number {
    return this.squads.length;
  }
}

/**
 * FormationSlotManager: Generates clean non-overlapping local formation slots
 * for all 6 supported formations (plus optional custom drawn formation).
 */
export class FormationSlotManager {
  computeLocalSlot(
    formation: FormationType,
    index: number,
    total: number,
    customPoints: { x: number; z: number }[] | null,
    isProtectRole: boolean,
    out: { x: number; z: number }
  ): void {
    // Respect custom drawn formation when active in default follow mode
    if (formation === 'follow' && customPoints && customPoints.length > 0) {
      const pt = customPoints[index % customPoints.length];
      const layer = Math.floor(index / customPoints.length);
      const scale = 4.6 + layer * 1.15;
      out.x = pt.x * scale;
      out.z = pt.z * scale;
      return;
    }

    const spacing = 1.65;

    switch (formation) {
      case 'line': {
        const cols = Math.max(4, Math.min(20, Math.ceil(Math.sqrt(total * 3.2))));
        const row = Math.floor(index / cols);
        const col = index % cols;
        const rowWidth = Math.min(cols, total - row * cols);
        out.x = (col - (rowWidth - 1) * 0.5) * spacing;
        out.z = -(2.8 + row * spacing);
        return;
      }
      case 'column': {
        const cols = 4;
        const row = Math.floor(index / cols);
        const col = index % cols;
        out.x = (col - (cols - 1) * 0.5) * spacing;
        out.z = -(2.6 + row * spacing);
        return;
      }
      case 'wedge': {
        // V-shaped assault spearhead formation leading behind/beside the King
        const rank = Math.floor((Math.sqrt(8 * index + 1) - 1) / 2);
        const firstInRank = (rank * (rank + 1)) / 2;
        const posInRank = index - firstInRank;
        const centerOffset = posInRank - rank * 0.5;
        out.x = centerOffset * spacing * 1.15;
        out.z = -(2.4 + rank * spacing * 0.95);
        return;
      }
      case 'circle': {
        // Evenly spaced circular shield ring expanding gracefully with army size
        const ringCap = Math.max(10, Math.min(total, 18));
        const ring = Math.floor(index / ringCap);
        const localIdx = index % ringCap;
        const countInRing = Math.min(ringCap, total - ring * ringCap);
        const angle = (localIdx / Math.max(1, countInRing)) * Math.PI * 2;
        const minR = (countInRing * spacing) / (Math.PI * 2);
        const r = Math.max(isProtectRole ? 2.4 : 3.2, minR) + ring * 1.7;
        out.x = Math.cos(angle) * r;
        out.z = Math.sin(angle) * r;
        return;
      }
      case 'defensive': {
        // Tight multi-ring shield circle around the King
        const ring = Math.floor(Math.sqrt(index / 3.2));
        const ringCap = Math.max(6, (ring + 1) * 8);
        const localIdx = index % ringCap;
        const angle = (localIdx / ringCap) * Math.PI * 2 + ring * 0.35;
        const r = (isProtectRole ? 2.15 : 3.0) + ring * 1.55;
        out.x = Math.cos(angle) * r;
        out.z = Math.sin(angle) * r;
        return;
      }
      case 'surround': {
        // Wide outer perimeter ring for ambush defense & encirclement
        const ring = index < 14 ? 0 : index < 36 ? 1 : 2 + Math.floor((index - 36) / 28);
        const ringCap = ring === 0 ? Math.min(14, total) : ring === 1 ? 22 : 28;
        const localIdx = ring === 0 ? index : ring === 1 ? index - 14 : (index - 36) % 28;
        const angle = (localIdx / Math.max(1, ringCap)) * Math.PI * 2;
        const r = 4.2 + ring * 1.85;
        out.x = Math.cos(angle) * r;
        out.z = Math.sin(angle) * r;
        return;
      }
      case 'rear_guard': {
        // Protect King's rear & flanks in a crescent arc behind heading
        const perRow = Math.max(4, Math.min(14, Math.ceil(Math.sqrt(total * 2.2))));
        const row = Math.floor(index / perRow);
        const col = index % perRow;
        const t = perRow > 1 ? col / (perRow - 1) - 0.5 : 0;
        const arcAngle = Math.PI + t * 2.15;
        const r = 2.8 + row * 1.6;
        out.x = Math.sin(arcAngle) * r;
        out.z = Math.cos(arcAngle) * r;
        return;
      }
      case 'follow':
      default: {
        // Golden-angle Vogel spiral around the King: zero overlapping, smooth growth to 500+!
        const goldenAngle = 2.399963229728653;
        const baseR = isProtectRole ? 2.15 : 2.95;
        const r = baseR + Math.sqrt(index + 1) * 1.18;
        const theta = index * goldenAngle;
        out.x = Math.cos(theta) * r;
        out.z = Math.sin(theta) * r;
        return;
      }
    }
  }
}

/**
 * ArmyFollowManager + FormationController + FormationTransitionManager:
 * Centralizes King position, heading, velocity, squad tracking, and smooth
 * rotated slot updates ONLY when King meaningfully moves, rotates, or formation changes.
 */
export class ArmyFollowManager {
  readonly squadManager = new SquadManager();
  private readonly slotManager = new FormationSlotManager();
  private readonly slots = new Map<number, FormationSlot>();
  private readonly tmpLocal = { x: 0, z: 0 };

  private activeFormation: FormationType = 'follow';
  private kingX = 0;
  private kingZ = 0;
  private kingYaw = 0;
  private smoothedYaw = 0;
  private lastBuildKingX = -9999;
  private lastBuildKingZ = -9999;
  private lastBuildYaw = -9999;
  private lastBuildFormation: FormationType = 'follow';
  private lastCustomSig = '';
  private kingMoving = false;
  private lastRecalcFrame = -1;
  private totalRecalcs = 0;

  setFormation(formation: FormationType): void {
    if (this.activeFormation === formation) return;
    this.activeFormation = formation;
    // Trigger immediate slot refresh on next update
    this.lastBuildFormation = '' as FormationType;
  }

  getFormation(): FormationType {
    return this.activeFormation;
  }

  /**
   * Central single update called ONCE per frame before stepping soldiers.
   */
  update(
    frameIndex: number,
    dt: number,
    kingX: number,
    kingZ: number,
    kingYaw: number,
    kingMoving: boolean,
    followers: MinimalSoldierInfo[],
    customPoints: { x: number; z: number }[] | null
  ): void {
    this.kingX = kingX;
    this.kingZ = kingZ;
    this.kingYaw = kingYaw;
    this.kingMoving = kingMoving;

    // Smooth yaw interpolation to prevent jittery formation snapping on quick turns
    let dyaw = kingYaw - this.smoothedYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.smoothedYaw += dyaw * Math.min(1, dt * (kingMoving ? 5.5 : 3.2));

    const squadRebuilt = this.squadManager.rebuildIfNeeded(followers);
    const customSig = customPoints ? `${customPoints.length}:${customPoints[0]?.x.toFixed(2) ?? 0}` : '0';

    const movedDistSq =
      (kingX - this.lastBuildKingX) * (kingX - this.lastBuildKingX) +
      (kingZ - this.lastBuildKingZ) * (kingZ - this.lastBuildKingZ);
    const yawDiff = Math.abs(this.smoothedYaw - this.lastBuildYaw);

    const needsSlotRefresh =
      squadRebuilt ||
      this.lastBuildFormation !== this.activeFormation ||
      this.lastCustomSig !== customSig ||
      movedDistSq > 0.16 || // > 0.4m movement
      yawDiff > 0.08 || // > ~4.5 deg turn
      (!kingMoving && frameIndex - this.lastRecalcFrame >= 12);

    if (!needsSlotRefresh) return;

    this.lastBuildKingX = kingX;
    this.lastBuildKingZ = kingZ;
    this.lastBuildYaw = this.smoothedYaw;
    this.lastBuildFormation = this.activeFormation;
    this.lastCustomSig = customSig;
    this.lastRecalcFrame = frameIndex;
    this.totalRecalcs++;

    const cosY = Math.cos(this.smoothedYaw);
    const sinY = Math.sin(this.smoothedYaw);
    const total = followers.length;

    // Map soldier -> squad quickly
    const soldierSquadMap = new Map<number, { squadId: number; isLeader: boolean }>();
    for (const sq of this.squadManager.squads) {
      for (const mId of sq.memberIds) {
        soldierSquadMap.set(mId, { squadId: sq.id, isLeader: sq.leaderId === mId });
      }
    }

    for (let i = 0; i < total; i++) {
      const f = followers[i];
      this.slotManager.computeLocalSlot(
        this.activeFormation,
        i,
        total,
        customPoints,
        f.role === 'protect',
        this.tmpLocal
      );

      // Rotate local slot smoothly by King heading
      const rotX = this.tmpLocal.x * cosY + this.tmpLocal.z * sinY;
      const rotZ = -this.tmpLocal.x * sinY + this.tmpLocal.z * cosY;
      const wx = kingX + rotX;
      const wz = kingZ + rotZ;

      const meta = soldierSquadMap.get(f.id);
      const existing = this.slots.get(f.id);
      if (existing) {
        // Smooth transition toward new slot
        const blend = kingMoving ? 0.55 : 0.35;
        existing.localX = this.tmpLocal.x;
        existing.localZ = this.tmpLocal.z;
        existing.worldX += (wx - existing.worldX) * blend;
        existing.worldZ += (wz - existing.worldZ) * blend;
        existing.squadId = meta?.squadId ?? 0;
        existing.isLeader = meta?.isLeader ?? false;
      } else {
        this.slots.set(f.id, {
          soldierId: f.id,
          squadId: meta?.squadId ?? 0,
          isLeader: meta?.isLeader ?? false,
          localX: this.tmpLocal.x,
          localZ: this.tmpLocal.z,
          worldX: wx,
          worldZ: wz,
        });
      }
    }

    // Prune stale soldier IDs periodically
    if (this.slots.size > total + 32) {
      const activeIds = new Set(followers.map((s) => s.id));
      for (const id of this.slots.keys()) {
        if (!activeIds.has(id)) this.slots.delete(id);
      }
    }
  }

  getSlot(soldierId: number): FormationSlot | undefined {
    return this.slots.get(soldierId);
  }

  getKingState() {
    return {
      x: this.kingX,
      z: this.kingZ,
      yaw: this.kingYaw,
      moving: this.kingMoving,
    };
  }

  get stats() {
    return {
      squadCount: this.squadManager.squadCount,
      slotCount: this.slots.size,
      totalRecalcs: this.totalRecalcs,
    };
  }
}
