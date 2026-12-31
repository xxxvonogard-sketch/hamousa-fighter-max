import { DEFAULT_AUDIO_LIMITS, DEFAULT_AUDIO_SETTINGS } from './audio/types';
import type {
  AchievementDefinition,
  BuildingDefinition,
  BuildingId,
  DifficultyRingInfo,
  GameSettings,
  QuestDefinition,
  RealismLevel,
  RecruitableKind,
  RegionDefinition,
  RegionId,
  SaveData,
  UnitDefinition,
  UnitKind,
  UpgradeKey,
  WeaponDefinition,
  WeaponId,
} from './types';

export const SAVE_VERSION = 5;

export const REALISM_PRESETS: Record<
  RealismLevel,
  Pick<
    GameSettings,
    | 'quality'
    | 'realismLevel'
    | 'shadowQuality'
    | 'textureQuality'
    | 'lightingQuality'
    | 'effectsQuality'
    | 'detailDensity'
    | 'resolutionScale'
    | 'targetFps'
  >
> = {
  ultra_low: {
    quality: 'low',
    realismLevel: 'ultra_low',
    shadowQuality: 'off',
    textureQuality: 'low',
    lightingQuality: 'low',
    effectsQuality: 'low',
    detailDensity: 'low',
    resolutionScale: 0.6,
    targetFps: 30,
  },
  low: {
    quality: 'low',
    realismLevel: 'low',
    shadowQuality: 'off',
    textureQuality: 'low',
    lightingQuality: 'low',
    effectsQuality: 'low',
    detailDensity: 'low',
    resolutionScale: 0.75,
    targetFps: 30,
  },
  medium: {
    quality: 'medium',
    realismLevel: 'medium',
    shadowQuality: 'medium',
    textureQuality: 'medium',
    lightingQuality: 'medium',
    effectsQuality: 'medium',
    detailDensity: 'medium',
    resolutionScale: 1.0,
    targetFps: 60,
  },
  high: {
    quality: 'high',
    realismLevel: 'high',
    shadowQuality: 'high',
    textureQuality: 'high',
    lightingQuality: 'high',
    effectsQuality: 'high',
    detailDensity: 'high',
    resolutionScale: 1.15,
    targetFps: 60,
  },
  cinematic: {
    quality: 'high',
    realismLevel: 'cinematic',
    shadowQuality: 'ultra',
    textureQuality: 'ultra',
    lightingQuality: 'ultra',
    effectsQuality: 'ultra',
    detailDensity: 'ultra',
    resolutionScale: 1.35,
    targetFps: 120,
  },
};

export const ACHIEVEMENT_DEFS: AchievementDefinition[] = [
  {
    id: 'ach_first_blood',
    titleAr: 'صياد الأعداء',
    titleEn: 'Enemy Hunter',
    descAr: 'اهزم 15 عدواً أحمر في تاريخك',
    descEn: 'Defeat 15 red enemies lifetime',
    target: 15,
    metric: 'lifetime_kills',
    gemReward: 5,
  },
  {
    id: 'ach_warlord',
    titleAr: 'سيد المعارك',
    titleEn: 'Warlord',
    descAr: 'اهزم 60 عدواً أحمر في تاريخك',
    descEn: 'Defeat 60 red enemies lifetime',
    target: 60,
    metric: 'lifetime_kills',
    gemReward: 12,
  },
  {
    id: 'ach_conqueror',
    titleAr: 'فاتح المراكز',
    titleEn: 'Conqueror',
    descAr: 'احتل 4 مراكز أو قصور',
    descEn: 'Capture 4 centers or palaces',
    target: 4,
    metric: 'lifetime_captures',
    gemReward: 10,
  },
  {
    id: 'ach_great_wall',
    titleAr: 'باني السور العظيم',
    titleEn: 'Great Wall Builder',
    descAr: 'ابنِ سور الحماية الكبير حول المعسكر',
    descEn: 'Build the Grand Perimeter Wall',
    target: 1,
    metric: 'perimeter_wall',
    gemReward: 15,
  },
  {
    id: 'ach_commander',
    titleAr: 'قائد الجيوش',
    titleEn: 'Army Commander',
    descAr: 'جنّد 50 جندياً ومقاتلاً',
    descEn: 'Recruit 50 soldiers lifetime',
    target: 50,
    metric: 'lifetime_recruits',
    gemReward: 8,
  },
  {
    id: 'ach_royal_level',
    titleAr: 'الملك الأسطوري',
    titleEn: 'Legendary King',
    descAr: 'بلوغ الملك حموصة المستوى 5',
    descEn: 'Reach King Level 5',
    target: 5,
    metric: 'player_level',
    gemReward: 14,
  },
];

export const RECRUITABLE_KINDS: RecruitableKind[] = [
  'blue_regular',
  'blue_fast',
  'blue_guard',
  'blue_strong',
  'blue_captain',
  'blue_medic',
];

export const PERIMETER_WALL_COST = 350;
export const PERIMETER_WALL_REQUIRED_CENTERS = 4;
export const WINTER_GEAR_COST = 280;

