/**
 * DynamicResolutionController:
 * Measures real FPS over a 2-second sampling window and smoothly adjusts the active
 * WebGL rendering resolution scale between 0.65 and the user's cap to prevent lag
 * and browser frame drops without sudden jarring jumps.
 */
export class DynamicResolutionController {
  private currentScale = 1.0;
  private sampleTimer = 0;
  private readonly sampleIntervalSec = 2.0;
  private readonly minScale = 0.65;

  getScale(): number {
    return this.currentScale;
  }

  reset(scale: number): void {
    this.currentScale = Math.max(this.minScale, Math.min(1.5, scale));
    this.sampleTimer = 0;
  }

  /**
   * Returns a new scale when adjusted, or null if unchanged.
   */
  sample(
    dt: number,
    enabled: boolean,
    measuredFps: number,
    targetFps: number,
    maxScale: number
  ): number | null {
    if (!enabled) return null;
    this.sampleTimer += dt;
    if (this.sampleTimer < this.sampleIntervalSec) return null;
    this.sampleTimer = 0;

    const clampedMax = Math.max(this.minScale, Math.min(1.5, maxScale));
    let next = this.currentScale;

    if (measuredFps < targetFps - 8) {
      next = Math.max(this.minScale, this.currentScale - 0.05);
    } else if (measuredFps > targetFps + 8) {
      next = Math.min(clampedMax, this.currentScale + 0.03);
    }

    if (Math.abs(next - this.currentScale) < 0.005) return null;
    this.currentScale = Math.round(next * 100) / 100;
    return this.currentScale;
  }
}
