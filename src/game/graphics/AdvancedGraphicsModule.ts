// ============================================================
// ADVANCED GRAPHICS ENHANCEMENT MODULE (Web / TypeScript Port)
// Active Runtime Integration for Three.js Rendering Pipeline
// Mirrors /native/graphics/AdvancedGraphicsModule.hpp verbatim
// ============================================================

import type { RealismLevel } from '../types';

// ============================================================
// 1. GRAPHICS CONFIGURATION
// ============================================================

export enum GraphicsQuality {
  LOW = 'LOW',
  BALANCED = 'BALANCED',
  HIGH = 'HIGH',
  ULTRA = 'ULTRA',
  CUSTOM = 'CUSTOM',
}

export enum UpscalingMode {
  NATIVE = 'NATIVE',
  FSR = 'FSR',
  DYNAMIC = 'DYNAMIC',
}

export interface AdvancedGraphicsSettings {
  quality: GraphicsQuality;
  upscaling: UpscalingMode;

  resolutionScale: number;
  shadowDistance: number;
  renderDistance: number;

  shadowResolution: number;
  textureQuality: number;
  antiAliasingSamples: number;
  maxFPS: number;

  shadows: boolean;
  ambientOcclusion: boolean;
  reflections: boolean;
  bloom: boolean;
  volumetricFog: boolean;
  motionBlur: boolean;
  anisotropicFiltering: boolean;
  dynamicResolution: boolean;
  gpuInstancing: boolean;
  lod: boolean;
  occlusionCulling: boolean;
}

export function createDefaultAdvancedGraphicsSettings(): AdvancedGraphicsSettings {
  return {
    quality: GraphicsQuality.HIGH,
    upscaling: UpscalingMode.NATIVE,
    resolutionScale: 1.0,
    shadowDistance: 100.0,
    renderDistance: 500.0,
    shadowResolution: 2048,
    textureQuality: 3,
    antiAliasingSamples: 4,
    maxFPS: 60,
    shadows: true,
    ambientOcclusion: true,
    reflections: true,
    bloom: true,
    volumetricFog: false,
    motionBlur: false,
    anisotropicFiltering: true,
    dynamicResolution: true,
    gpuInstancing: true,
    lod: true,
    occlusionCulling: true,
  };
}

// ============================================================
// 2. QUALITY PRESETS
// ============================================================

export class QualityPresets {
  static get(quality: GraphicsQuality): AdvancedGraphicsSettings {
    const s = createDefaultAdvancedGraphicsSettings();

    switch (quality) {
      case GraphicsQuality.LOW:
        s.resolutionScale = 0.7;
        s.shadowResolution = 512;
        s.textureQuality = 1;
        s.antiAliasingSamples = 0;
        s.shadowDistance = 40.0;
        s.renderDistance = 150.0;
        s.ambientOcclusion = false;
        s.reflections = false;
        s.bloom = false;
        s.volumetricFog = false;
        break;

      case GraphicsQuality.BALANCED:
        s.resolutionScale = 0.85;
        s.shadowResolution = 1024;
        s.textureQuality = 2;
        s.antiAliasingSamples = 2;
        s.shadowDistance = 65.0;
        s.renderDistance = 250.0;
        s.ambientOcclusion = false;
        s.reflections = false;
        s.bloom = true;
        break;

      case GraphicsQuality.HIGH:
        s.resolutionScale = 1.0;
        s.shadowResolution = 2048;
        s.textureQuality = 3;
        s.antiAliasingSamples = 4;
        s.shadowDistance = 100.0;
        s.renderDistance = 500.0;
        s.ambientOcclusion = true;
        s.reflections = true;
        s.bloom = true;
        break;

      case GraphicsQuality.ULTRA:
        s.resolutionScale = 1.0;
        s.shadowResolution = 4096;
        s.textureQuality = 4;
        s.antiAliasingSamples = 4;
        s.shadowDistance = 150.0;
        s.renderDistance = 800.0;
        s.ambientOcclusion = true;
        s.reflections = true;
        s.bloom = true;
        s.volumetricFog = true;
        break;

      default:
        break;
    }

    s.quality = quality;
    return s;
  }
}

export function mapRealismToGraphicsQuality(level: RealismLevel): GraphicsQuality {
  switch (level) {
    case 'ultra_low':
    case 'low':
      return GraphicsQuality.LOW;
    case 'medium':
      return GraphicsQuality.BALANCED;
    case 'high':
      return GraphicsQuality.HIGH;
    case 'cinematic':
      return GraphicsQuality.ULTRA;
    default:
      return GraphicsQuality.HIGH;
  }
}

// ============================================================
// 3. DYNAMIC RESOLUTION
// ============================================================

export class DynamicResolution {
  private scale = 1.0;
  private minimumScale = 0.6;
  private maximumScale = 1.0;
  private targetFrameTime = 16.67;
  private adjustmentSpeed = 0.02;

