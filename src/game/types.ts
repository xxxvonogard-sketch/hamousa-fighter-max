import type { AudioSettingsState } from './audio/types';
import type { FormationType, PerformanceProfileId, PerformanceSettings, ResolvedQualityProfile } from './performance/types';
import type { StrategyState } from './strategySystems';

export type Team = 'player' | 'enemy';

export type UnitKind =
  | 'king'
  | 'blue_regular'
  | 'blue_fast'
  | 'blue_guard'
  | 'blue_strong'
  | 'blue_captain'
  | 'blue_medic'
  | 'red_soldier'
  | 'red_giant';

export type RecruitableKind =
  | 'blue_regular'
  | 'blue_fast'
  | 'blue_guard'
  | 'blue_strong'
  | 'blue_captain'
  | 'blue_medic';

export type CommandMode =
  | 'move'
  | 'attack'
  | 'follow'
  | 'gather'
  | 'defend'
  | 'retreat';

export type BuildingId =
  | 'castle'
  | 'walls'
  | 'barracks'
  | 'tower'
  | 'warehouse'
  | 'mine'
  | 'workshop';

export type RegionId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type PlatformType = 'desktop' | 'android';
export type QualityLevel = 'low' | 'medium' | 'high';
export type RealismLevel = 'ultra_low' | 'low' | 'medium' | 'high' | 'cinematic';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type RainIntensity = 'none' | 'light' | 'medium' | 'heavy';
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowTier = 'off' | 'low' | 'medium' | 'high' | 'ultra';
export type TargetFps = 30 | 60 | 120;
export type UpgradeKey = 'health' | 'speed' | 'damage' | 'capacity';
export type WeaponId =
  | 'wooden_sword'
  | 'iron_sword'
  | 'steel_sword'
  | 'royal_sword'
  | 'war_spear'
  | 'heavy_axe'
  | 'bow_arrows'
  | 'legendary_weapon';
export interface WeaponDefinition {
  id: WeaponId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  coinCost: number;
  woodCost: number;
  stoneCost: number;
  gemCost: number;
  dmgBonusPct: number;
  hpBonusPct: number;
  rangeBonusPct: number;
  speedBonusPct: number;
  fireRateBonusPct: number;
}
export type LangCode = 'ar' | 'en';
export type UnitRole = 'base' | 'assist' | 'protect';
export type MinimapShape = 'circle' | 'square';
export type WallSideId = 'inner' | 'north' | 'south' | 'east' | 'west';
export interface FormationPoint {
  x: number;
  z: number;
}

export interface AchievementDefinition {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  target: number;
  metric:
    | 'lifetime_kills'
    | 'lifetime_captures'
    | 'lifetime_recruits'
    | 'perimeter_wall'
    | 'player_level'
    | 'total_waves';
  gemReward: number;
}

export interface UnitDefinition {
  kind: UnitKind;
  nameAr: string;
  nameEn: string;
  team: Team;
  maxHealth: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  hasGun: boolean;
  coinCost: number;
  woodCost: number;
  stoneCost: number;
  coinReward: number;
  woodReward: number;
  stoneReward: number;
  gemReward: number;
  xpReward: number;
  scale: number;
  levelTag: number;
}

export interface BuildingDefinition {
  id: BuildingId;
  nameAr: string;
  nameEn: string;
  shortDescAr: string;
  shortDescEn: string;
  baseCoinCost: number;
  baseWoodCost: number;
  baseStoneCost: number;
  maxLevel: number;
  position: { x: number; z: number };
  radius: number;
  baseHp: number;
}

export interface RegionDefinition {
  id: RegionId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  ring: 'capital' | 'inner' | 'outer';
  powerPercent: number; // 50%, 100%, 150%, 200%, 250%, 300%, 350%, 400%
  isGrandPalace: boolean;
  center: { x: number; z: number };
  captureRadius: number;
  size: { w: number; d: number };
  tintHex: string;
  enemySpawns: { kind: UnitKind; x: number; z: number }[];
  coinReward: number;
  woodReward: number;
  stoneReward: number;
  gemReward: number;
  xpReward: number;
  armyBonus: number;
}

export interface QuestDefinition {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  target: number;
  metric:
    | 'coins_collected'
    | 'recruits'
    | 'kills'
    | 'regions'
    | 'upgrades'
    | 'building_level'
    | 'waves';
  coinReward: number;
  woodReward: number;
  stoneReward: number;
  gemReward: number;
  xpReward: number;
}

export interface TouchControlPositions {
  joystickX: number;
  joystickY: number;
  cameraPadX: number;
  cameraPadY: number;
  scale: number;
}

export interface GameSettings {
  sfxVolume: number;
  musicVolume: number;
  quality: QualityLevel;
  realismLevel: RealismLevel;
  shadowQuality: ShadowTier;
  textureQuality: QualityTier;
  lightingQuality: QualityTier;
  effectsQuality: QualityTier;
  detailDensity: QualityTier;
  resolutionScale: number; // 0.65 .. 1.5
  dynamicResolution?: boolean; // Automatic FPS-driven scaling
  targetFps: TargetFps;
  dayNightCycle: boolean;
  seasonMode: SeasonId | 'auto';
  winterRainMode: RainIntensity | 'auto';
  cameraSensitivity: number;
  language: LangCode;
  cameraFollowKing: boolean;
  minimapShape: MinimapShape;
  touchLayout: TouchControlPositions;
  audioSettings: AudioSettingsState;
  performanceProfile?: PerformanceProfileId;
  activeFormation?: FormationType;
  showPerfOverlay?: boolean;
  performanceSettings?: PerformanceSettings;
}