export const UNIT_DEFS: Record<UnitKind, UnitDefinition> = {
  king: {
    kind: 'king',
    nameAr: 'الملك حموصة',
    nameEn: 'King Hamousa',
    team: 'player',
    maxHealth: 625, // Exact 5x regular soldier HP (125 * 5)
    damage: 85, // Exact 5x regular soldier damage (17 * 5)
    speed: 9.8,
    attackRange: 12.0,
    attackCooldown: 0.44,
    hasGun: true,
    coinCost: 0,
    woodCost: 0,
    stoneCost: 0,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 1.28,
    levelTag: 1,
  },
  blue_regular: {
    kind: 'blue_regular',
    nameAr: 'جندي أزرق',
    nameEn: 'Blue Gunner',
    team: 'player',
    maxHealth: 125,
    damage: 17,
    speed: 6.6,
    attackRange: 9.8,
    attackCooldown: 0.82,
    hasGun: true,
    coinCost: 40,
    woodCost: 10,
    stoneCost: 0,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 0.98,
    levelTag: 1,
  },
  blue_fast: {
    kind: 'blue_fast',
    nameAr: 'مقاتل سريع',
    nameEn: 'Swift Gunner',
    team: 'player',
    maxHealth: 110,
    damage: 19,
    speed: 8.6,
    attackRange: 9.2,
    attackCooldown: 0.6,
    hasGun: true,
    coinCost: 60,
    woodCost: 15,
    stoneCost: 5,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 0.95,
    levelTag: 2,
  },
  blue_guard: {
    kind: 'blue_guard',
    nameAr: 'حارس ملكي',
    nameEn: 'Royal Guard',
    team: 'player',
    maxHealth: 220,
    damage: 24,
    speed: 6.2,
    attackRange: 10.6,
    attackCooldown: 0.8,
    hasGun: true,
    coinCost: 80,
    woodCost: 15,
    stoneCost: 20,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 1.06,
    levelTag: 2,
  },
  blue_strong: {
    kind: 'blue_strong',
    nameAr: 'جندي ثقيل',
    nameEn: 'Heavy Trooper',
    team: 'player',
    maxHealth: 300,
    damage: 36,
    speed: 5.8,
    attackRange: 10.8,
    attackCooldown: 0.88,
    hasGun: true,
    coinCost: 110,
    woodCost: 20,
    stoneCost: 30,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 1.16,
    levelTag: 3,
  },
  blue_captain: {
    kind: 'blue_captain',
    nameAr: 'تابع الملك الذهبي',
    nameEn: 'Gold Follower',
    team: 'player',
    maxHealth: 380,
    damage: 45,
    speed: 7.1,
    attackRange: 12.2,
    attackCooldown: 0.7,
    hasGun: true,
    coinCost: 150,
    woodCost: 30,
    stoneCost: 40,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 1.24,
    levelTag: 4,
  },
  // Royal Medic: exactly 3x cost of blue_regular (40->120 coins, 10->30 wood), never attacks, heals King/allies via syringe!
  blue_medic: {
    kind: 'blue_medic',
    nameAr: 'المسعف الملكي',
    nameEn: 'Royal Medic',
    team: 'player',
    maxHealth: 195,
    damage: 0,
    speed: 7.2,
    attackRange: 2.8,
    attackCooldown: 2.4,
    hasGun: false,
    coinCost: 120,
    woodCost: 30,
    stoneCost: 0,
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    scale: 1.0,
    levelTag: 2,
  },
  // Base enemy strength; each sector scales from 50% (0.5x) -> 100% -> 150% -> 200% -> 250% -> 300% -> 350% -> 400%!
  red_soldier: {
    kind: 'red_soldier',
    nameAr: 'جندي أحمر',
    nameEn: 'Red Soldier',
    team: 'enemy',
    maxHealth: 95,
    damage: 11,
    speed: 4.5,
    attackRange: 8.5,
    attackCooldown: 1.05,
    hasGun: true,
    coinCost: 0,
    woodCost: 0,
    stoneCost: 0,
    coinReward: 34,
    woodReward: 10,
    stoneReward: 6,
    gemReward: 0,
    xpReward: 22,
    scale: 0.98,
    levelTag: 1,
  },
  red_giant: {
    kind: 'red_giant',
    nameAr: 'عملاق أحمر',
    nameEn: 'Red Giant',
    team: 'enemy',
    maxHealth: 285, // 3x red_soldier
    damage: 33, // 3x red_soldier
    speed: 3.4,
    attackRange: 9.8,
    attackCooldown: 1.3,
    hasGun: true,
    coinCost: 0,
    woodCost: 0,
    stoneCost: 0,
    coinReward: 115,
    woodReward: 28,
    stoneReward: 25,
    gemReward: 2,
    xpReward: 75,
    scale: 1.85,
    levelTag: 4,
  },
};