  update(frameTimeMs: number): void {
    if (frameTimeMs > this.targetFrameTime + 2.0) {
      this.scale -= this.adjustmentSpeed;
    } else if (frameTimeMs < this.targetFrameTime - 3.0) {
      this.scale += this.adjustmentSpeed * 0.5;
    }

    this.scale = Math.max(this.minimumScale, Math.min(this.maximumScale, this.scale));
  }

  getScale(): number {
    return this.scale;
  }

  setTargetFPS(fps: number): void {
    if (fps > 0) {
      this.targetFrameTime = 1000.0 / fps;
    }
  }

  setBounds(minScale: number, maxScale: number): void {
    this.minimumScale = Math.max(0.5, minScale);
    this.maximumScale = Math.max(this.minimumScale, Math.min(1.5, maxScale));
    this.scale = Math.max(this.minimumScale, Math.min(this.maximumScale, this.scale));
  }

  reset(scale: number): void {
    this.scale = Math.max(this.minimumScale, Math.min(this.maximumScale, scale));
  }
}

// ============================================================
// 4. GPU RESOURCE MANAGEMENT
// ============================================================

interface ResourceEntry<T> {
  resource: T;
  refCount: number;
}

export class ResourceCache<T> {
  private readonly resources = new Map<string, ResourceEntry<T>>();

  store(name: string, resource: T, initialRefs = 1): void {
    this.resources.set(name, { resource, refCount: Math.max(1, initialRefs) });
  }

  get(name: string): T | null {
    const entry = this.resources.get(name);
    if (!entry) return null;
    return entry.resource;
  }

  retain(name: string): void {
    const entry = this.resources.get(name);
    if (entry) entry.refCount++;
  }

  release(name: string): void {
    const entry = this.resources.get(name);
    if (entry && entry.refCount > 0) entry.refCount--;
  }

  removeUnused(onDispose?: (resource: T) => void): void {
    for (const [name, entry] of this.resources.entries()) {
      if (entry.refCount <= 1) {
        onDispose?.(entry.resource);
        this.resources.delete(name);
      }
    }
  }

  clear(onDispose?: (resource: T) => void): void {
    for (const entry of this.resources.values()) {
      onDispose?.(entry.resource);
    }
    this.resources.clear();
  }

  count(): number {
    return this.resources.size;
  }
}

// ============================================================
// 5. LEVEL OF DETAIL
// ============================================================

export enum LODLevel {
  HIGH_DETAIL = 'HIGH_DETAIL',
  MEDIUM_DETAIL = 'MEDIUM_DETAIL',
  LOW_DETAIL = 'LOW_DETAIL',
  CULLED = 'CULLED',
}

export function calculateLOD(
  distance: number,
  highDistance = 30.0,
  mediumDistance = 80.0,
  lowDistance = 180.0
): LODLevel {
  if (distance < highDistance) return LODLevel.HIGH_DETAIL;
  if (distance < mediumDistance) return LODLevel.MEDIUM_DETAIL;
  if (distance < lowDistance) return LODLevel.LOW_DETAIL;
  return LODLevel.CULLED;
}

// ============================================================
// 6. FRAME PERFORMANCE MONITOR
// ============================================================

export class AdvancedPerformanceMonitor {
  private frameTime = 0.0;
  private fps = 0.0;
  private averageFrameTime = 0.0;
  private frames = 0;

  update(deltaSeconds: number): void {
    if (deltaSeconds <= 0.0) return;

    this.frameTime = deltaSeconds * 1000.0;
    this.fps = 1.0 / deltaSeconds;
    this.averageFrameTime = this.averageFrameTime * 0.95 + this.frameTime * 0.05;
    this.frames++;
  }

  getFPS(): number {
    return this.fps;
  }

  getFrameTime(): number {
    return this.frameTime;
  }

  getAverageFrameTime(): number {
    return this.averageFrameTime;
  }

  getFrameCount(): number {
    return this.frames;
  }
}

// ============================================================
// 7. RENDERING QUALITY INTERFACE
// ============================================================

export interface GraphicsBackend {
  setResolutionScale(scale: number): void;
  setShadowQuality(resolution: number): void;
  setTextureQuality(quality: number): void;
  setAntiAliasing(samples: number): void;
  setAmbientOcclusion(enabled: boolean): void;
  setReflections(enabled: boolean): void;
  setBloom(enabled: boolean): void;
  setRenderDistance(distance: number): void;
}

// ============================================================
// 8. APPLY GRAPHICS SETTINGS
// ============================================================

export function applyAdvancedGraphicsSettings(
  backend: GraphicsBackend,
  settings: AdvancedGraphicsSettings
): void {
  backend.setResolutionScale(settings.resolutionScale);
  backend.setShadowQuality(settings.shadows ? settings.shadowResolution : 0);
  backend.setTextureQuality(settings.textureQuality);
  backend.setAntiAliasing(settings.antiAliasingSamples);
  backend.setAmbientOcclusion(settings.ambientOcclusion);
  backend.setReflections(settings.reflections);
  backend.setBloom(settings.bloom);
  backend.setRenderDistance(settings.renderDistance);
}
