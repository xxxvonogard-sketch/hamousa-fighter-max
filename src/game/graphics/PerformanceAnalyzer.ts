// ============================================================
// 9 & 10. WEB PERFORMANCE ANALYZER & GRAPHICS CONFIG STORAGE
// Active TypeScript Runtime Port of /native/graphics/performance_analyzer.py
// ============================================================

export interface PerformanceReport {
  status?: string;
  average_fps?: number;
  average_frame_time_ms?: number;
  minimum_fps?: number;
  maximum_memory_mb?: number;
  sample_count?: number;
}

export interface FullPerformanceExport {
  performance: PerformanceReport;
  issues: string[];
}

export class GamePerformanceAnalyzer {
  private readonly sampleSize: number;
  private readonly frameTimes: number[] = [];
  private readonly memorySamples: number[] = [];

  constructor(sampleSize = 120) {
    this.sampleSize = Math.max(10, sampleSize);
  }

  recordFrame(frameTimeMs: number, memoryMb = 0): void {
    if (!Number.isFinite(frameTimeMs) || frameTimeMs <= 0) return;
    if (this.frameTimes.length >= this.sampleSize) this.frameTimes.shift();
    if (this.memorySamples.length >= this.sampleSize) this.memorySamples.shift();
    this.frameTimes.push(frameTimeMs);
    this.memorySamples.push(Number.isFinite(memoryMb) ? Math.max(0, memoryMb) : 0);
  }

  getReport(): PerformanceReport {
    if (this.frameTimes.length === 0) {
      return { status: 'No samples' };
    }
    const avg = this.mean(this.frameTimes);
    const maxFrame = Math.max(...this.frameTimes);
    const maxMem = this.memorySamples.length > 0 ? Math.max(...this.memorySamples) : 0;
    return {
      average_fps: Math.round((1000 / Math.max(0.1, avg)) * 100) / 100,
      average_frame_time_ms: Math.round(avg * 100) / 100,
      minimum_fps: Math.round((1000 / Math.max(0.1, maxFrame)) * 100) / 100,
      maximum_memory_mb: Math.round(maxMem * 100) / 100,
      sample_count: this.frameTimes.length,
    };
  }

  detectPerformanceIssues(): string[] {
    if (this.frameTimes.length === 0) return [];
    const issues: string[] = [];
    const average = this.mean(this.frameTimes);
    if (average > 25) {
      issues.push('High average frame time');
    }
    if (Math.max(...this.frameTimes) > 50) {
      issues.push('Severe frame spikes detected');
    }
    if (this.memorySamples.length >= 10) {
      const first = this.mean(this.memorySamples.slice(0, 5));
      const last = this.mean(this.memorySamples.slice(-5));
      if (last > first * 1.5 && last - first > 100) {
        issues.push('Possible memory growth');
      }
    }
    return issues;
  }

  buildExport(): FullPerformanceExport {
    return {
      performance: this.getReport(),
      issues: this.detectPerformanceIssues(),
    };
  }

  private mean(arr: number[]): number {
    if (arr.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < arr.length; i++) sum += arr[i];
    return sum / arr.length;
  }
}

export function downloadPerformanceReport(
  analyzer: GamePerformanceAnalyzer,
  filename = 'performance.json'
): FullPerformanceExport {
  const report = analyzer.buildExport();
  const blob = new Blob([JSON.stringify(report, null, 4)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return report;
}

export interface StoredGraphicsConfig {
  quality: string;
  resolution_scale: number;
  shadows: boolean;
  ambient_occlusion: boolean;
  reflections: boolean;
  bloom: boolean;
  dynamic_resolution: boolean;
  texture_quality: number;
  anti_aliasing: number;
  render_distance: number;
  fps_limit: number;
}

export class GraphicsConfigStorage {
  static readonly DEFAULTS: StoredGraphicsConfig = {
    quality: 'HIGH',
    resolution_scale: 1.0,
    shadows: true,
    ambient_occlusion: true,
    reflections: true,
    bloom: true,
    dynamic_resolution: true,
    texture_quality: 3,
    anti_aliasing: 4,
    render_distance: 500,
    fps_limit: 60,
  };

  private readonly storageKey: string;
  public settings: StoredGraphicsConfig;

  constructor(storageKey = 'hamousa_graphics_settings_json') {
    this.storageKey = storageKey;
    this.settings = { ...GraphicsConfigStorage.DEFAULTS };
  }

  load(): StoredGraphicsConfig {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        this.settings = { ...GraphicsConfigStorage.DEFAULTS };
        return this.settings;
      }
      const saved = JSON.parse(raw) as Partial<StoredGraphicsConfig>;
      const next: StoredGraphicsConfig = { ...GraphicsConfigStorage.DEFAULTS };
      (Object.keys(GraphicsConfigStorage.DEFAULTS) as (keyof StoredGraphicsConfig)[]).forEach(
        (key) => {
          if (key in saved && saved[key] !== undefined) {
            (next as unknown as Record<string, unknown>)[key] = saved[key];
          }
        }
      );
      this.settings = next;
    } catch {
      this.settings = { ...GraphicsConfigStorage.DEFAULTS };
    }
    return this.settings;
  }

  save(): void {
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.settings, null, 4));
    } catch {
      // Ignore quota / privacy storage failures silently
    }
  }
}

export function readBrowserMemoryMb(): number {
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize?: number };
  };
  const used = perf.memory?.usedJSHeapSize;
  return typeof used === 'number' && used > 0 ? used / (1024 * 1024) : 0;
}