export const BUILDING_DEFS: Record<BuildingId, BuildingDefinition> = {
  castle: {
    id: 'castle',
    nameAr: 'القلعة الكبرى',
    nameEn: 'Grand Castle',
    shortDescAr: 'تكبر القلعة وترفع السعة وتعالج الملك',
    shortDescEn: 'Expands palace size, cap & heals King',
    baseCoinCost: 140,
    baseWoodCost: 45,
    baseStoneCost: 45,
    maxLevel: 6,
    position: { x: 0, z: -4.2 },
    radius: 3.3,
    baseHp: 1100,
  },
  walls: {
    id: 'walls',
    nameAr: 'الأسوار والحرس',
    nameEn: 'Walls & Guards',
    shortDescAr: 'تزيد ارتفاع الأسوار وتضيف رماة مسلحين فوقها',
    shortDescEn: 'Adds armed blue guards atop castle walls',
    baseCoinCost: 110,
    baseWoodCost: 30,
    baseStoneCost: 50,
    maxLevel: 5,
    position: { x: 3.8, z: 7.4 },
    radius: 1.6,
    baseHp: 600,
  },
  barracks: {
    id: 'barracks',
    nameAr: 'معسكر التجنيد',
    nameEn: 'Army Camp',
    shortDescAr: 'يرسل المساعدين ويخفض تكلفة الجنود',
    shortDescEn: 'Sends helpers & lowers troop cost',
    baseCoinCost: 110,
    baseWoodCost: 40,
    baseStoneCost: 25,
    maxLevel: 5,
    position: { x: -7.5, z: 1.2 },
    radius: 2.2,
    baseHp: 450,
  },
  mine: {
    id: 'mine',
    nameAr: 'منجم الذهب',
    nameEn: 'Gold Mine',
    shortDescAr: 'ينتج عملات ذهبية تلقائياً',
    shortDescEn: 'Generates gold coins over time',
    baseCoinCost: 100,
    baseWoodCost: 30,
    baseStoneCost: 35,
    maxLevel: 5,
    position: { x: 7.5, z: 1.2 },
    radius: 2.1,
    baseHp: 400,
  },
  warehouse: {
    id: 'warehouse',
    nameAr: 'مخزن الموارد',
    nameEn: 'Resource Store',
    shortDescAr: 'ينتج الخشب والحجر تلقائياً',
    shortDescEn: 'Generates wood & stone over time',
    baseCoinCost: 95,
    baseWoodCost: 30,
    baseStoneCost: 20,
    maxLevel: 5,
    position: { x: 7.2, z: -6.2 },
    radius: 2.1,
    baseHp: 400,
  },
  workshop: {
    id: 'workshop',
    nameAr: 'ورشة البناء',
    nameEn: 'Builder Workshop',
    shortDescAr: 'ترمم القلعة وتزيد الإنتاج',
    shortDescEn: 'Repairs castle & boosts harvest',
    baseCoinCost: 105,
    baseWoodCost: 40,
    baseStoneCost: 30,
    maxLevel: 5,
    position: { x: -7.2, z: -6.2 },
    radius: 2.0,
    baseHp: 380,
  },
  tower: {
    id: 'tower',
    nameAr: 'برج القناصة',
    nameEn: 'Sniper Tower',
    shortDescAr: 'يطلق طلقات ذهبية على الأعداء',
    shortDescEn: 'Fires golden shots at red enemies',
    baseCoinCost: 120,
    baseWoodCost: 30,
    baseStoneCost: 45,
    maxLevel: 5,
    position: { x: -3.6, z: 7.4 },
    radius: 1.5,
    baseHp: 500,
  },
};

/**
 * 8 Capturable Centers across an expansive open world!
 * Power tier progresses from 50% (halved!) up by +50% each center:
 * 50% -> 100% -> 150% -> 200% (Inner 4 around camp unlock Perimeter Wall!)
 * 250% -> 300% -> 350% -> 400% (Outer 4 Grand Palaces across the expanded map!)
 */
