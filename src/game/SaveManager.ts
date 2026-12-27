import { DEFAULT_AUDIO_LIMITS, DEFAULT_AUDIO_SETTINGS, type AudioQualityTier } from './audio/types';
import { createDefaultSaveData, createRunResetSaveData, SAVE_VERSION, WEAPON_IDS } from './data';
import { sanitizeStrategyState } from './strategySystems';
import type {
  BuildingId,
  QualityTier,
  RainIntensity,
  RealismLevel,
  RecruitableKind,
  RegionId,
  SaveData,
  SeasonId,
  ShadowTier,
  TargetFps,
  UnitRole,
  UpgradeKey,
  WeaponId,
} from './types';

const STORAGE_KEY = 'hamousa_king_fighter_save_v5';
const LEGACY_KEYS = ['hamousa_king_fighter_save_v4'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function parseTier(v: unknown, fallback: QualityTier): QualityTier {
  return v === 'low' || v === 'medium' || v === 'high' || v === 'ultra' ? v : fallback;
}

function parseShadowTier(v: unknown, fallback: ShadowTier): ShadowTier {
  return v === 'off' || v === 'low' || v === 'medium' || v === 'high' || v === 'ultra'
    ? v
    : fallback;
}

function parseRealism(v: unknown, fallback: RealismLevel): RealismLevel {
  return v === 'ultra_low' || v === 'low' || v === 'medium' || v === 'high' || v === 'cinematic'
    ? v
    : fallback;
}

function parseSeasonMode(v: unknown): SeasonId | 'auto' {
  return v === 'spring' || v === 'summer' || v === 'autumn' || v === 'winter' || v === 'auto'
    ? v
    : 'auto';
}

function parseRainMode(v: unknown): RainIntensity | 'auto' {
  return v === 'none' || v === 'light' || v === 'medium' || v === 'heavy' || v === 'auto'
    ? v
    : 'auto';
}

function parseFps(v: unknown, fallback: TargetFps): TargetFps {
  return v === 30 || v === 60 || v === 120 ? v : fallback;
}

function parseRole(v: unknown, fallback: UnitRole): UnitRole {
  return v === 'base' || v === 'assist' || v === 'protect' ? v : fallback;
}

export class SaveManager {
  static load(): SaveData {
    const fallback = createDefaultSaveData();
    try {
      let raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        for (const k of LEGACY_KEYS) {
          raw = window.localStorage.getItem(k);
          if (raw) break;
        }
      }
      if (!raw) return fallback;
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return fallback;

      const capRaw = Array.isArray(parsed.capturedRegions)
        ? parsed.capturedRegions
        : fallback.capturedRegions;
      const validRegions = Array.from(
        new Set(
          capRaw
            .map((r) => Number(r))
            .filter(
              (r): r is RegionId =>
                r === 1 || r === 2 || r === 3 || r === 4 || r === 5 || r === 6 || r === 7 || r === 8 || r === 9
            )
        )
      );
      if (!validRegions.includes(1)) validRegions.unshift(1);

      const bRaw = isRecord(parsed.buildings) ? parsed.buildings : {};
      const buildings: Record<BuildingId, number> = {
        castle: Math.floor(clampNum(bRaw.castle, 1, 6, 1)),
        walls: Math.floor(clampNum(bRaw.walls, 1, 5, 1)),
        barracks: Math.floor(clampNum(bRaw.barracks, 1, 5, 1)),
        mine: Math.floor(clampNum(bRaw.mine, 1, 5, 1)),
        warehouse: Math.floor(clampNum(bRaw.warehouse, 1, 5, 1)),
        workshop: Math.floor(clampNum(bRaw.workshop, 1, 5, 1)),
        tower: Math.floor(clampNum(bRaw.tower, 1, 5, 1)),
      };

      const uRaw = isRecord(parsed.upgrades) ? parsed.upgrades : {};
      const upgrades: Record<UpgradeKey, number> = {
        health: Math.floor(clampNum(uRaw.health, 0, 6, 0)),
        speed: Math.floor(clampNum(uRaw.speed, 0, 5, 0)),
        damage: Math.floor(clampNum(uRaw.damage, 0, 6, 0)),
        capacity: Math.floor(clampNum(uRaw.capacity, 0, 8, 0)),
      };

      const aRaw = isRecord(parsed.armyCounts) ? parsed.armyCounts : {};
      const armyCounts: Record<RecruitableKind, number> = {
        blue_regular: Math.floor(clampNum(aRaw.blue_regular, 0, 80, 6)),
        blue_fast: Math.floor(clampNum(aRaw.blue_fast, 0, 40, 1)),
        blue_guard: Math.floor(clampNum(aRaw.blue_guard, 0, 40, 1)),
        blue_strong: Math.floor(clampNum(aRaw.blue_strong, 0, 30, 0)),
        blue_captain: Math.floor(clampNum(aRaw.blue_captain, 0, 20, 0)),
        blue_medic: Math.floor(clampNum(aRaw.blue_medic, 0, 20, 0)),
      };

      const stRaw = isRecord(parsed.recruitStock) ? parsed.recruitStock : {};
      const recruitStock: Record<RecruitableKind, number> = {
        blue_regular: Math.floor(clampNum(stRaw.blue_regular, 0, 9999, 20)),
        blue_fast: Math.floor(clampNum(stRaw.blue_fast, 0, 9999, 20)),
        blue_guard: Math.floor(clampNum(stRaw.blue_guard, 0, 9999, 20)),
        blue_strong: Math.floor(clampNum(stRaw.blue_strong, 0, 9999, 20)),
        blue_captain: Math.floor(clampNum(stRaw.blue_captain, 0, 9999, 20)),
        blue_medic: Math.floor(clampNum(stRaw.blue_medic, 0, 9999, 20)),
      };

      const rRaw = isRecord(parsed.unitRoles) ? parsed.unitRoles : {};
      const unitRoles: Record<RecruitableKind, UnitRole> = {
        blue_regular: parseRole(rRaw.blue_regular, fallback.unitRoles.blue_regular),
        blue_fast: parseRole(rRaw.blue_fast, fallback.unitRoles.blue_fast),
        blue_guard: parseRole(rRaw.blue_guard, fallback.unitRoles.blue_guard),
        blue_strong: parseRole(rRaw.blue_strong, fallback.unitRoles.blue_strong),
        blue_captain: parseRole(rRaw.blue_captain, fallback.unitRoles.blue_captain),
        blue_medic: parseRole(rRaw.blue_medic, fallback.unitRoles.blue_medic),
      };

      const statsRaw = isRecord(parsed.stats) ? parsed.stats : {};
      const sRaw = isRecord(parsed.settings) ? parsed.settings : {};
      const tRaw = isRecord(sRaw.touchLayout) ? sRaw.touchLayout : {};

      const quality =
        sRaw.quality === 'low' || sRaw.quality === 'medium' || sRaw.quality === 'high'
          ? sRaw.quality
          : fallback.settings.quality;

      const selectedPlatform =
        parsed.selectedPlatform === 'android' || parsed.selectedPlatform === 'desktop'
          ? parsed.selectedPlatform
          : fallback.selectedPlatform;

      const totalKills = Math.floor(clampNum(statsRaw.totalKills, 0, 999999, 0));
      const totalRecruits = Math.floor(clampNum(statsRaw.totalRecruits, 0, 999999, 0));
      const wavesCleared = Math.floor(clampNum(statsRaw.wavesCleared, 0, 999999, 0));

      return {
        version: SAVE_VERSION,
        platformSelected: Boolean(parsed.platformSelected),
        selectedPlatform,
        coins: Math.floor(clampNum(parsed.coins, 0, 9999999, fallback.coins)),
        wood: Math.floor(clampNum(parsed.wood, 0, 9999999, fallback.wood)),
        stone: Math.floor(clampNum(parsed.stone, 0, 9999999, fallback.stone)),
        gems: Math.floor(clampNum(parsed.gems, 0, 999999, fallback.gems)),
        xp: Math.floor(clampNum(parsed.xp, 0, 9999999, fallback.xp)),
        playerLevel: Math.floor(clampNum(parsed.playerLevel, 1, 99, fallback.playerLevel)),
        autoSpawnLevel: Math.floor(clampNum(parsed.autoSpawnLevel, 0, 12, 0)),
        bulk20Purchases: Math.floor(clampNum(parsed.bulk20Purchases, 0, 99, 0)),
        perimeterWallBought: Boolean(parsed.perimeterWallBought),
        winterGearBought: Boolean(parsed.winterGearBought),
        wallGarrisons: isRecord(parsed.wallGarrisons)
          ? {
              inner: Math.floor(clampNum(parsed.wallGarrisons.inner, 0, 16, 2)),
              north: Math.floor(clampNum(parsed.wallGarrisons.north, 0, 16, 2)),
              south: Math.floor(clampNum(parsed.wallGarrisons.south, 0, 16, 2)),
              east: Math.floor(clampNum(parsed.wallGarrisons.east, 0, 16, 2)),
              west: Math.floor(clampNum(parsed.wallGarrisons.west, 0, 16, 2)),
            }
          : { ...fallback.wallGarrisons },
        customFormation: Array.isArray(parsed.customFormation)
          ? parsed.customFormation
              .filter(
                (p): p is { x: number; z: number } =>
                  isRecord(p) &&
                  typeof p.x === 'number' &&
                  typeof p.z === 'number' &&
                  Number.isFinite(p.x) &&
                  Number.isFinite(p.z)
              )
              .slice(0, 64)
              .map((p) => ({
                x: Math.max(-1.6, Math.min(1.6, p.x)),
                z: Math.max(-1.6, Math.min(1.6, p.z)),
              }))
          : [],
        capturedRegions: validRegions,
        buildings,
        upgrades,
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
          ? Array.from(
              new Set([
                'wooden_sword' as WeaponId,
                ...parsed.unlockedWeapons.filter(
                  (w): w is WeaponId =>
                    typeof w === 'string' && WEAPON_IDS.includes(w as WeaponId)
                ),
              ])
            )
          : ['wooden_sword'],
        equippedWeapon:
          typeof parsed.equippedWeapon === 'string' &&
          WEAPON_IDS.includes(parsed.equippedWeapon as WeaponId)
            ? (parsed.equippedWeapon as WeaponId)
            : 'wooden_sword',
        armyCounts,
        recruitStock,
        bulk20Stock: Math.floor(clampNum(parsed.bulk20Stock, 0, 9999, 20)),
        lastStockRefillAt:
          typeof parsed.lastStockRefillAt === 'number' && Number.isFinite(parsed.lastStockRefillAt)
            ? parsed.lastStockRefillAt
            : Date.now(),
        unitRoles,
        claimedQuests: Array.isArray(parsed.claimedQuests)
          ? parsed.claimedQuests.filter((q): q is string => typeof q === 'string')
          : [],
        strategy: sanitizeStrategyState(parsed.strategy, validRegions),
        exploredCells:
          Array.isArray(parsed.exploredCells) && parsed.exploredCells.length > 0
            ? parsed.exploredCells
                .filter((c): c is string => typeof c === 'string' && /^-?\d+,-?\d+$/.test(c))
                .slice(-5000)
            : fallback.exploredCells,
        achievements: Array.isArray(parsed.achievements)
          ? parsed.achievements.filter((a): a is string => typeof a === 'string')
          : [],
        lifetimeKills: Math.floor(clampNum(parsed.lifetimeKills, totalKills, 9999999, totalKills)),
        lifetimeCaptures: Math.floor(
          clampNum(parsed.lifetimeCaptures, Math.max(0, validRegions.length - 1), 9999, Math.max(0, validRegions.length - 1))
        ),
        lifetimeRecruits: Math.floor(
          clampNum(parsed.lifetimeRecruits, totalRecruits, 9999999, totalRecruits)
        ),
        lifetimeWaves: Math.floor(clampNum(parsed.lifetimeWaves, wavesCleared, 99999, wavesCleared)),
        stats: {
          totalKills,
          totalRecruits,
          totalUpgrades: Math.floor(clampNum(statsRaw.totalUpgrades, 0, 999999, 0)),
          coinsCollected: Math.floor(clampNum(statsRaw.coinsCollected, 0, 999999, 0)),
          wavesCleared,
          roundEarnedCoins: Math.floor(clampNum(statsRaw.roundEarnedCoins, 0, 9999999, 0)),
          roundEarnedWood: Math.floor(clampNum(statsRaw.roundEarnedWood, 0, 9999999, 0)),
          roundEarnedStone: Math.floor(clampNum(statsRaw.roundEarnedStone, 0, 9999999, 0)),
        },
        settings: {
          sfxVolume: clampNum(sRaw.sfxVolume, 0, 1, fallback.settings.sfxVolume),
          musicVolume: clampNum(sRaw.musicVolume, 0, 1, fallback.settings.musicVolume),
          quality,
          realismLevel: parseRealism(sRaw.realismLevel, fallback.settings.realismLevel),
          shadowQuality: parseShadowTier(sRaw.shadowQuality, fallback.settings.shadowQuality),
          textureQuality: parseTier(sRaw.textureQuality, fallback.settings.textureQuality),
          lightingQuality: parseTier(sRaw.lightingQuality, fallback.settings.lightingQuality),
          effectsQuality: parseTier(sRaw.effectsQuality, fallback.settings.effectsQuality),
          detailDensity: parseTier(sRaw.detailDensity, fallback.settings.detailDensity),
          resolutionScale: clampNum(sRaw.resolutionScale, 0.65, 1.5, fallback.settings.resolutionScale),
          targetFps: parseFps(sRaw.targetFps, fallback.settings.targetFps),
          dayNightCycle:
            typeof sRaw.dayNightCycle === 'boolean'
              ? sRaw.dayNightCycle
              : fallback.settings.dayNightCycle,
          seasonMode: parseSeasonMode(sRaw.seasonMode),
          winterRainMode: parseRainMode(sRaw.winterRainMode),
          cameraSensitivity: clampNum(
            sRaw.cameraSensitivity,
            0.5,
            2.0,
            fallback.settings.cameraSensitivity
          ),
          language: sRaw.language === 'en' ? 'en' : 'ar',
          cameraFollowKing:
            typeof sRaw.cameraFollowKing === 'boolean' ? sRaw.cameraFollowKing : true,
          minimapShape: sRaw.minimapShape === 'square' ? 'square' : 'circle',
          touchLayout: {
            joystickX: clampNum(tRaw.joystickX, 1, 55, fallback.settings.touchLayout.joystickX),
            joystickY: clampNum(tRaw.joystickY, 8, 68, fallback.settings.touchLayout.joystickY),
            cameraPadX: clampNum(tRaw.cameraPadX, 1, 55, fallback.settings.touchLayout.cameraPadX),
            cameraPadY: clampNum(tRaw.cameraPadY, 8, 68, fallback.settings.touchLayout.cameraPadY),
            scale: clampNum(tRaw.scale, 0.75, 1.3, fallback.settings.touchLayout.scale),
          },
          audioSettings: (() => {
            const au = isRecord(sRaw.audioSettings) ? sRaw.audioSettings : {};
            const av = isRecord(au.volumes) ? au.volumes : {};
            const al = isRecord(au.limits) ? au.limits : {};
            const aqRaw = au.audioQuality;
            const audioQuality: AudioQualityTier =
              aqRaw === 'low' || aqRaw === 'medium' || aqRaw === 'high'
                ? aqRaw
                : DEFAULT_AUDIO_SETTINGS.audioQuality;
            return {
              volumes: {
                master: clampNum(av.master, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.master),
                music: clampNum(av.music, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.music),
                soldiers: clampNum(av.soldiers, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.soldiers),
                combat: clampNum(av.combat, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.combat),
                environment: clampNum(av.environment, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.environment),
                ui: clampNum(av.ui, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.ui),
                notifications: clampNum(av.notifications, 0, 1, DEFAULT_AUDIO_SETTINGS.volumes.notifications),
              },
              spatialAudioEnabled:
                typeof au.spatialAudioEnabled === 'boolean'
                  ? au.spatialAudioEnabled
                  : DEFAULT_AUDIO_SETTINGS.spatialAudioEnabled,
              ambientAudioEnabled:
                typeof au.ambientAudioEnabled === 'boolean'
                  ? au.ambientAudioEnabled
                  : DEFAULT_AUDIO_SETTINGS.ambientAudioEnabled,
              audioQuality,
              reduceBackgroundSounds:
                typeof au.reduceBackgroundSounds === 'boolean'
                  ? au.reduceBackgroundSounds
                  : DEFAULT_AUDIO_SETTINGS.reduceBackgroundSounds,
              limits: {
                MAX_GLOBAL_AUDIO_VOICES: Math.floor(
                  clampNum(al.MAX_GLOBAL_AUDIO_VOICES, 8, 64, DEFAULT_AUDIO_LIMITS.MAX_GLOBAL_AUDIO_VOICES)
                ),
                MAX_COMBAT_AUDIO_VOICES: Math.floor(
                  clampNum(al.MAX_COMBAT_AUDIO_VOICES, 4, 32, DEFAULT_AUDIO_LIMITS.MAX_COMBAT_AUDIO_VOICES)
                ),
                MAX_AMBIENT_AUDIO_VOICES: Math.floor(
                  clampNum(al.MAX_AMBIENT_AUDIO_VOICES, 2, 16, DEFAULT_AUDIO_LIMITS.MAX_AMBIENT_AUDIO_VOICES)
                ),
                MAX_UI_AUDIO_VOICES: Math.floor(
                  clampNum(al.MAX_UI_AUDIO_VOICES, 2, 12, DEFAULT_AUDIO_LIMITS.MAX_UI_AUDIO_VOICES)
                ),
                AUDIO_DISTANCE_LIMIT: Math.floor(
                  clampNum(al.AUDIO_DISTANCE_LIMIT, 24, 180, DEFAULT_AUDIO_LIMITS.AUDIO_DISTANCE_LIMIT)
                ),
                AUDIO_UPDATE_INTERVAL: clampNum(
                  al.AUDIO_UPDATE_INTERVAL,
                  0.05,
                  0.5,
                  DEFAULT_AUDIO_LIMITS.AUDIO_UPDATE_INTERVAL
                ),
              },
            };
          })(),
          performanceProfile:
            sRaw.performanceProfile === 'auto' ||
            sRaw.performanceProfile === 'low' ||
            sRaw.performanceProfile === 'medium' ||
            sRaw.performanceProfile === 'high'
              ? sRaw.performanceProfile
              : 'auto',
          activeFormation:
            sRaw.activeFormation === 'follow' ||
            sRaw.activeFormation === 'defensive' ||
            sRaw.activeFormation === 'line' ||
            sRaw.activeFormation === 'column' ||
            sRaw.activeFormation === 'surround' ||
            sRaw.activeFormation === 'rear_guard'
              ? sRaw.activeFormation
              : 'follow',
          showPerfOverlay: typeof sRaw.showPerfOverlay === 'boolean' ? sRaw.showPerfOverlay : false,
        },
      };
    } catch {
      return fallback;
    }
  }

  static save(data: SaveData): void {
    try {
      const payload: SaveData = { ...data, version: SAVE_VERSION };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      window.localStorage.setItem('hamousa_local_save_updated_ms', String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }

  static resetRunOnly(prev: SaveData): SaveData {
    const fresh = createRunResetSaveData(prev);
    SaveManager.save(fresh);
    return fresh;
  }

  static reset(): SaveData {
    const fresh = createDefaultSaveData();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    SaveManager.save(fresh);
    return fresh;
  }

  static exportBackupJson(): string {
    const gameSave = SaveManager.load();
    let livesData: unknown = null;
    try {
      const rawLives = window.localStorage.getItem('hamoosa_game_data');
      if (rawLives) livesData = JSON.parse(rawLives);
    } catch {
      livesData = null;
    }
    return JSON.stringify(
      {
        app: 'hamousa-the-fighter',
        exportedAt: new Date().toISOString(),
        save: gameSave,
        lives: livesData,
      },
      null,
      2
    );
  }

  static importBackupJson(jsonText: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const savePayload = isRecord(parsed.save) ? parsed.save : parsed;
      if (!isRecord(savePayload)) {
        return { ok: false, error: 'invalid_format' };
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savePayload));
      if (isRecord(parsed.lives)) {
        const lives = clampNum(parsed.lives.lives, 0, 999, 4);
        const totalRecharge = clampNum(parsed.lives.totalRecharge, 0, 9999, 0);
        window.localStorage.setItem(
          'hamoosa_game_data',
          JSON.stringify({ lives, totalRecharge })
        );
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'invalid_json' };
    }
  }
}
