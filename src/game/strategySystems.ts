import { REGION_DEFS } from './data';
import type { RegionId, WallSideId } from './types';

// ==================== TYPES ====================

export type SpyRank = 'novice' | 'pro' | 'expert' | 'royal';
export type SpyMissionTarget = 'castle' | 'city' | 'tower' | 'camp' | 'road' | 'depot';
export type IntelConfidence = 'confirmed' | 'outdated' | 'unconfirmed';
export type SiegeEquipId =
  | 'ram'
  | 'catapult'
  | 'siege_tower'
  | 'ladders'
  | 'shields'
  | 'repair_kit'
  | 'supply_camp';
export type GateDir = 'north' | 'south' | 'east' | 'west';
export type CityStage = 1 | 2 | 3 | 4 | 5;
export type CityZoneFocus = 'balanced' | 'agriculture' | 'industry' | 'military';
export type CityDistrictType = 'residential' | 'commercial' | 'military';
export type CityGeography = 'forest' | 'mine' | 'farmland' | 'trade';

export interface StrategyResources {
  food: number;
  iron: number;
  weapons: number;
  materials: number;
}

export interface SpyAgent {
  id: string;
  rank: SpyRank;
  xp: number;
  level: number;
  status: 'idle' | 'mission' | 'captured';
  ransomCost: number;
  targetRegionId: RegionId | null;
  missionTarget: SpyMissionTarget;
  missionEndsAt: number; // elapsed strategy sec
}

export interface SpyReport {
  regionId: RegionId;
  confidence: IntelConfidence;
  gatheredAtSec: number;
  enemyCount: number;
  troopTypes: string;
  commanderPower: number;
  wallLevel: number;
  towersCount: number;
  gateGuards: number;
  foodStock: number;
  weaponDepot: string;
  weakGate: GateDir;
  reinforcementRoute: string;
  ambushReductionPct: number;
}

export interface SiegeState {
  regionId: RegionId;
  phase:
    | 'planning'
    | 'camp_ready'
    | 'breaching'
    | 'ready_to_storm'
    | 'captured';
  targetGate: GateDir;
  campEstablished: boolean;
  wallHp: number;
  wallMaxHp: number;
  gateHp: number;
  gateMaxHp: number;
  defenseLevel: number;
  supplyFood: number;
  supplyAmmo: number;
  convoyInTransitSec: number;
  convoyPendingFood: number;
  convoyPendingAmmo: number;
  siegeEfficiency: number; // 0.35 .. 1.5
  lastEnemyActionAr: string;
  lastEnemyActionEn: string;
}

export interface SettlementState {
  regionId: RegionId;
  stage: CityStage;
  geography: CityGeography;
  population: number;
  maxHousing: number;
  happiness: number; // 0..100
  security: number; // 0..100
  foodBalance: number;
  autoGrow: boolean;
  priority: CityZoneFocus;
  district: CityDistrictType;
  buildingsCount: number;
  blockedPlot: boolean;
  lastBuildNoteAr: string;
  lastBuildNoteEn: string;
}

export interface StrategyState {
  clockSec: number;
  resources: StrategyResources;
  spies: SpyAgent[];
  reports: Partial<Record<RegionId, SpyReport>>;
  siegeEquip: Record<SiegeEquipId, number>;
  sieges: Partial<Record<RegionId, SiegeState>>;
  settlements: Partial<Record<RegionId, SettlementState>>;
  showTips: boolean;
  activeTipAr: string | null;
  activeTipEn: string | null;
  stats: {
    spiesSent: number;
    spiesCaptured: number;
    convoysSent: number;
    convoysAmbushed: number;
    castlesBreached: number;
    citiesUpgraded: number;
  };
}

// ==================== DEFINITIONS ====================

export const SPY_RANK_DEFS: Record<
  SpyRank,
  {
    nameAr: string;
    nameEn: string;
    hireCost: number;
    missionCost: number;
    durationSec: number;
    baseSuccess: number;
    intelLabelAr: string;
    intelLabelEn: string;
  }
