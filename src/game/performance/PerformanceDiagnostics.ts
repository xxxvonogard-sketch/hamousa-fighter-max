import {
  DEFAULT_LOD_DISTANCES,
  type AILodDistances,
  type BenchmarkResult,
  type BenchmarkScenarioId,
  type PerformanceMetrics,
  type PerformanceProfileId,
  type ResolvedQualityProfile,
} from './types';

interface PerfMemory {
  usedJSHeapSize: number;
}

/**
 * DeviceCapabilityDetector:
 * Detects CPU cores, RAM, and WebGL renderer type without assuming GPU strength
 * from screen resolution alone.
 */
export class DeviceCapabilityDetector {
  static detect(isSoftwareGl: boolean): {
    recommended: ResolvedQualityProfile;
    summary: string;
  } {
    const cores = navigator.hardwareConcurrency || 4;
    const navAny = navigator as Navigator & { deviceMemory?: number };
    const ramGb = typeof navAny.deviceMemory === 'number' ? navAny.deviceMemory : 4;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    let recommended: ResolvedQualityProfile = 'medium';
    if (isSoftwareGl || cores <= 2 || ramGb <= 2) {
      recommended = 'low';
    } else if (!isMobile && cores >= 8 && ramGb >= 8) {
      recommended = 'high';
    } else if (isMobile && cores <= 4) {
      recommended = 'low';
    }

    const label = isSoftwareGl ? 'Software WebGL' : isMobile ? 'Mobile GPU' : 'Desktop WebGL';
    return {
      recommended,
      summary: `${label} · ${cores} CPU · ~${ramGb}GB RAM`,
    };
  }
}

/**
 * DynamicQualityController:
 * Monitors sustained frame-time pressure with hysteresis so a single random spike
 * NEVER drops visual quality abruptly.
 */
export class DynamicQualityController {
  private resolved: ResolvedQualityProfile;
  private pressureHighFrames = 0;
  private pressureLowFrames = 0;
  private lastSwitchMs = 0;

  constructor(initial: ResolvedQualityProfile) {
    this.resolved = initial;
  }

  getResolved(profile: PerformanceProfileId, recommended: ResolvedQualityProfile): ResolvedQualityProfile {
    if (profile !== 'auto') {
      this.resolved = profile;
      return profile;
    }
    return this.resolved ?? recommended;
  }

  getLodDistances(profile: PerformanceProfileId, recommended: ResolvedQualityProfile): AILodDistances {
    return DEFAULT_LOD_DISTANCES[this.getResolved(profile, recommended)];
  }

  sample(
    profile: PerformanceProfileId,
    avgFrameMs: number,
    nowMs: number
  ): ResolvedQualityProfile | null {
    if (profile !== 'auto') return null;
    // Cooldown of 6s prevents oscillating profiles
    if (nowMs - this.lastSwitchMs < 6000) return null;

    if (avgFrameMs > 30) {
      this.pressureHighFrames++;
      this.pressureLowFrames = 0;
      if (this.pressureHighFrames >= 90) {
        this.pressureHighFrames = 0;
        if (this.resolved === 'high') {
          this.resolved = 'medium';
          this.lastSwitchMs = nowMs;
          return 'medium';
        }
        if (this.resolved === 'medium') {
          this.resolved = 'low';
          this.lastSwitchMs = nowMs;
          return 'low';
        }
      }
    } else if (avgFrameMs < 13.5) {
      this.pressureLowFrames++;
      this.pressureHighFrames = 0;
      if (this.pressureLowFrames >= 180) {
        this.pressureLowFrames = 0;
        if (this.resolved === 'low') {
          this.resolved = 'medium';
          this.lastSwitchMs = nowMs;
          return 'medium';
        }
        if (this.resolved === 'medium') {
          this.resolved = 'high';
          this.lastSwitchMs = nowMs;
          return 'high';
        }
      }
    } else {
      this.pressureHighFrames = Math.max(0, this.pressureHighFrames - 1);
      this.pressureLowFrames = Math.max(0, this.pressureLowFrames - 1);
    }
    return null;
  }
}

/**
 * PerformanceMonitor & PerformanceProfiler:
 * Real rolling frame-time ring buffer computing genuine FPS, avg, min, P50/P95/P99,
 * CPU step costs, JS heap memory, and Three.js renderer stats.
 */
