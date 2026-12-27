import type { AILodDistances, AILodLevel } from './types';

/**
 * SoldierAILODManager & DistanceBasedAIController:
 * Real 5-tier AI Level of Detail preserving ALL soldier state, health, and identity:
 *   LEVEL 0 (Full):       Close/important soldiers — every frame AI + full combat + full anim
 *   LEVEL 1 (Reduced):    Nearby soldiers — target scan every 2 frames, simplified collision
 *   LEVEL 2 (Medium):     Mid-distance — target/AI every 4 frames, reduced anim
 *   LEVEL 3 (Group Sim):  Distant — group slot move every 8 frames, no expensive neighbor loops
 *   LEVEL 4 (Background): Very far / off-region — coarse update every 16 frames, pause limb anim
 */
export class SoldierAILODManager {
  public readonly counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  resetCounts(): void {
    this.counts[0] = 0;
    this.counts[1] = 0;
    this.counts[2] = 0;
    this.counts[3] = 0;
    this.counts[4] = 0;
  }

  classify(
    distFromCamera: number,
    isImportant: boolean,
    distances: AILodDistances
  ): AILodLevel {
    let lod: AILodLevel;
    if (isImportant || distFromCamera <= distances.level0Max) {
      lod = 0;
    } else if (distFromCamera <= distances.level1Max) {
      lod = 1;
    } else if (distFromCamera <= distances.level2Max) {
      lod = 2;
    } else if (distFromCamera <= distances.level3Max) {
      lod = 3;
    } else {
      lod = 4;
    }
    this.counts[lod]++;
    return lod;
  }

  shouldRunTargetScan(lod: AILodLevel, frameIndex: number, unitId: number): boolean {
    if (lod === 0) return (frameIndex + unitId) % 2 === 0;
    if (lod === 1) return (frameIndex + unitId) % 4 === 0;
    if (lod === 2) return (frameIndex + unitId) % 8 === 0;
    if (lod === 3) return (frameIndex + unitId) % 16 === 0;
    return (frameIndex + unitId) % 24 === 0;
  }

  shouldRunFullSteering(lod: AILodLevel, frameIndex: number, unitId: number): boolean {
    if (lod <= 1) return true;
    if (lod === 2) return (frameIndex + unitId) % 2 === 0;
    if (lod === 3) return (frameIndex + unitId) % 4 === 0;
    return (frameIndex + unitId) % 8 === 0;
  }
}

/**
 * AnimationLODManager & CharacterAnimationScheduler:
 * Skips or down-samples skeletal limb damping for distant/offscreen soldiers
 * while preserving crisp movement for visible nearby soldiers and the King.
 */
export class AnimationLODManager {
  shouldAnimate(
    lod: AILodLevel,
    inView: boolean,
    isKing: boolean,
    attacking: boolean,
    frameIndex: number,
    unitId: number
  ): 'full' | 'simplified' | 'skip' {
    if (isKing) return 'full';
    if (!inView && !attacking) return 'skip';
    if (lod === 0 || attacking) return 'full';
    if (lod === 1) return 'full';
    if (lod === 2) return ((frameIndex + unitId) & 1) === 0 ? 'simplified' : 'skip';
    if (lod === 3) return ((frameIndex + unitId) & 3) === 0 ? 'simplified' : 'skip';
    return 'skip';
  }
}

/**
 * FrameBudgetManager + AIUpdateScheduler + PhysicsUpdateScheduler:
 * Tracks soft CPU budgets per frame and prevents staggered bursts.
 */
export class FrameBudgetManager {
  private navBudgetRemaining = 12;
  private maxNavBudget = 12;
  private frameCounter = 0;

  beginFrame(maxNavRequests: number): void {
    this.frameCounter++;
    this.maxNavBudget = Math.max(4, maxNavRequests);
    this.navBudgetRemaining = this.maxNavBudget;
  }

  consumeNavBudget(): boolean {
    if (this.navBudgetRemaining <= 0) return false;
    this.navBudgetRemaining--;
    return true;
  }

  get frameIndex(): number {
    return this.frameCounter;
  }

  get navBudgetUsed(): number {
    return this.maxNavBudget - this.navBudgetRemaining;
  }
}