export interface GameStats {
  totalKills: number;
  totalRecruits: number;
  totalUpgrades: number;
  coinsCollected: number;
  wavesCleared: number;
  roundEarnedCoins: number;
  roundEarnedWood: number;
  roundEarnedStone: number;
}

export interface SaveData {
  version: number;
  platformSelected: boolean;
  selectedPlatform: PlatformType;
  coins: number;
  wood: number;
  stone: number;
  gems: number;
  xp: number;
  playerLevel: number;
  autoSpawnLevel: number; // 0 = off, 1 = +2/s, 2 = +4/s...
  bulk20Purchases: number; // Every +20 pack raises next price by +20%!
  perimeterWallBought: boolean; // Unlocked after capturing 4 centers around camp!
  winterGearBought: boolean; // Protects King & all blue soldiers from Winter rain & cold!
  wallGarrisons: Record<WallSideId, number>; // Soldiers assigned per wall tent/post
  customFormation: FormationPoint[]; // Player-drawn protective formation around King
  capturedRegions: RegionId[];
  buildings: Record<BuildingId, number>;
  upgrades: Record<UpgradeKey, number>;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  armyCounts: Record<RecruitableKind, number>;
  recruitStock: Record<RecruitableKind, number>; // +20 added to EVERY category every 20 minutes!
  bulk20Stock: number; // +20 packs available counter refilled every 20 minutes
  lastStockRefillAt: number; // Epoch ms of last 20-minute refill
  unitRoles: Record<RecruitableKind, UnitRole>;
  claimedQuests: string[];
  strategy?: StrategyState;
  exploredCells: string[];
  // Permanent account-level progress preserved across new runs
  achievements: string[];
  lifetimeKills: number;
  lifetimeCaptures: number;
  lifetimeRecruits: number;
  lifetimeWaves: number;
  stats: GameStats;
  settings: GameSettings;
}

export interface DifficultyRingInfo {
  index: number;
  outerRadius: number;
  powerPercent: number;
  labelAr: string;
  labelEn: string;
  colorHex: string;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'king' | 'medic' | 'player' | 'enemy' | 'giant' | 'coin' | 'building' | 'palace';
  captured?: boolean;
  label?: string;
  powerPercent?: number;
}

export interface RegionProgressSnapshot {
  id: RegionId;
  captured: boolean;
  progress: number;
}

export interface CampaignStageInfo {
  elapsedSec: number;
  targetSec: number;
  stageIndex: number;
  titleAr: string;
  titleEn: string;
  goalAr: string;
  goalEn: string;
  roundCompleted: boolean;
}

export interface GameSnapshot {
  started: boolean;
  paused: boolean;
  coins: number;
  wood: number;
  stone: number;
  gems: number;
  xp: number;
  xpToNext: number;
  playerLevel: number;
  armyCount: number;
  reserveArmy: number;
  armyCapacity: number;
  autoSpawnLevel: number;
  autoSpawnPerSec: number;
  autoSpawnNextCost: number;
  bulk20Purchases: number;
  bulk20NextCost: number;
  capturedCentersCount: number;
  perimeterWallUnlocked: boolean;
  perimeterWallBought: boolean;
  perimeterWallCost: number;
  winterGearBought: boolean;
  winterGearCost: number;
  wallGarrisons: Record<WallSideId, number>;
  customFormation: FormationPoint[];
  activeWallModal: WallSideId | null;
  mapHalfSize: number;
  exploredCells: string[];
  exploredMaxDist: number;
  currentRing: DifficultyRingInfo;
  kingX: number;
  kingZ: number;
  callArmyCooldown: number;
  unitCounts: Record<RecruitableKind, number>;
  recruitStock: Record<RecruitableKind, number>;
  bulk20Stock: number;
  nextStockRefillSec: number;
  unitRoles: Record<RecruitableKind, UnitRole>;
  enemyCount: number;
  giantCount: number;
  kingHp: number;
  kingMaxHp: number;
  kingAlive: boolean;
  kingReviveTimer: number; // 40s countdown while King waits for infinite revive
  medicRevivingKing: boolean;
  kingHealCooldown: number;
  kingRegenerating: boolean;
  kingTimeSinceDamage: number;
  medicCount: number;
  castleHp: number;
  castleMaxHp: number;
  palaceGateHits: number;
  palaceGateMaxHits: number;
  palaceGateBroken: boolean;
  wallGuardsCount: number;
  selectedCount: number;
  selectedLabel: string;
  commandMode: CommandMode;
  waveNumber: number;
  waveCountdown: number;
  waveActive: boolean;
  capturedRegions: RegionId[];
  regionProgress: RegionProgressSnapshot[];
  buildings: Record<BuildingId, number>;
  upgrades: Record<UpgradeKey, number>;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  pendingWaveEnemies: number;
  nextMajorInvasionSec: number;
  claimedQuests: string[];
  strategy: StrategyState;
  achievements: string[];
  lifetimeKills: number;
  lifetimeCaptures: number;
  lifetimeRecruits: number;
  lifetimeWaves: number;
  timeOfDay: number; // 0..1 smooth cycle
  season: SeasonId;
  rainIntensity: RainIntensity;
  weatherSpeedMult: number;
  weatherDamageMult: number;
  stats: GameStats;
  settings: GameSettings;
  selectedPlatform: PlatformType;
  platformSelected: boolean;
  gameOver: boolean;
  roundVictoryOpen: boolean;
  campaign: CampaignStageInfo;
  minimapEntities: MinimapEntity[];
  noticeText: string | null;
  noticeKind: 'info' | 'success' | 'warning';
  activeBuildingPanel: BuildingId | null;
  activeFormation?: FormationType;
  performanceProfile?: PerformanceProfileId;
  resolvedPerformanceProfile?: ResolvedQualityProfile;
  showPerfOverlay?: boolean;
}