export const REGION_DEFS: Record<RegionId, RegionDefinition> = {
  1: {
    id: 1,
    nameAr: 'معسكر الملك حموصة',
    nameEn: 'King Hamousa Camp',
    descAr: 'العاصمة الملكية.',
    descEn: 'Your royal capital camp.',
    ring: 'capital',
    powerPercent: 50,
    isGrandPalace: false,
    center: { x: 0, z: 0 },
    captureRadius: 4,
    size: { w: 28, d: 26 },
    tintHex: '#4f7c46',
    enemySpawns: [],
    coinReward: 0,
    woodReward: 0,
    stoneReward: 0,
    gemReward: 0,
    xpReward: 0,
    armyBonus: 20,
  },
  2: {
    id: 2,
    nameAr: 'مركز الغابة الغربي',
    nameEn: 'West Forest Center',
    descAr: 'المركز الأول (قوة 50% — نصف القوة)',
    descEn: '1st center (50% power — halved)',
    ring: 'inner',
    powerPercent: 50,
    isGrandPalace: false,
    center: { x: -28, z: 20 },
    captureRadius: 5.8,
    size: { w: 20, d: 20 },
    tintHex: '#467c40',
    enemySpawns: [
      { kind: 'red_soldier', x: -26, z: 18 },
      { kind: 'red_soldier', x: -30, z: 21 },
    ],
    coinReward: 210,
    woodReward: 85,
    stoneReward: 55,
    gemReward: 2,
    xpReward: 100,
    armyBonus: 12,
  },
  3: {
    id: 3,
    nameAr: 'مركز الذهب الشرقي',
    nameEn: 'East Gold Center',
    descAr: 'المركز الثاني (قوة 100% — أقوى +50%)',
    descEn: '2nd center (100% power — +50%)',
    ring: 'inner',
    powerPercent: 100,
    isGrandPalace: false,
    center: { x: 28, z: 20 },
    captureRadius: 5.8,
    size: { w: 20, d: 20 },
    tintHex: '#6e8846',
    enemySpawns: [
      { kind: 'red_soldier', x: 26, z: 18 },
      { kind: 'red_soldier', x: 30, z: 19 },
      { kind: 'red_soldier', x: 28, z: 22 },
    ],
    coinReward: 290,
    woodReward: 90,
    stoneReward: 80,
    gemReward: 3,
    xpReward: 140,
    armyBonus: 14,
  },
  4: {
    id: 4,
    nameAr: 'مركز النهر الجنوبي',
    nameEn: 'South River Center',
    descAr: 'المركز الثالث (قوة 150% — أقوى +50%)',
    descEn: '3rd center (150% power — +50%)',
    ring: 'inner',
    powerPercent: 150,
    isGrandPalace: true,
    center: { x: 0, z: 38 },
    captureRadius: 6.2,
    size: { w: 22, d: 20 },
    tintHex: '#796848',
    enemySpawns: [
      { kind: 'red_soldier', x: -3.5, z: 35 },
      { kind: 'red_soldier', x: 3.5, z: 35 },
      { kind: 'red_giant', x: 0, z: 39 },
    ],
    coinReward: 380,
    woodReward: 110,
    stoneReward: 100,
    gemReward: 4,
    xpReward: 180,
    armyBonus: 16,
  },
  5: {
    id: 5,
    nameAr: 'مركز التلال الشمالي',
    nameEn: 'North Hills Center',
    descAr: 'المركز الرابع (قوة 200%) — يفتح سور الحماية!',
    descEn: '4th center (200%) — Unlocks Perimeter Wall!',
    ring: 'inner',
    powerPercent: 200,
    isGrandPalace: false,
    center: { x: 0, z: -34 },
    captureRadius: 6.2,
    size: { w: 22, d: 20 },
    tintHex: '#55735c',
    enemySpawns: [
      { kind: 'red_soldier', x: -4, z: -32 },
      { kind: 'red_soldier', x: 4, z: -32 },
      { kind: 'red_giant', x: 0, z: -36 },
    ],
    coinReward: 460,
    woodReward: 130,
    stoneReward: 130,
    gemReward: 5,
    xpReward: 230,
    armyBonus: 20,
  },
  6: {
    id: 6,
    nameAr: 'قصر الغرب الكبير',
    nameEn: 'West Grand Palace',
    descAr: 'قصر خارجي (قوة 250% — توسعة كبرى)',
    descEn: 'Outer palace (250% power)',
    ring: 'outer',
    powerPercent: 250,
    isGrandPalace: true,
    center: { x: -72, z: 22 },
    captureRadius: 7.2,
    size: { w: 28, d: 26 },
    tintHex: '#4f6e49',
    enemySpawns: [
      { kind: 'red_soldier', x: -69, z: 18 },
      { kind: 'red_soldier', x: -75, z: 18 },
      { kind: 'red_giant', x: -72, z: 25 },
    ],
    coinReward: 580,
    woodReward: 160,
    stoneReward: 150,
    gemReward: 6,
    xpReward: 290,
    armyBonus: 20,
  },
  7: {
    id: 7,
    nameAr: 'قصر الشرق الذهبي',
    nameEn: 'East Grand Palace',
    descAr: 'قصر خارجي (قوة 300% — غني بالذهب)',
    descEn: 'Outer palace (300% power)',
    ring: 'outer',
    powerPercent: 300,
    isGrandPalace: true,
    center: { x: 72, z: 22 },
    captureRadius: 7.2,
    size: { w: 28, d: 26 },
    tintHex: '#7e7d47',
    enemySpawns: [
      { kind: 'red_soldier', x: 69, z: 18 },
      { kind: 'red_soldier', x: 75, z: 18 },
      { kind: 'red_giant', x: 70, z: 25 },
      { kind: 'red_giant', x: 74, z: 25 },
    ],
    coinReward: 720,
    woodReward: 190,
    stoneReward: 190,
    gemReward: 7,
    xpReward: 340,
    armyBonus: 24,
  },
  8: {
    id: 8,
    nameAr: 'قصر الجنوب المحصّن',
    nameEn: 'South Fortress Palace',
    descAr: 'قصر خارجي (قوة 350% — معقل حربي)',
    descEn: 'Outer fortress (350% power)',
    ring: 'outer',
    powerPercent: 350,
    isGrandPalace: true,
    center: { x: 0, z: 86 },
    captureRadius: 7.8,
    size: { w: 30, d: 28 },
    tintHex: '#7c5848',
    enemySpawns: [
      { kind: 'red_soldier', x: -5, z: 81 },
      { kind: 'red_soldier', x: 5, z: 81 },
      { kind: 'red_giant', x: -3, z: 88 },
      { kind: 'red_giant', x: 3, z: 88 },
    ],
    coinReward: 900,
    woodReward: 240,
    stoneReward: 240,
    gemReward: 9,
    xpReward: 420,
    armyBonus: 28,
  },
  9: {
    id: 9,
    nameAr: 'الإمبراطورية الحمراء العظمى',
    nameEn: 'Grand Red Citadel',
    descAr: 'آخر معقل ضخم (قوة 400% — النصر الكامل)',
    descEn: 'Final citadel (400% power)',
    ring: 'outer',
    powerPercent: 400,
    isGrandPalace: true,
    center: { x: 0, z: -86 },
    captureRadius: 8.5,
    size: { w: 34, d: 30 },
    tintHex: '#6c3c3c',
    enemySpawns: [
      { kind: 'red_soldier', x: -6, z: -81 },
      { kind: 'red_soldier', x: 0, z: -80 },
      { kind: 'red_soldier', x: 6, z: -81 },
      { kind: 'red_giant', x: -4, z: -89 },
      { kind: 'red_giant', x: 4, z: -89 },
    ],
    coinReward: 1300,
    woodReward: 320,
    stoneReward: 320,
    gemReward: 14,
    xpReward: 600,
    armyBonus: 36,
  },
};

export const ALL_CAPTURABLE_REGIONS: RegionId[] = [2, 3, 4, 5, 6, 7, 8, 9];

