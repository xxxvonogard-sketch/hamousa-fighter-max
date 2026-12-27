/**
 * Shared types, bus topology, configurable voice limits, and default settings
 * for the modular Web Audio API 3D Spatial Audio System.
 */

export type AudioBusId =
  | 'master'
  | 'music'
  | 'soldiers'
  | 'combat'
  | 'environment'
  | 'ui'
  | 'notifications';

export type MusicState =
  | 'kingdom_building'
  | 'exploration'
  | 'espionage'
  | 'siege'
  | 'combat'
  | 'victory'
  | 'defeat'
  | 'royal_palace'
  | 'night_ambience';

export type TerrainSurface = 'grass' | 'stone' | 'sand';

export type CommanderRole =
  | 'king'
  | 'army_commander'
  | 'infantry_commander'
  | 'cavalry_commander'
  | 'archer_commander';

export type CombatAudioEvent =
  | 'BattleStarted'
  | 'SwordHit'
  | 'ArrowReleased'
  | 'ArrowImpact'
  | 'SiegeStarted'
  | 'GateDamaged'
  | 'WallDestroyed'
  | 'TowerAttacked'
  | 'CastleCaptured'
  | 'ArmyRetreating';

export type AudioQualityTier = 'low' | 'medium' | 'high';

export type AcousticZone = 'outdoor' | 'castle_indoor' | 'city_market' | 'forest' | 'desert' | 'mountain';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface AudioBusVolumes {
  master: number;
  music: number;
  soldiers: number;
  combat: number;
  environment: number;
  ui: number;
  notifications: number;
}

export interface AudioConfigLimits {
  MAX_GLOBAL_AUDIO_VOICES: number;
  MAX_COMBAT_AUDIO_VOICES: number;
  MAX_AMBIENT_AUDIO_VOICES: number;
  MAX_UI_AUDIO_VOICES: number;
  AUDIO_DISTANCE_LIMIT: number;
  AUDIO_UPDATE_INTERVAL: number; // seconds
}

export interface AudioSettingsState {
  volumes: AudioBusVolumes;
  spatialAudioEnabled: boolean;
  ambientAudioEnabled: boolean;
  audioQuality: AudioQualityTier;
  reduceBackgroundSounds: boolean;
  limits: AudioConfigLimits;
}

export interface AudioContextFrame {
  listenerPos: Vec3Like;
  listenerForward: Vec3Like;
  musicState: MusicState;
  rainIntensity: 'none' | 'light' | 'medium' | 'heavy';
  timeOfDay: number; // 0..1
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  cityPopulation: number;
  cityActivity: number; // 0..1
  activeEnemies: number;
  activeAllies: number;
  isNearCastle: boolean;
  isNearCity: boolean;
  isIndoor: boolean;
  biome: AcousticZone;
  siegeActive: boolean;
  espionageActive: boolean;
  battleIntensity: number; // 0..1
  nearRiver: boolean;
}

export interface AudioProfilerStats {
  activeVoices: number;
  peakVoices: number;
  culledVoices: number;
  combatVoices: number;
  ambientVoices: number;
  uiVoices: number;
  estimatedLatencyMs: number;
  lastUpdateCpuMs: number;
  compressorReductionDb: number;
  currentMusicState: MusicState;
  currentZone: AcousticZone;
  sampleRate: number;
  contextState: string;
}

export interface AudioStressTestReport {
  scenario: string;
  soldiersSimulated: number;
  voicesActive: number;
  voicesPeak: number;
  voicesCulled: number;
  cpuMs: number;
  latencyMs: number;
  clippingDb: number;
  passed: boolean;
}

export const DEFAULT_AUDIO_LIMITS: AudioConfigLimits = {
  MAX_GLOBAL_AUDIO_VOICES: 28,
  MAX_COMBAT_AUDIO_VOICES: 12,
  MAX_AMBIENT_AUDIO_VOICES: 8,
  MAX_UI_AUDIO_VOICES: 6,
  AUDIO_DISTANCE_LIMIT: 72,
  AUDIO_UPDATE_INTERVAL: 0.12,
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettingsState = {
  volumes: {
    master: 0.85,
    music: 0.3,
    soldiers: 0.65,
    combat: 0.72,
    environment: 0.55,
    ui: 0.7,
    notifications: 0.8,
  },
  spatialAudioEnabled: true,
  ambientAudioEnabled: true,
  audioQuality: 'high',
  reduceBackgroundSounds: false,
  limits: { ...DEFAULT_AUDIO_LIMITS },
};

/**
 * Organized logical asset registry mapping categories to procedural synthesis descriptors
 * (mirrors the requested music/soldiers/combat/weapons/horses/castles/cities/environment/weather/ui/notifications/espionage/siege tree).
 */
export const AUDIO_ASSET_REGISTRY: Record<string, string[]> = {
  music: [
    'kingdom_building',
    'exploration',
    'espionage',
    'siege',
    'combat',
    'victory',
    'defeat',
    'royal_palace',
    'night_ambience',
  ],
  soldiers: [
    'footstep_grass',
    'footstep_stone',
    'footstep_sand',
    'run_step',
    'sprint_step',
    'armor_move',
    'soldier_fall',
    'vocal_cry',
    'vocal_pain',
    'vocal_victory',
    'vocal_retreat',
    'vocal_breathing',
  ],
  combat: [
    'sword_swing',
    'sword_impact',
    'shield_impact',
    'spear_attack',
    'arrow_launch',
    'arrow_impact',
    'gunshot_light',
    'gunshot_heavy',
    'battle_started',
  ],
  weapons: ['weapon_draw', 'steel_clash', 'bow_twang'],
  horses: ['horse_trot', 'horse_gallop', 'horse_whinny'],
  castles: ['royal_hall', 'guard_step', 'metal_door', 'torch_crackle', 'royal_horn'],
  cities: ['market_crowd', 'merchant_bell', 'blacksmith_anvil', 'construction_hammer', 'city_bell', 'gate_creak'],
  environment: ['wind', 'birds', 'trees_rustle', 'river', 'waterfall', 'night_insects', 'forest', 'desert', 'mountain', 'animal_call'],
  weather: ['rain_light', 'rain_medium', 'rain_heavy', 'thunder_clap'],
  ui: ['click', 'select', 'move_order', 'upgrade', 'coin', 'recruit'],
  notifications: ['territory_capture', 'reinforcement', 'warning', 'recharge_success'],
  espionage: ['spy_dispatch', 'intel_found', 'spy_captured'],
  siege: ['siege_started', 'ram_impact', 'catapult_launch', 'gate_damaged', 'wall_destroyed'],
};
