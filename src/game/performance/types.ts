export type PerformanceProfileId = 'auto' | 'low' | 'medium' | 'high';

export type ResolvedQualityProfile = 'low' | 'medium' | 'high';

export type FormationType =
  | 'follow'
  | 'defensive'
  | 'line'
  | 'column'
  | 'wedge'
  | 'circle'
  | 'surround'
  | 'rear_guard';

export type AILodLevel = 0 | 1 | 2 | 3 | 4;

export interface AILodDistances {
  level0Max: number; // Full AI + combat + full animation
  level1Max: number; // Reduced update rate + simplified collision
  level2Max: number; // Medium periodic updates
  level3Max: number; // Group simulation
  // Beyond level3Max => Level 4 background simulation
}

export interface PerformanceSettings {
  profile: PerformanceProfileId;
  activeFormation: FormationType;
  targetFps: 30 | 60 | 90 | 120;
  spatialCellSize: number;
  maxNavRequestsPerFrame: number;
  lodDistances: AILodDistances;
  showHudOverlay: boolean;
}

export interface FormationSlot {
  soldierId: number;
  squadId: number;
  isLeader: boolean;
  localX: number;
  localZ: number;
  worldX: number;
  worldZ: number;
}

export interface SquadState {
  id: number;
  leaderId: number | null;
  memberIds: number[];
  anchorX: number;
  anchorZ: number;
  centerX: number;
  centerZ: number;
  role: 'front' | 'flank_left' | 'flank_right' | 'rear' | 'reserve';
}

export interface PerformanceMetrics {
  fps: number;
  avgFps: number;
  minFps: number;
  frameTimeMs: number;
  p50FrameMs: number;
  p95FrameMs: number;
  p99FrameMs: number;
  cpuStepMs: number;
  aiStepMs: number;
  physicsStepMs: number;
  renderStepMs: number;
  memoryUsedMb: number | null;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activeUnits: number;
  playerSoldiers: number;
  enemySoldiers: number;
  visibleSoldiers: number;
  lodCounts: [number, number, number, number, number];
  squadCount: number;
  activeFormation: FormationType;
  navRequestsPerSec: number;
  navCacheHitRate: number;
  spatialChecksSavedPct: number;
  activeCollisionObjects: number;
  pooledProjectilesActive: number;
  pooledProjectilesReused: number;
  pooledParticlesActive: number;
  pooledParticlesReused: number;
  audioActiveVoices: number;
  resolvedProfile: ResolvedQualityProfile;
  hardwareSummary: string;
}

export type BenchmarkScenarioId =
  | 'king_only'
  | 'king_20'
  | 'king_50'
  | 'king_100'
  | 'king_200'
  | 'king_500'
  | 'army_battle';

export interface BenchmarkResult {
  id: BenchmarkScenarioId;
  labelAr: string;
  labelEn: string;
  soldierCount: number;
  avgFps: number;
  minFps: number;
  p95FrameMs: number;
  cpuStepMs: number;
  aiStepMs: number;
  navRequestsPerSec: number;
  spatialChecksSavedPct: number;
  memoryUsedMb: number | null;
  drawCalls: number;
  timestamp: number;
}

export interface PerformanceReportData {
  generatedAt: string;
  profile: ResolvedQualityProfile;
  hardwareSummary: string;
  beforeBaselineNote: string;
  results: BenchmarkResult[];
}

export const DEFAULT_LOD_DISTANCES: Record<ResolvedQualityProfile, AILodDistances> = {
  low: {
    level0Max: 20,
    level1Max: 36,
    level2Max: 56,
    level3Max: 84,
  },
  medium: {
    level0Max: 28,
    level1Max: 48,
    level2Max: 74,
    level3Max: 112,
  },
  high: {
    level0Max: 38,
    level1Max: 64,
    level2Max: 96,
    level3Max: 145,
  },
};

export const DEFAULT_PERFORMANCE_SETTINGS: PerformanceSettings = {
  profile: 'auto',
  activeFormation: 'follow',
  targetFps: 60,
  spatialCellSize: 7,
  maxNavRequestsPerFrame: 12,
  lodDistances: { ...DEFAULT_LOD_DISTANCES.medium },
  showHudOverlay: false,
};

export const FORMATION_META: {
  id: FormationType;
  labelAr: string;
  labelEn: string;
}[] = [
  { id: 'follow', labelAr: 'متابعة', labelEn: 'Follow' },
  { id: 'defensive', labelAr: 'دفاعي', labelEn: 'Defensive' },
  { id: 'line', labelAr: 'خطي', labelEn: 'Line' },
  { id: 'column', labelAr: 'طابور', labelEn: 'Column' },
  { id: 'wedge', labelAr: 'إسفيني', labelEn: 'Wedge' },
  { id: 'circle', labelAr: 'دائري', labelEn: 'Circle' },
  { id: 'surround', labelAr: 'تطويق', labelEn: 'Surround' },
  { id: 'rear_guard', labelAr: 'حرس خلفي', labelEn: 'Rear Guard' },
];