export const UPGRADE_DEFS: Record<
  UpgradeKey,
  {
    nameAr: string;
    nameEn: string;
    descAr: string;
    descEn: string;
    baseCoins: number;
    baseWood: number;
    baseStone: number;
    maxLevel: number;
  }
> = {
  health: {
    nameAr: 'دروع الصحة',
    nameEn: 'Armor Health',
    descAr: '+20% صحة للملك والجيش',
    descEn: '+20% HP for King & army',
    baseCoins: 90,
    baseWood: 25,
    baseStone: 25,
    maxLevel: 6,
  },
  damage: {
    nameAr: 'قوة الأسلحة',
    nameEn: 'Gun Power',
    descAr: '+20% ضرر للمسدسات',
    descEn: '+20% pistol damage',
    baseCoins: 100,
    baseWood: 20,
    baseStone: 30,
    maxLevel: 6,
  },
  speed: {
    nameAr: 'سرعة الجري',
    nameEn: 'Sprint Speed',
    descAr: '+12% سرعة الملك والجيش',
    descEn: '+12% King & army speed',
    baseCoins: 85,
    baseWood: 30,
    baseStone: 15,
    maxLevel: 5,
  },
  capacity: {
    nameAr: 'سعة الجيش',
    nameEn: 'Army Capacity',
    descAr: '+12 مقعداً إضافياً للجيش',
    descEn: '+12 max army slots',
    baseCoins: 110,
    baseWood: 35,
    baseStone: 25,
    maxLevel: 8,
  },
};

export const WEAPON_IDS: WeaponId[] = [
  'wooden_sword',
  'iron_sword',
  'steel_sword',
  'royal_sword',
  'war_spear',
  'heavy_axe',
  'bow_arrows',
  'legendary_weapon',
];

export const WEAPON_DEFS: Record<WeaponId, WeaponDefinition> = {
  wooden_sword: {
    id: 'wooden_sword',
    nameAr: 'سيف خشبي',
    nameEn: 'Wooden Sword',
    descAr: 'السلاح الأساسي المجاني للجيش',
    descEn: 'Starter army weapon',
    coinCost: 0,
    woodCost: 0,
    stoneCost: 0,
    gemCost: 0,
    dmgBonusPct: 0,
    hpBonusPct: 0,
    rangeBonusPct: 0,
    speedBonusPct: 0,
    fireRateBonusPct: 0,
  },
  iron_sword: {
    id: 'iron_sword',
    nameAr: 'سيف حديدي',
    nameEn: 'Iron Sword',
    descAr: '+15% ضرر لجميع الجنود',
    descEn: '+15% army damage',
    coinCost: 120,
    woodCost: 30,
    stoneCost: 30,
    gemCost: 0,
    dmgBonusPct: 15,
    hpBonusPct: 0,
    rangeBonusPct: 0,
    speedBonusPct: 0,
    fireRateBonusPct: 0,
  },
  steel_sword: {
    id: 'steel_sword',
    nameAr: 'سيف فولاذي',
    nameEn: 'Steel Sword',
    descAr: '+32% ضرر · +5% سرعة',
    descEn: '+32% DMG · +5% speed',
    coinCost: 240,
    woodCost: 50,
    stoneCost: 65,
    gemCost: 0,
    dmgBonusPct: 32,
    hpBonusPct: 0,
    rangeBonusPct: 0,
    speedBonusPct: 5,
    fireRateBonusPct: 0,
  },
  royal_sword: {
    id: 'royal_sword',
    nameAr: 'سيف ملكي',
    nameEn: 'Royal Sword',
    descAr: '+55% ضرر · +8% صحة',
    descEn: '+55% DMG · +8% HP',
    coinCost: 420,
    woodCost: 70,
    stoneCost: 90,
    gemCost: 2,
    dmgBonusPct: 55,
    hpBonusPct: 8,
    rangeBonusPct: 0,
    speedBonusPct: 5,
    fireRateBonusPct: 0,
  },
  war_spear: {
    id: 'war_spear',
    nameAr: 'رمح حربي',
    nameEn: 'War Spear',
    descAr: '+65% ضرر · +20% مدى هجوم',
    descEn: '+65% DMG · +20% range',
    coinCost: 580,
    woodCost: 110,
    stoneCost: 110,
    gemCost: 3,
    dmgBonusPct: 65,
    hpBonusPct: 5,
    rangeBonusPct: 20,
    speedBonusPct: 5,
    fireRateBonusPct: 5,
  },
  heavy_axe: {
    id: 'heavy_axe',
    nameAr: 'فأس ثقيلة',
    nameEn: 'Heavy Axe',
    descAr: '+95% ضرر · +12% صحة',
    descEn: '+95% DMG · +12% HP',
    coinCost: 760,
    woodCost: 130,
    stoneCost: 150,
    gemCost: 4,
    dmgBonusPct: 95,
    hpBonusPct: 12,
    rangeBonusPct: 8,
    speedBonusPct: 0,
    fireRateBonusPct: 0,
  },
  bow_arrows: {
    id: 'bow_arrows',
    nameAr: 'قوس وسهام',
    nameEn: 'Bow & Arrows',
    descAr: '+105% ضرر · +45% مدى · +15% سرعة إطلاق',
    descEn: '+105% DMG · +45% range · +15% fire rate',
    coinCost: 980,
    woodCost: 190,
    stoneCost: 120,
    gemCost: 6,
    dmgBonusPct: 105,
    hpBonusPct: 5,
    rangeBonusPct: 45,
    speedBonusPct: 8,
    fireRateBonusPct: 15,
  },
  legendary_weapon: {
    id: 'legendary_weapon',
    nameAr: 'السلاح الأسطوري',
    nameEn: 'Legendary Weapon',
    descAr: '+160% ضرر · +25% صحة · +35% مدى · +22% سرعة إطلاق',
    descEn: '+160% DMG · +25% HP · +35% range · +22% fire rate',
    coinCost: 1500,
    woodCost: 260,
    stoneCost: 260,
    gemCost: 12,
    dmgBonusPct: 160,
    hpBonusPct: 25,
    rangeBonusPct: 35,
    speedBonusPct: 12,
    fireRateBonusPct: 22,
  },
};