> = {
  novice: {
    nameAr: 'جاسوس مبتدئ',
    nameEn: 'Novice Spy',
    hireCost: 45,
    missionCost: 15,
    durationSec: 10,
    baseSuccess: 0.62,
    intelLabelAr: 'معلومات أساسية (عدد تقريبي)',
    intelLabelEn: 'Basic troop count',
  },
  pro: {
    nameAr: 'جاسوس محترف',
    nameEn: 'Pro Spy',
    hireCost: 95,
    missionCost: 28,
    durationSec: 12,
    baseSuccess: 0.75,
    intelLabelAr: 'أعداد + مواقع الدفاعات والأبراج',
    intelLabelEn: 'Troops + tower positions',
  },
  expert: {
    nameAr: 'جاسوس خبير',
    nameEn: 'Expert Spy',
    hireCost: 170,
    missionCost: 40,
    durationSec: 14,
    baseSuccess: 0.86,
    intelLabelAr: 'نقاط ضعف البوابات والموارد',
    intelLabelEn: 'Gate weaknesses & depots',
  },
  royal: {
    nameAr: 'جاسوس ملكي',
    nameEn: 'Royal Spy',
    hireCost: 290,
    missionCost: 55,
    durationSec: 16,
    baseSuccess: 0.94,
    intelLabelAr: 'تقرير استراتيجي كامل + تقليل كمائن القوافل',
    intelLabelEn: 'Full intel + ambush protection',
  },
};

export const SIEGE_EQUIP_IDS: SiegeEquipId[] = [
  'ram',
  'catapult',
  'siege_tower',
  'ladders',
  'shields',
  'repair_kit',
  'supply_camp',
];

export const SIEGE_EQUIP_DEFS: Record<
  SiegeEquipId,
  {
    nameAr: string;
    nameEn: string;
    descAr: string;
    descEn: string;
    coinCost: number;
    woodCost: number;
    ironCost: number;
    gateDmg: number;
    wallDmg: number;
    shieldBonus: number;
  }
> = {
  ram: {
    nameAr: 'كبش حربي',
    nameEn: 'Battering Ram',
    descAr: 'يحطم البوابات بسرعة مضاعفة',
    descEn: 'Heavy gate breaker',
    coinCost: 55,
    woodCost: 25,
    ironCost: 12,
    gateDmg: 48,
    wallDmg: 10,
    shieldBonus: 0,
  },
  catapult: {
    nameAr: 'منجنيق',
    nameEn: 'Catapult',
    descAr: 'يقصف الأسوار والأبراج من بعيد',
    descEn: 'Long-range wall bombardment',
    coinCost: 85,
    woodCost: 35,
    ironCost: 18,
    gateDmg: 16,
    wallDmg: 56,
    shieldBonus: 0,
  },
  siege_tower: {
    nameAr: 'برج حصار',
    nameEn: 'Siege Tower',
    descAr: 'يتجاوز الأسوار ويدعم الاقتحام',
    descEn: 'Bypasses enemy walls',
    coinCost: 110,
    woodCost: 45,
    ironCost: 20,
    gateDmg: 28,
    wallDmg: 32,
    shieldBonus: 0.15,
  },
  ladders: {
    nameAr: 'سلالم اقتحام',
    nameEn: 'Assault Ladders',
    descAr: 'رخيصة وسريعة لصعود الجدران',
    descEn: 'Fast wall scaling',
    coinCost: 30,
    woodCost: 18,
    ironCost: 4,
    gateDmg: 14,
    wallDmg: 18,
    shieldBonus: 0,
  },
  shields: {
    nameAr: 'دروع متحركة',
    nameEn: 'Mobile Shields',
    descAr: 'تحمي الجنود من سهام الأبراج',
    descEn: 'Reduces enemy arrow losses',
    coinCost: 40,
    woodCost: 15,
    ironCost: 12,
    gateDmg: 0,
    wallDmg: 0,
    shieldBonus: 0.25,
  },
  repair_kit: {
    nameAr: 'معدات إصلاح',
    nameEn: 'Repair Kit',
    descAr: 'ترمم بواباتك وقلاعك بسرعة',
    descEn: 'Repairs captured gates',
    coinCost: 35,
    woodCost: 20,
    ironCost: 8,
    gateDmg: 0,
    wallDmg: 0,
    shieldBonus: 0.1,
  },
  supply_camp: {
    nameAr: 'معسكر إمداد',
    nameEn: 'Supply Camp',
    descAr: 'يخفّض استهلاك الطعام والذخيرة',
    descEn: 'Boosts siege supply efficiency',
    coinCost: 65,
    woodCost: 30,
    ironCost: 10,
    gateDmg: 0,
    wallDmg: 0,
    shieldBonus: 0.2,
  },
};