export class PerformanceMonitor {
  private readonly frameSamples = new Float32Array(120);
  private sampleIdx = 0;
  private sampleCount = 0;
  private sortedScratch: number[] = [];

  public lastCpuStepMs = 0;
  public lastAiStepMs = 0;
  public lastPhysicsStepMs = 0;
  public lastRenderStepMs = 0;

  private lastFrameTs = 0;
  private minFpsWindow = 999;
  private lastMinResetMs = 0;

  recordFrame(nowMs: number): number {
    if (this.lastFrameTs === 0) {
      this.lastFrameTs = nowMs;
      return 16.67;
    }
    const frameMs = Math.max(1, Math.min(250, nowMs - this.lastFrameTs));
    this.lastFrameTs = nowMs;
    this.frameSamples[this.sampleIdx] = frameMs;
    this.sampleIdx = (this.sampleIdx + 1) % this.frameSamples.length;
    if (this.sampleCount < this.frameSamples.length) this.sampleCount++;

    const fpsNow = 1000 / frameMs;
    if (nowMs - this.lastMinResetMs > 4000) {
      this.minFpsWindow = fpsNow;
      this.lastMinResetMs = nowMs;
    } else if (fpsNow < this.minFpsWindow) {
      this.minFpsWindow = fpsNow;
    }
    return frameMs;
  }

  getFrameStats(): {
    fps: number;
    avgFps: number;
    minFps: number;
    frameTimeMs: number;
    p50: number;
    p95: number;
    p99: number;
  } {
    if (this.sampleCount === 0) {
      return { fps: 60, avgFps: 60, minFps: 60, frameTimeMs: 16.67, p50: 16.67, p95: 16.67, p99: 16.67 };
    }
    let sum = 0;
    this.sortedScratch.length = this.sampleCount;
    for (let i = 0; i < this.sampleCount; i++) {
      const v = this.frameSamples[i];
      sum += v;
      this.sortedScratch[i] = v;
    }
    this.sortedScratch.sort((a, b) => a - b);
    const avgMs = sum / this.sampleCount;
    const latestIdx = (this.sampleIdx - 1 + this.frameSamples.length) % this.frameSamples.length;
    const latestMs = this.frameSamples[latestIdx] || avgMs;
    const p50 = this.sortedScratch[Math.floor(this.sampleCount * 0.5)] || avgMs;
    const p95 = this.sortedScratch[Math.min(this.sampleCount - 1, Math.floor(this.sampleCount * 0.95))] || avgMs;
    const p99 = this.sortedScratch[Math.min(this.sampleCount - 1, Math.floor(this.sampleCount * 0.99))] || avgMs;

    return {
      fps: Math.round(1000 / Math.max(1, latestMs)),
      avgFps: Math.round(1000 / Math.max(1, avgMs)),
      minFps: Math.round(this.minFpsWindow === 999 ? 1000 / Math.max(1, p95) : this.minFpsWindow),
      frameTimeMs: Math.round(avgMs * 100) / 100,
      p50: Math.round(p50 * 100) / 100,
      p95: Math.round(p95 * 100) / 100,
      p99: Math.round(p99 * 100) / 100,
    };
  }

  getMemoryMb(): number | null {
    const perfAny = performance as Performance & { memory?: PerfMemory };
    if (perfAny.memory && typeof perfAny.memory.usedJSHeapSize === 'number') {
      return Math.round((perfAny.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
    }
    return null;
  }

  buildBenchmarkResult(
    id: BenchmarkScenarioId,
    labelAr: string,
    labelEn: string,
    soldierCount: number,
    metrics: PerformanceMetrics
  ): BenchmarkResult {
    return {
      id,
      labelAr,
      labelEn,
      soldierCount,
      avgFps: metrics.avgFps,
      minFps: metrics.minFps,
      p95FrameMs: metrics.p95FrameMs,
      cpuStepMs: metrics.cpuStepMs,
      aiStepMs: metrics.aiStepMs,
      navRequestsPerSec: metrics.navRequestsPerSec,
      spatialChecksSavedPct: metrics.spatialChecksSavedPct,
      memoryUsedMb: metrics.memoryUsedMb,
      drawCalls: metrics.drawCalls,
      timestamp: Date.now(),
    };
  }
}