export const CASTLE_REPAIR_COST = { coins: 40, wood: 25, stone: 25 };

export const QUEST_DEFS: QuestDefinition[] = [
  {
    id: 'q_coins_5',
    titleAr: 'جمع الكنوز',
    titleEn: 'Treasure Run',
    descAr: 'اجمع 5 عملات ذهبية من الطرق',
    descEn: 'Collect 5 gold coins',
    target: 5,
    metric: 'coins_collected',
    coinReward: 120,
    woodReward: 30,
    stoneReward: 20,
    gemReward: 2,
    xpReward: 50,
  },
  {
    id: 'q_recruit_20',
    titleAr: 'جيش العشرين',
    titleEn: 'Army of 20',
    descAr: 'اشترِ أو استدعِ 20 جندياً أزرق',
    descEn: 'Recruit 20 blue soldiers',
    target: 20,
    metric: 'recruits',
    coinReward: 220,
    woodReward: 50,
    stoneReward: 40,
    gemReward: 3,
    xpReward: 110,
  },
  {
    id: 'q_kill_5',
    titleAr: 'حرب المسدسات',
    titleEn: 'Pistol Clash',
    descAr: 'اهزم 5 من الأعداء الحمر',
    descEn: 'Defeat 5 red enemies',
    target: 5,
    metric: 'kills',
    coinReward: 160,
    woodReward: 40,
    stoneReward: 30,
    gemReward: 3,
    xpReward: 85,
  },
  {
    id: 'q_capture_1',
    titleAr: 'توسيع الخريطة',
    titleEn: 'Expand Map',
    descAr: 'احتل مركزاً لتكبير حدود الخريطة',
    descEn: 'Capture 1 center to grow map',
    target: 2,
    metric: 'regions',
    coinReward: 260,
    woodReward: 70,
    stoneReward: 60,
    gemReward: 4,
    xpReward: 150,
  },
  {
    id: 'q_capture_4',
    titleAr: 'فتح سور الحماية',
    titleEn: 'Unlock Camp Wall',
    descAr: 'احتل 4 مراكز حول المعسكر لشراء السور',
    descEn: 'Capture 4 centers around camp',
    target: 5,
    metric: 'regions',
    coinReward: 480,
    woodReward: 120,
    stoneReward: 120,
    gemReward: 6,
    xpReward: 280,
  },
  {
    id: 'q_waves_2',
    titleAr: 'إبادة العمالقة',
    titleEn: 'Giant Slayer',
    descAr: 'انتصر على موجتين من الحمر',
    descEn: 'Clear 2 red waves',
    target: 2,
    metric: 'waves',
    coinReward: 280,
    woodReward: 80,
    stoneReward: 70,
    gemReward: 5,
    xpReward: 180,
  },
];

export const CAMPAIGN_STAGES = [
  { start: 0, end: 30, titleAr: 'انطلاقة الملك', titleEn: 'Royal Launch', goalAr: 'اجرِ بالملك واشترِ حزمة +20 جندي', goalEn: 'Sprint & buy +20 troop pack' },
  { start: 30, end: 60, titleAr: 'تجميع الذهب', titleEn: 'Collect Gold', goalAr: 'اجمع الذهب وطوّر التوليد التلقائي', goalEn: 'Collect gold & upgrade auto-spawn' },
  { start: 60, end: 90, titleAr: 'المركز الأول (50%)', titleEn: 'First Center (50%)', goalAr: 'احتل مركز الغابة الغربي الأسهل', goalEn: 'Capture West Forest (50% power)' },
  { start: 90, end: 120, titleAr: 'توسعة الحدود', titleEn: 'Grow the Map', goalAr: 'كل مركز تحتله يكبّر الخريطة!', goalEn: 'Each capture expands playable map!' },
  { start: 120, end: 150, titleAr: 'المركز الثاني والثالث', titleEn: '100% & 150% Centers', goalAr: 'واجه مراكز أقوى بـ +50% كل مرة', goalEn: 'Face +50% stronger tiers each time' },
  { start: 150, end: 180, titleAr: 'المراكز الأربعة حول المعسكر', titleEn: '4 Camp Centers', goalAr: 'احتل 4 مراكز لفتح سور الحماية الكبير', goalEn: 'Take 4 centers to unlock Perimeter Wall' },
  { start: 180, end: 210, titleAr: 'شراء سور الحماية', titleEn: 'Buy Perimeter Wall', goalAr: 'ابنِ السور المحيط مع حراس مسلحين', goalEn: 'Build giant wall with armed guards' },
  { start: 210, end: 240, titleAr: 'القصور الخارجية الكبرى', titleEn: 'Outer Grand Palaces', goalAr: 'هاجم القصور البعيدة (250% - 400%)', goalEn: 'Storm outer palaces (250% - 400%)' },
  { start: 240, end: 251, titleAr: 'انتصار الإمبراطورية', titleEn: 'Empire Victory', goalAr: 'شاهد النتيجة وواصل اللعب بلا حدود', goalEn: 'Continue exploring the huge map' },
];