export const CITY_STAGE_DEFS: Record<
  CityStage,
  {
    nameAr: string;
    nameEn: string;
    minPop: number;
    maxHousing: number;
    upgradeCoins: number;
    upgradeMaterials: number;
    upgradeIron: number;
    outputMult: number;
    descAr: string;
    descEn: string;
  }
> = {
  1: {
    nameAr: 'مستوطنة صغيرة',
    nameEn: 'Small Settlement',
    minPop: 10,
    maxHousing: 45,
    upgradeCoins: 0,
    upgradeMaterials: 0,
    upgradeIron: 0,
    outputMult: 1.0,
    descAr: 'مساكن بسيطة ومخزن وطرق ترابية',
    descEn: 'Basic huts, depot & dirt paths',
  },
  2: {
    nameAr: 'قرية',
    nameEn: 'Village',
    minPop: 35,
    maxHousing: 110,
    upgradeCoins: 90,
    upgradeMaterials: 35,
    upgradeIron: 10,
    outputMult: 1.6,
    descAr: 'مزارع وسوق صغير وورش عمل',
    descEn: 'Farms, small market & workshops',
  },
  3: {
    nameAr: 'بلدة',
    nameEn: 'Town',
    minPop: 85,
    maxHousing: 240,
    upgradeCoins: 180,
    upgradeMaterials: 75,
    upgradeIron: 35,
    outputMult: 2.4,
    descAr: 'أسواق كبيرة وورش أسلحة وأسوار وأبراج',
    descEn: 'Large markets, armory & walls',
  },
  4: {
    nameAr: 'مدينة',
    nameEn: 'City',
    minPop: 180,
    maxHousing: 480,
    upgradeCoins: 340,
    upgradeMaterials: 140,
    upgradeIron: 75,
    outputMult: 3.5,
    descAr: 'أحياء سكنية ومستشفى وشبكة طرق متقدمة',
    descEn: 'Districts, hospital & road network',
  },
  5: {
    nameAr: 'مدينة ملكية',
    nameEn: 'Royal City',
    minPop: 360,
    maxHousing: 900,
    upgradeCoins: 600,
    upgradeMaterials: 260,
    upgradeIron: 150,
    outputMult: 5.0,
    descAr: 'قصر وأسوار ضخمة ومصانع أسلحة متقدمة',
    descEn: 'Palace, grand walls & weapon foundries',
  },
};

export const GEOGRAPHY_LABEL: Record<CityGeography, { ar: string; en: string }> = {
  forest: { ar: 'غابة (خشب وفير)', en: 'Forest (Wood+)' },
  mine: { ar: 'مناجم (حديد وفير)', en: 'Mines (Iron+)' },
  farmland: { ar: 'زراعية (طعام وفير)', en: 'Farmland (Food+)' },
  trade: { ar: 'تجارية (ذهب وأسلحة)', en: 'Trade Hub (Gold+)' },
};

const REGION_GEOGRAPHY: Record<RegionId, CityGeography> = {
  1: 'trade',
  2: 'forest',
  3: 'farmland',
  4: 'mine',
  5: 'forest',
  6: 'mine',
  7: 'farmland',
  8: 'trade',
  9: 'mine',
};

const GATE_DIRS: GateDir[] = ['north', 'south', 'east', 'west'];

export function getGateLabel(g: GateDir | WallSideId, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    north: ['الشمالية', 'North'],
    south: ['الجنوبية', 'South'],
    east: ['الشرقية', 'East'],
    west: ['الغربية', 'West'],
    inner: ['الداخلية', 'Inner'],
  };
  const pair = map[g] ?? ['الشمالية', 'North'];
  return isAr ? pair[0] : pair[1];
}

function deterministicWeakGate(rid: RegionId): GateDir {
  return GATE_DIRS[(rid * 3 + 1) % 4];
}