export const ROUND_DURATION_SEC = 251;

export const EXPLORE_CELL_SIZE = 12;
export const EXPLORE_REVEAL_RADIUS = 26;
export const GIANT_WORLD_HARD_CAP = 5000;

export const DIFFICULTY_RINGS: DifficultyRingInfo[] = [
  { index: 1, outerRadius: 50, powerPercent: 50, labelAr: 'سهل', labelEn: 'Easy', colorHex: '#22c55e' },
  { index: 2, outerRadius: 110, powerPercent: 100, labelAr: 'متوسط', labelEn: 'Medium', colorHex: '#eab308' },
  { index: 3, outerRadius: 190, powerPercent: 175, labelAr: 'صعب', labelEn: 'Hard', colorHex: '#f97316' },
  { index: 4, outerRadius: 300, powerPercent: 275, labelAr: 'صعب جداً', labelEn: 'Very Hard', colorHex: '#ef4444' },
  { index: 5, outerRadius: 450, powerPercent: 400, labelAr: 'خطير جداً', labelEn: 'Extreme', colorHex: '#a855f7' },
];

export function getDifficultyRingForDistance(dist: number): DifficultyRingInfo {
  for (const r of DIFFICULTY_RINGS) {
    if (dist <= r.outerRadius) return r;
  }
  const extraSteps = Math.floor((dist - 450) / 180) + 1;
  return {
    index: 5 + extraSteps,
    outerRadius: 450 + extraSteps * 180,
    powerPercent: 400 + extraSteps * 125,
    labelAr: `أسطوري ${extraSteps}`,
    labelEn: `Endless ${extraSteps}`,
    colorHex: '#ec4899',
  };
}

export function getStartingExploredCells(): string[] {
  const cells: string[] = [];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (Math.hypot(gx, gz) <= 3.3) {
        cells.push(`${gx},${gz}`);
      }
    }
  }
  return cells;
}

export interface DirectionalMapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Computes directional playable map bounds that expand strongly on the exact sides
 * of every captured/conquered region (plus exploration radius)!
 */
export function getDirectionalMapBounds(
  capturedRegions: RegionId[],
  exploredMaxDist = 0
): DirectionalMapBounds {
  const baseHalf = 56;
  const exploreHalf = exploredMaxDist > 0 ? Math.ceil(exploredMaxDist + 48) : baseHalf;
  const initial = Math.min(GIANT_WORLD_HARD_CAP, Math.max(baseHalf, exploreHalf));

  let minX = -initial;
  let maxX = initial;
  let minZ = -initial;
  let maxZ = initial;

  for (const rid of capturedRegions) {
    if (rid === 1) continue;
    const def = REGION_DEFS[rid];
    if (!def) continue;
    const cx = def.center.x;
    const cz = def.center.z;
    const bonus = def.isGrandPalace ? 68 : 42;
    if (cx < -10) minX = Math.max(-GIANT_WORLD_HARD_CAP, Math.min(minX, cx - bonus - 30));
    if (cx > 10) maxX = Math.min(GIANT_WORLD_HARD_CAP, Math.max(maxX, cx + bonus + 30));
    if (cz < -10) minZ = Math.max(-GIANT_WORLD_HARD_CAP, Math.min(minZ, cz - bonus - 30));
    if (cz > 10) maxZ = Math.min(GIANT_WORLD_HARD_CAP, Math.max(maxZ, cz + bonus + 30));
    // Also add generous push on the primary side of each captured palace!
    if (Math.abs(cx) >= Math.abs(cz)) {
      if (cx < 0) minX = Math.max(-GIANT_WORLD_HARD_CAP, minX - 18);
      else maxX = Math.min(GIANT_WORLD_HARD_CAP, maxX + 18);
    } else {
      if (cz < 0) minZ = Math.max(-GIANT_WORLD_HARD_CAP, minZ - 18);
      else maxZ = Math.min(GIANT_WORLD_HARD_CAP, maxZ + 18);
    }
  }

  return { minX, maxX, minZ, maxZ };
}

/** Dynamic playable map half-size synchronized with directional captured expansions! */
export function getMapHalfSize(capturedRegions: RegionId[], exploredMaxDist = 0): number {
  const b = getDirectionalMapBounds(capturedRegions, exploredMaxDist);
  return Math.min(GIANT_WORLD_HARD_CAP, Math.max(-b.minX, b.maxX, -b.minZ, b.maxZ));
}

/** Bulk +20 troops pack price increases by exactly +20% every purchase! */
export function getBulk20Cost(purchasesCount: number): number {
  return Math.round(220 * Math.pow(1.2, purchasesCount));
}

/** Rising exponential cost for +2 helpers/second upgrade (fixed 1s spawn rate) */
export function getAutoSpawnUpgradeCost(currentLevel: number): number {
  return Math.round(120 * Math.pow(1.9, currentLevel));
}

export function getAutoSpawnRatePerSec(level: number): number {
  // Always recruits at least +1 soldier every second, plus +2/sec per upgrade level!
  return 1 + level * 2;
}

export function getBuildingUpgradeCost(id: BuildingId, currentLevel: number) {
  const def = BUILDING_DEFS[id];
  const factor = Math.pow(1.5, currentLevel - 1);
  return {
    coins: Math.round(def.baseCoinCost * factor),
    wood: Math.round(def.baseWoodCost * factor),
    stone: Math.round(def.baseStoneCost * factor),
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number) {
  const def = UPGRADE_DEFS[key];
  const factor = Math.pow(1.48, currentLevel);
  return {
    coins: Math.round(def.baseCoins * factor),
    wood: Math.round(def.baseWood * factor),
    stone: Math.round(def.baseStone * factor),
  };
}

export function getRecruitCost(kind: RecruitableKind, barracksLevel: number) {
  const def = UNIT_DEFS[kind];
  const discount = Math.max(0.65, 1 - (barracksLevel - 1) * 0.08);
  return {
    coins: Math.round(def.coinCost * discount),
    wood: Math.round(def.woodCost * discount),
    stone: Math.round(def.stoneCost * discount),
  };
}

export function getArmyCapacity(
  castleLevel: number,
  capacityUpgrade: number,
  capturedRegions: RegionId[],
  bulk20Purchases = 0
): number {
  let cap = 40 + (castleLevel - 1) * 12 + capacityUpgrade * 12 + bulk20Purchases * 20;
  for (const r of capturedRegions) {
    if (r !== 1) cap += REGION_DEFS[r].armyBonus;
  }
  return cap;
}

export function getXpToNext(level: number): number {
  return 110 + (level - 1) * 80;
}

export function createDefaultSaveData(): SaveData {
  return {
    version: SAVE_VERSION,
    platformSelected: false,
    selectedPlatform: 'desktop',
    coins: 400,
    wood: 140,
    stone: 110,
    gems: 8,
    xp: 0,
    playerLevel: 1,
    autoSpawnLevel: 0,
    bulk20Purchases: 0,
    perimeterWallBought: false,
    winterGearBought: false,
    wallGarrisons: {
      inner: 2,
      north: 2,
      south: 2,
      east: 2,
      west: 2,
    },
    customFormation: [],
    capturedRegions: [1],
    buildings: {
      castle: 1,
      walls: 1,
      barracks: 1,
      mine: 1,
      warehouse: 1,
      workshop: 1,
      tower: 1,
    },
    upgrades: {
      health: 0,
      speed: 0,
      damage: 0,
      capacity: 0,
    },
    armyCounts: {
      blue_regular: 6,
      blue_fast: 1,
      blue_guard: 1,
      blue_strong: 0,
      blue_captain: 0,
      blue_medic: 0,
    },
    recruitStock: {
      blue_regular: 20,
      blue_fast: 20,
      blue_guard: 20,
      blue_strong: 20,
      blue_captain: 20,
      blue_medic: 20,
    },
    bulk20Stock: 20,
    lastStockRefillAt: Date.now(),
    unitRoles: {
      blue_regular: 'assist',
      blue_fast: 'assist',
      blue_guard: 'protect',
      blue_strong: 'assist',
      blue_captain: 'protect',
      blue_medic: 'protect',
    },
    claimedQuests: [],
    unlockedWeapons: ['wooden_sword'],
    equippedWeapon: 'wooden_sword',
    exploredCells: getStartingExploredCells(),
    achievements: [],
    lifetimeKills: 0,
    lifetimeCaptures: 0,
    lifetimeRecruits: 0,
    lifetimeWaves: 0,
    stats: {
      totalKills: 0,
      totalRecruits: 0,
      totalUpgrades: 0,
      coinsCollected: 0,
      wavesCleared: 0,
      roundEarnedCoins: 0,
      roundEarnedWood: 0,
      roundEarnedStone: 0,
    },
    settings: {
      sfxVolume: 0.65,
      musicVolume: 0.28,
      quality: 'high',
      realismLevel: 'high',
      shadowQuality: 'high',
      textureQuality: 'high',
      lightingQuality: 'high',
      effectsQuality: 'high',
      detailDensity: 'high',
      resolutionScale: 1.15,
      targetFps: 60,
      dayNightCycle: true,
      seasonMode: 'auto',
      winterRainMode: 'auto',
      cameraSensitivity: 1.0,
      language: 'ar',
      cameraFollowKing: true,
      minimapShape: 'circle',
      touchLayout: {
        joystickX: 3,
        joystickY: 16,
        cameraPadX: 3,
        cameraPadY: 16,
        scale: 1.0,
      },
      audioSettings: {
        ...DEFAULT_AUDIO_SETTINGS,
        volumes: { ...DEFAULT_AUDIO_SETTINGS.volumes },
        limits: { ...DEFAULT_AUDIO_LIMITS },
      },
    },
  };
}

/**
 * Resets ONLY the current campaign run while strictly preserving permanent account progress:
 * settings, platform selection, unlocked achievements, lifetime stats, and gems!
 */
export function createRunResetSaveData(prev: SaveData): SaveData {
  const fresh = createDefaultSaveData();
  return {
    ...fresh,
    platformSelected: prev.platformSelected,
    selectedPlatform: prev.selectedPlatform,
    gems: Math.max(fresh.gems, prev.gems),
    playerLevel: prev.playerLevel,
    xp: prev.xp,
    achievements: [...prev.achievements],
    lifetimeKills: prev.lifetimeKills,
    lifetimeCaptures: prev.lifetimeCaptures,
    lifetimeRecruits: prev.lifetimeRecruits,
    lifetimeWaves: prev.lifetimeWaves,
    unitRoles: { ...prev.unitRoles },
    settings: {
      ...prev.settings,
      touchLayout: { ...prev.settings.touchLayout },
    },
  };
}