export function createSettlementForRegion(rid: RegionId, initialStage: CityStage = 1): SettlementState {
  const def = CITY_STAGE_DEFS[initialStage];
  return {
    regionId: rid,
    stage: initialStage,
    geography: REGION_GEOGRAPHY[rid] ?? 'farmland',
    population: initialStage === 1 ? 18 : def.minPop + 20,
    maxHousing: def.maxHousing,
    happiness: 82,
    security: 75,
    foodBalance: 8,
    autoGrow: true,
    priority: rid === 1 ? 'balanced' : 'agriculture',
    district: rid === 1 ? 'commercial' : 'residential',
    buildingsCount: initialStage * 3 + 2,
    blockedPlot: false,
    lastBuildNoteAr: 'تم تأسيس المستوطنة وبدأت حركة السكان.',
    lastBuildNoteEn: 'Settlement established and citizens moving in.',
  };
}

export function createSiegeForRegion(rid: RegionId): SiegeState {
  const r = REGION_DEFS[rid];
  const power = Math.max(1, r.powerPercent / 50);
  const wallMax = Math.round(180 * power);
  const gateMax = Math.round(130 * power);
  return {
    regionId: rid,
    phase: 'planning',
    targetGate: 'south',
    campEstablished: false,
    wallHp: wallMax,
    wallMaxHp: wallMax,
    gateHp: gateMax,
    gateMaxHp: gateMax,
    defenseLevel: Math.min(8, Math.max(1, Math.round(power))),
    supplyFood: 90,
    supplyAmmo: 70,
    convoyInTransitSec: 0,
    convoyPendingFood: 0,
    convoyPendingAmmo: 0,
    siegeEfficiency: 1.0,
    lastEnemyActionAr: 'الحراسة تراقب المحيط.',
    lastEnemyActionEn: 'Garrison patrolling walls.',
  };
}

export function createDefaultStrategyState(capturedRegions: RegionId[]): StrategyState {
  const settlements: Partial<Record<RegionId, SettlementState>> = {};
  for (const rid of capturedRegions) {
    settlements[rid] = createSettlementForRegion(rid, rid === 1 ? 2 : 1);
  }
  if (!settlements[1]) {
    settlements[1] = createSettlementForRegion(1, 2);
  }
  return {
    clockSec: 0,
    resources: {
      food: 160,
      iron: 65,
      weapons: 35,
      materials: 80,
    },
    spies: [
      {
        id: 'spy_starter_1',
        rank: 'novice',
        xp: 0,
        level: 1,
        status: 'idle',
        ransomCost: 60,
        targetRegionId: null,
        missionTarget: 'castle',
        missionEndsAt: 0,
      },
    ],
    reports: {},
    siegeEquip: {
      ram: 1,
      catapult: 0,
      siege_tower: 0,
      ladders: 2,
      shields: 1,
      repair_kit: 1,
      supply_camp: 0,
    },
    sieges: {},
    settlements,
    showTips: true,
    activeTipAr:
      'أرسل جاسوساً أولاً لكشف البوابة الضعيفة، ثم جهز معدات الحصار واقترب بقوافل الإمداد لاحتلال القلعة وتحويلها إلى مدينة!',
    activeTipEn:
      'Send a spy first to spot the weak gate, prepare siege equipment and convoys, breach the castle, and watch it grow into a city!',
    stats: {
      spiesSent: 0,
      spiesCaptured: 0,
      convoysSent: 0,
      convoysAmbushed: 0,
      castlesBreached: 0,
      citiesUpgraded: 0,
    },
  };
}

export function sanitizeStrategyState(raw: unknown, capturedRegions: RegionId[]): StrategyState {
  const base = createDefaultStrategyState(capturedRegions);
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Partial<StrategyState>;
  const merged: StrategyState = {
    clockSec: typeof r.clockSec === 'number' && Number.isFinite(r.clockSec) ? Math.max(0, r.clockSec) : 0,
    resources: {
      food: Math.max(0, Math.floor(r.resources?.food ?? base.resources.food)),
      iron: Math.max(0, Math.floor(r.resources?.iron ?? base.resources.iron)),
      weapons: Math.max(0, Math.floor(r.resources?.weapons ?? base.resources.weapons)),
      materials: Math.max(0, Math.floor(r.resources?.materials ?? base.resources.materials)),
    },
    spies: Array.isArray(r.spies) && r.spies.length > 0 ? r.spies : base.spies,
    reports: r.reports && typeof r.reports === 'object' ? { ...r.reports } : {},
    siegeEquip: {
      ...base.siegeEquip,
      ...(r.siegeEquip && typeof r.siegeEquip === 'object' ? r.siegeEquip : {}),
    },
    sieges: r.sieges && typeof r.sieges === 'object' ? { ...r.sieges } : {},
    settlements:
      r.settlements && typeof r.settlements === 'object'
        ? { ...base.settlements, ...r.settlements }
        : base.settlements,
    showTips: typeof r.showTips === 'boolean' ? r.showTips : true,
    activeTipAr: r.activeTipAr ?? base.activeTipAr,
    activeTipEn: r.activeTipEn ?? base.activeTipEn,
    stats: {
      ...base.stats,
      ...(r.stats && typeof r.stats === 'object' ? r.stats : {}),
    },
  };
  for (const rid of capturedRegions) {
    if (!merged.settlements[rid]) {
      merged.settlements[rid] = createSettlementForRegion(rid, rid === 1 ? 2 : 1);
    }
  }
  return merged;
}

/**
 * Lightweight aggregate tick executed every ~3s (zero per-citizen GameObjects -> high FPS on weak devices!).
 * Returns resource deltas to add into main GameEngine coins/wood/stone + optional toast alert.
 */
export function tickStrategyAggregate(
  state: StrategyState,
  dtSec: number,
  capturedRegions: RegionId[],
  isAr: boolean
): {
  addCoins: number;
  addWood: number;
  addStone: number;
  notice?: { text: string; kind: 'info' | 'success' | 'warning' };
} {
  state.clockSec += dtSec;
  let addCoins = 0;
  let addWood = 0;
  let addStone = 0;
  let notice: { text: string; kind: 'info' | 'success' | 'warning' } | undefined;

  // 1) Resolve completed spy missions
  for (const spy of state.spies) {
    if (spy.status === 'mission' && spy.targetRegionId && state.clockSec >= spy.missionEndsAt) {
      const rankDef = SPY_RANK_DEFS[spy.rank];
      const region = REGION_DEFS[spy.targetRegionId];
      const defensePenalty = Math.min(0.32, (region.powerPercent / 400) * 0.25);
      const skillBonus = (spy.level - 1) * 0.04;
      const successChance = Math.max(0.25, Math.min(0.96, rankDef.baseSuccess + skillBonus - defensePenalty));
      const roll = Math.random();

      if (roll <= successChance) {
        spy.status = 'idle';
        spy.xp += 35;
        if (spy.xp >= spy.level * 100) spy.level++;
        const weakGate = deterministicWeakGate(spy.targetRegionId);
        const ambushRed =
          spy.rank === 'royal' ? 65 : spy.rank === 'expert' ? 45 : spy.rank === 'pro' ? 25 : 10;
        state.reports[spy.targetRegionId] = {
          regionId: spy.targetRegionId,
          confidence: 'confirmed',
          gatheredAtSec: state.clockSec,
          enemyCount: Math.max(4, Math.round(region.enemySpawns.length * (1.2 + region.powerPercent / 200))),
          troopTypes:
            spy.rank === 'novice'
              ? isAr ? 'جنود حمر (غير مفصّل)' : 'Red troops (basic)'
              : isAr ? 'جنود حمر + حرس أسوار + عمالقة' : 'Red troopers + wall guards + giants',
          commanderPower: Math.round(region.powerPercent),
          wallLevel: Math.max(1, Math.round(region.powerPercent / 60)),
          towersCount: Math.max(2, Math.round(region.powerPercent / 85) + 1),
          gateGuards: Math.max(2, Math.round(region.powerPercent / 75)),
          foodStock: Math.round(90 + region.powerPercent * 0.8),
          weaponDepot:
            spy.rank === 'novice'
              ? isAr ? 'مجهول' : 'Unknown'
              : isAr ? 'الزاوية الشرقية' : 'East Wing Depot',
          weakGate,
          reinforcementRoute:
            spy.rank === 'royal' || spy.rank === 'expert'
              ? isAr ? 'الطريق الجبلي الرئيسي' : 'Main Mountain Road'
              : isAr ? 'غير مؤكد' : 'Unconfirmed',
          ambushReductionPct: ambushRed,
        };
        notice = {
          text: isAr
            ? `نجح الجاسوس! نقطة ضعف ${region.nameAr}: البوابة ${getGateLabel(weakGate, true)} (+30% ضرر حصار).`
            : `Spy succeeded! ${region.nameEn} weak gate: ${getGateLabel(weakGate, false)} (+30% siege DMG).`,
          kind: 'success',
        };
      } else if (roll <= successChance + 0.22) {
        spy.status = 'idle';
        spy.xp += 12;
        notice = {
          text: isAr
            ? `كُشف الجاسوس قرب ${region.nameAr} لكنه هرب بنجاح دون تقرير كامل.`
            : `Spy spotted near ${region.nameEn} but escaped safely.`,
          kind: 'warning',
        };
      } else {
        spy.status = 'captured';
        spy.ransomCost = Math.round(55 + region.powerPercent * 0.45);
        state.stats.spiesCaptured++;
        notice = {
          text: isAr
            ? `تم أسر الجاسوس في ${region.nameAr}! ادفع الفدية (${spy.ransomCost}💰) لإنقاذه.`
            : `Spy captured at ${region.nameEn}! Pay ransom (${spy.ransomCost}💰) to rescue.`,
          kind: 'warning',
        };
      }
      spy.targetRegionId = null;
    }
  }

  // Mark old spy reports outdated after 120s
  for (const key of Object.keys(state.reports)) {
    const rid = Number(key) as RegionId;
    const rep = state.reports[rid];
    if (rep && rep.confidence === 'confirmed' && state.clockSec - rep.gatheredAtSec > 120) {
      rep.confidence = 'outdated';
    }
  }

  // 2) Aggregate settlement economy (food, iron, weapons, materials + gold/wood/stone)
  for (const rid of capturedRegions) {
    if (!state.settlements[rid]) {
      state.settlements[rid] = createSettlementForRegion(rid, rid === 1 ? 2 : 1);
    }
    const city = state.settlements[rid]!;
    const stDef = CITY_STAGE_DEFS[city.stage];
    const mult = stDef.outputMult * (0.55 + city.happiness / 200);
    const scale = dtSec / 3.0;

    // Food consumption vs geography-specialized production
    const foodProd =
      (city.geography === 'farmland' ? 14 : 6) *
      mult *
      (city.priority === 'agriculture' ? 1.45 : 1.0);
    const foodUse = Math.max(2, city.population * 0.08);
    city.foodBalance = Math.round((foodProd - foodUse) * 10) / 10;
    state.resources.food = Math.max(0, Math.round(state.resources.food + (foodProd - foodUse) * scale));

    const ironProd =
      (city.geography === 'mine' ? 7 : 2.5) *
      mult *
      (city.priority === 'industry' ? 1.4 : 1.0);
    const matProd =
      (city.geography === 'forest' ? 9 : 4) *
      mult *
      (city.priority === 'industry' ? 1.25 : 1.0);
    const weapProd =
      (city.priority === 'military' ? 3.5 : 1.2) * (city.stage >= 3 ? mult * 0.9 : mult * 0.4);

    state.resources.iron = Math.round(state.resources.iron + ironProd * scale);
    state.resources.materials = Math.round(state.resources.materials + matProd * scale);
    state.resources.weapons = Math.round(state.resources.weapons + weapProd * scale);

    addCoins += Math.round((city.geography === 'trade' ? 10 : 4) * mult * scale);
    addWood += Math.round((city.geography === 'forest' ? 7 : 2) * mult * scale);
    addStone += Math.round((city.geography === 'mine' ? 5 : 2) * mult * scale);

    // Happiness & population dynamics
    if (state.resources.food > 25 && city.security >= 55) {
      city.happiness = Math.min(100, city.happiness + 1.2 * scale);
      if (city.population < city.maxHousing) {
        city.population = Math.min(city.maxHousing, city.population + Math.max(1, Math.round(1.8 * mult * scale)));
      }
    } else if (state.resources.food <= 5) {
      city.happiness = Math.max(20, city.happiness - 2.5 * scale);
      if (city.population > 8) city.population -= 1;
    }

    // Automatic growth when enabled & enough materials/pop exist
    if (city.autoGrow && city.stage < 5) {
      const next = (city.stage + 1) as CityStage;
      const nd = CITY_STAGE_DEFS[next];
      if (
        city.population >= nd.minPop &&
        state.resources.materials >= nd.upgradeMaterials + 20 &&
        state.resources.iron >= nd.upgradeIron + 10
      ) {
        state.resources.materials -= nd.upgradeMaterials;
        state.resources.iron -= nd.upgradeIron;
        city.stage = next;
        city.maxHousing = nd.maxHousing;
        city.buildingsCount += 3;
        city.security = Math.min(100, city.security + 8);
        city.lastBuildNoteAr = `تطورت تلقائياً إلى ${nd.nameAr}!`;
        city.lastBuildNoteEn = `Auto-grew to ${nd.nameEn}!`;
        state.stats.citiesUpgraded++;
        notice = {
          text: isAr
            ? `${REGION_DEFS[rid].nameAr} تطورت تلقائياً إلى ${nd.nameAr}!`
            : `${REGION_DEFS[rid].nameEn} grew into a ${nd.nameEn}!`,
          kind: 'success',
        };
      }
    }
  }

  // 3) Advance active supply convoys & enemy counter-repairs in sieges
  for (const key of Object.keys(state.sieges)) {
    const rid = Number(key) as RegionId;
    const s = state.sieges[rid];
    if (!s || s.phase === 'captured') continue;

    if (s.convoyInTransitSec > 0) {
      s.convoyInTransitSec = Math.max(0, s.convoyInTransitSec - dtSec);
      if (s.convoyInTransitSec <= 0) {
        const rep = state.reports[rid];
        const ambushChance = Math.max(0.08, 0.35 - (rep?.ambushReductionPct ?? 0) / 100);
        if (Math.random() < ambushChance) {
          state.stats.convoysAmbushed++;
          s.supplyFood += Math.round(s.convoyPendingFood * 0.45);
          s.supplyAmmo += Math.round(s.convoyPendingAmmo * 0.45);
          notice = {
            text: isAr
              ? `تعرضت قافلة الإمداد لكمين قرب ${REGION_DEFS[rid].nameAr}! وصل 45% فقط.`
              : `Supply convoy ambushed near ${REGION_DEFS[rid].nameEn}! 45% arrived.`,
            kind: 'warning',
          };
        } else {
          s.supplyFood = Math.min(200, s.supplyFood + s.convoyPendingFood);
          s.supplyAmmo = Math.min(200, s.supplyAmmo + s.convoyPendingAmmo);
          notice = {
            text: isAr
              ? `وصلت قافلة الإمداد بنجاح إلى معسكر حصار ${REGION_DEFS[rid].nameAr}!`
              : `Supply convoy reached ${REGION_DEFS[rid].nameEn} siege camp!`,
            kind: 'success',
          };
        }
        s.convoyPendingFood = 0;
        s.convoyPendingAmmo = 0;
      }
    }

    // Active breach efficiency depends on food/ammo + supply camp
    if (s.phase === 'breaching') {
      const campBonus = state.siegeEquip.supply_camp > 0 ? 0.55 : 1.0;
      s.supplyFood = Math.max(0, s.supplyFood - 2.2 * campBonus * (dtSec / 3));
      s.supplyAmmo = Math.max(0, s.supplyAmmo - 1.8 * campBonus * (dtSec / 3));
      s.siegeEfficiency = s.supplyFood <= 5 ? 0.45 : s.supplyAmmo <= 5 ? 0.6 : 1.05;

      // Enemy repairs slowly if siege is starved
      if (s.supplyFood <= 5 && s.wallHp < s.wallMaxHp) {
        s.wallHp = Math.min(s.wallMaxHp, s.wallHp + 8);
        s.lastEnemyActionAr = 'العدو يرمم الأسوار بسبب نقص إمدادك!';
        s.lastEnemyActionEn = 'Enemy repairing walls while supplies are low!';
      }
    }
  }

  return { addCoins, addWood, addStone, notice };
}

export function getSiegeIntelBonus(state: StrategyState, rid: RegionId, gate: GateDir): number {
  const rep = state.reports[rid];
  if (!rep) return 1.0;
  if (rep.confidence === 'confirmed' && rep.weakGate === gate) return 1.3;
  if (rep.confidence === 'outdated' && rep.weakGate === gate) return 1.12;
  return 1.05;
}
