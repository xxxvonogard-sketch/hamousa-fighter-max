import { useState } from 'react';
import {
  Award,
  Castle,
  ChevronDown,
  ChevronUp,
  Coins,
  CornerUpLeft,
  Crown,
  Flag,
  Heart,
  Home,
  MapPin,
  Megaphone,
  Mountain,
  Pencil,
  ScrollText,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Trees,
  TrendingUp,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENT_DEFS,
  ALL_CAPTURABLE_REGIONS,
  BUILDING_DEFS,
  CASTLE_REPAIR_COST,
  getBuildingUpgradeCost,
  getRecruitCost,
  getUpgradeCost,
  PERIMETER_WALL_REQUIRED_CENTERS,
  QUEST_DEFS,
  RECRUITABLE_KINDS,
  REGION_DEFS,
  UNIT_DEFS,
  UPGRADE_DEFS,
  WEAPON_DEFS,
  WEAPON_IDS,
} from '../game/data';
import type {
  BuildingId,
  CommandMode,
  GameSnapshot,
  RecruitableKind,
  UnitRole,
  UpgradeKey,
  WeaponId,
} from '../game/types';

type TabId = 'orders' | 'recruit' | 'buildings' | 'regions' | 'upgrades' | 'quests' | 'achievements';

interface BottomDockProps {
  snap: GameSnapshot;
  onQuickCommand: (mode: CommandMode) => void;
  onSelectAll: () => void;
  onSelectKing: () => void;
  onHealKing: () => void;
  onRespawnKing: () => void;
  onReturnToBase: () => void;
  onCallArmy: () => void;
  onBuyBulk20: () => void;
  onUpgradeAutoSpawn: () => void;
  onBuyPerimeterWall: () => void;
  onRecruit: (kind: RecruitableKind) => void;
  onSetUnitRole: (kind: RecruitableKind, role: UnitRole) => void;
  onUpgradeBuilding: (id: BuildingId) => void;
  onUpgradeArmy: (key: UpgradeKey) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onRepairCastle: () => void;
  onClaimQuest: (questId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onSpawnWave: () => void;
  onOpenFormationDraw: () => void;
  onBuyWinterGear: () => void;
  onSummonMedic: () => void;
}

export function BottomDock({
  snap,
  onQuickCommand,
  onSelectAll,
  onSelectKing,
  onHealKing,
  onRespawnKing,
  onReturnToBase,
  onCallArmy,
  onBuyBulk20,
  onUpgradeAutoSpawn,
  onBuyPerimeterWall,
  onRecruit,
  onSetUnitRole,
  onUpgradeBuilding,
  onUpgradeArmy,
  onSelectWeapon,
  onRepairCastle,
  onClaimQuest,
  onClaimAchievement,
  onSpawnWave,
  onOpenFormationDraw,
  onBuyWinterGear,
  onSummonMedic,
}: BottomDockProps) {
  const isAr = snap.settings.language === 'ar';
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<TabId>('orders');

  const tabs: { id: TabId; labelAr: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'orders', labelAr: 'الأوامر', labelEn: 'Orders', icon: <Swords className="h-3.5 w-3.5" /> },
    { id: 'recruit', labelAr: 'الجيش والتوليد', labelEn: 'Army', icon: <UserPlus className="h-3.5 w-3.5" /> },
    { id: 'buildings', labelAr: 'المباني', labelEn: 'Build', icon: <Castle className="h-3.5 w-3.5" /> },
    { id: 'regions', labelAr: 'المراكز (8)', labelEn: 'Centers (8)', icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: 'upgrades', labelAr: 'التطوير', labelEn: 'Upgrade', icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: 'quests', labelAr: 'المهام', labelEn: 'Quests', icon: <ScrollText className="h-3.5 w-3.5" /> },
    { id: 'achievements', labelAr: 'الإنجازات', labelEn: 'Badges', icon: <Award className="h-3.5 w-3.5" /> },
  ];

  const getAchievementProgress = (metric: (typeof ACHIEVEMENT_DEFS)[number]['metric']): number => {
    switch (metric) {
      case 'lifetime_kills':
        return snap.lifetimeKills;
      case 'lifetime_captures':
        return snap.lifetimeCaptures;
      case 'lifetime_recruits':
        return snap.lifetimeRecruits;
      case 'perimeter_wall':
        return snap.perimeterWallBought ? 1 : 0;
      case 'player_level':
        return snap.playerLevel;
      case 'total_waves':
        return snap.lifetimeWaves;
    }
  };

  const getQuestProgress = (metric: (typeof QUEST_DEFS)[number]['metric']): number => {
    switch (metric) {
      case 'coins_collected':
        return snap.stats.coinsCollected;
      case 'recruits':
        return snap.stats.totalRecruits;
      case 'kills':
        return snap.stats.totalKills;
      case 'regions':
        return snap.capturedRegions.length;
      case 'upgrades':
        return snap.stats.totalUpgrades;
      case 'building_level':
        return Math.max(...Object.values(snap.buildings));
      case 'waves':
        return snap.stats.wavesCleared;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2.5 z-30 flex flex-col items-center px-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto flex items-center gap-1.5 rounded-t-xl border border-b-0 border-amber-400/30 bg-[#111720]/94 px-4 py-1 text-[11px] font-semibold text-amber-300 hover:bg-[#1a222e] cursor-pointer"
      >
        {open ? (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>{isAr ? 'إخفاء القيادة' : 'Hide Controls'}</span>
          </>
        ) : (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>{isAr ? 'إظهار القيادة' : 'Show Controls'}</span>
          </>
        )}
      </button>

      {open && (
        <div className="pointer-events-auto w-full max-w-[1000px] rounded-2xl border border-amber-400/30 bg-[#111720]/95 shadow-2xl">
          <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-slate-800 px-2 py-1.5 game-scroll">
            <div className="flex items-center gap-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    tab === t.id
                      ? 'bg-amber-500 text-[#11151b]'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span>{isAr ? t.labelAr : t.labelEn}</span>
                </button>
              ))}
            </div>
            <div className="hidden items-center gap-2 px-2 text-xs text-slate-400 md:flex whitespace-nowrap">
              <span className="text-slate-200">{snap.selectedLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {isAr ? 'حرس السور:' : 'Wall Guards:'}{' '}
                <strong className="text-blue-300">{snap.wallGuardsCount}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {isAr ? 'الأعداء:' : 'Enemies:'}{' '}
                <strong className="text-red-400">
                  {snap.enemyCount}
                  {snap.giantCount > 0 ? ` (${snap.giantCount} 👹)` : ''}
                </strong>
              </span>
            </div>
          </div>

          <div className="max-h-[168px] overflow-x-auto overflow-y-auto p-2.5 game-scroll">
            {tab === 'orders' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCallArmy}
                    disabled={snap.callArmyCooldown > 0}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      snap.callArmyCooldown > 0
                        ? 'border-slate-700 bg-slate-800/80 text-slate-400 cursor-not-allowed'
                        : 'border-blue-400/60 bg-blue-600 text-white hover:bg-blue-500'
                    }`}
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>
                      {snap.callArmyCooldown > 0
                        ? `${isAr ? 'طلب الجيش' : 'Call Army'} (${snap.callArmyCooldown}s)`
                        : isAr
                          ? 'طلب الجيش'
                          : 'Call Army'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onSelectKing}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>{isAr ? 'الملك' : 'King'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSelectAll}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Users className="h-3.5 w-3.5 text-blue-400" />
                    <span>{isAr ? 'تحديد الجيش' : 'Select Army'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCommand('attack')}
                    className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>{isAr ? 'هجوم' : 'Attack'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCommand('follow')}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/35 bg-[#1a222e] px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>{isAr ? 'اتبع الملك' : 'Follow King'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCommand('gather')}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="h-3.5 w-3.5 text-amber-300" />
                    <span>{isAr ? 'تجمع' : 'Gather'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCommand('defend')}
                    className="flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1.5 text-xs font-bold text-blue-300 hover:bg-blue-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{isAr ? 'دفاع' : 'Defend'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCommand('retreat')}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <CornerUpLeft className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تراجع' : 'Retreat'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenFormationDraw}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{isAr ? 'رسم التشكيل' : 'Formation'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpgradeArmy('damage')}
                    className="flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تطوير الأسلحة' : 'Weapons+'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBuyWinterGear}
                    disabled={snap.winterGearBought}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                      snap.winterGearBought
                        ? 'border-sky-400/50 bg-sky-900/35 text-sky-200 cursor-default'
                        : 'border-sky-400/60 bg-sky-600/20 text-sky-200 hover:bg-sky-600/35 cursor-pointer'
                    }`}
                  >
                    <Snowflake className="h-3.5 w-3.5" />
                    <span>
                      {snap.winterGearBought
                        ? isAr
                          ? 'ملابس شتوية ✓'
                          : 'Winter ✓'
                        : isAr
                          ? `ملابس شتوية (${snap.winterGearCost}💰)`
                          : `Winter (${snap.winterGearCost})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onSummonMedic}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400/60 bg-emerald-600/25 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-600/40 cursor-pointer whitespace-nowrap"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    <span>{isAr ? `طلب الطبيب (${snap.medicCount})` : `Medic (${snap.medicCount})`}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onReturnToBase}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-600/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-600/35 cursor-pointer whitespace-nowrap"
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>{isAr ? 'القاعدة وتعافي' : 'Base & Heal'}</span>
                  </button>
                  {snap.kingAlive ? (
                    <button
                      type="button"
                      onClick={onHealKing}
                      className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span>
                        {snap.kingHealCooldown > 0
                          ? `${snap.kingHealCooldown}s`
                          : isAr
                            ? 'علاج'
                            : 'Heal'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onRespawnKing}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-[#11151b] cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'إحياء الملك (60)' : 'Revive King (60)'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSpawnWave}
                    className="rounded-lg bg-red-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
                  >
                    {snap.waveActive
                      ? isAr
                        ? `موجة ${snap.waveNumber}`
                        : `Wave ${snap.waveNumber}`
                      : isAr
                        ? `موجة (${snap.waveCountdown}ث)`
                        : `Wave (${snap.waveCountdown}s)`}
                  </button>
                </div>
              </div>
            )}

            {tab === 'recruit' && (
              <div className="space-y-2">
                {/* 20-Minute Automatic Stock Refill Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3 py-1.5 text-[11px]">
                  <span className="font-bold text-emerald-200">
                    {isAr
                      ? 'كل 20 دقيقة يُضاف +20 جندي إلى خانة الشراء لكل الفئات والأشخاص!'
                      : 'Every 20 min: +20 stock added to ALL recruitable categories!'}
                  </span>
                  <span className="rounded bg-black/45 px-2 py-0.5 font-mono font-bold text-amber-300 tabular-nums">
                    {isAr ? 'الدفعة القادمة:' : 'Next refill:'}{' '}
                    {String(Math.floor(snap.nextStockRefillSec / 60)).padStart(2, '0')}:
                    {String(snap.nextStockRefillSec % 60).padStart(2, '0')}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {/* Bulk +20 Purchase Card (+20% price rise each purchase!) */}
                  <button
                    type="button"
                    onClick={onBuyBulk20}
                    disabled={snap.coins < snap.bulk20NextCost || snap.bulk20Stock <= 0}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-right transition-colors cursor-pointer ${
                      snap.coins >= snap.bulk20NextCost && snap.bulk20Stock > 0
                        ? 'border-blue-400/60 bg-blue-950/60 hover:bg-blue-900/60'
                        : 'border-slate-800 bg-[#151b24] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-blue-200">
                        <Users className="h-4 w-4 text-blue-400" />
                        <span>
                          {isAr ? 'شراء +20 جندي أزرق دفعة واحدة' : 'Buy +20 Blue Soldiers Pack'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-300">
                        {isAr
                          ? `المتاح: ${snap.bulk20Stock} · السعر +20% بكل شراء (${snap.bulk20Purchases})`
                          : `Stock: ${snap.bulk20Stock} · +20% price each buy (${snap.bulk20Purchases})`}
                      </div>
                    </div>
                    <span className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-[#11151b] tabular-nums whitespace-nowrap">
                      {snap.bulk20NextCost} 💰
                    </span>
                  </button>

                  {/* Auto-Spawn Per Second Upgrade Card (+2 -> +4 -> +6 -> +8 / sec) */}
                  <button
                    type="button"
                    onClick={onUpgradeAutoSpawn}
                    disabled={snap.coins < snap.autoSpawnNextCost}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-right transition-colors cursor-pointer ${
                      snap.coins >= snap.autoSpawnNextCost
                        ? 'border-amber-400/60 bg-amber-950/40 hover:bg-amber-900/40'
                        : 'border-slate-800 bg-[#151b24] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                        <Zap className="h-4 w-4 text-amber-400" />
                        <span>
                          {isAr
                            ? `توليد تلقائي كل ثانية: +${snap.autoSpawnPerSec}/ث ← +${snap.autoSpawnPerSec + 2}/ث`
                            : `Auto-Spawn/sec: +${snap.autoSpawnPerSec}/s → +${snap.autoSpawnPerSec + 2}/s`}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-300">
                        {isAr
                          ? 'السرعة ثابتة (كل 1 ثانية) ويزداد العدد مع الترقية'
                          : 'Fixed 1s interval, adds +2 helpers per level'}
                      </div>
                    </div>
                    <span className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-[#11151b] tabular-nums whitespace-nowrap">
                      {snap.autoSpawnNextCost} 💰
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {RECRUITABLE_KINDS.map((kind) => {
                    const def = UNIT_DEFS[kind];
                    const isMedic = kind === 'blue_medic';
                    const role = snap.unitRoles[kind] ?? 'assist';
                    const cost = getRecruitCost(kind, snap.buildings.barracks);
                    const stock = snap.recruitStock[kind] ?? 0;
                    const canAfford =
                      stock > 0 &&
                      snap.coins >= cost.coins &&
                      snap.wood >= cost.wood &&
                      snap.stone >= cost.stone;
                    return (
                      <div
                        key={kind}
                        className={`flex flex-col justify-between rounded-xl border p-2 text-right transition-colors ${
                          isMedic
                            ? 'border-emerald-500/50 bg-[#0d221c]'
                            : 'border-slate-700 bg-[#1a222e]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onRecruit(kind)}
                          disabled={!canAfford}
                          className={`text-right w-full ${
                            canAfford ? 'cursor-pointer hover:opacity-90' : 'opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className={`text-xs font-bold truncate ${isMedic ? 'text-emerald-200' : 'text-white'}`}>
                              {isAr ? def.nameAr : def.nameEn}
                            </span>
                            <span className={`text-[11px] font-mono tabular-nums ${isMedic ? 'text-emerald-300' : 'text-blue-300'}`}>
                              ×{snap.unitCounts[kind]}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between text-[9.5px] font-bold">
                            <span className={stock > 0 ? 'text-emerald-300' : 'text-rose-400'}>
                              {isAr ? `متاح: ${stock}` : `Stock: ${stock}`}
                            </span>
                            <span className="text-slate-400 tabular-nums">
                              {isMedic ? (isAr ? 'إحياء أبدي' : '∞ Revive') : `ATK ${def.damage}`}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                            {isMedic
                              ? isAr
                                ? `HP ${def.maxHealth} · إحياء أبدي`
                                : `HP ${def.maxHealth} · ∞ Revive`
                              : `HP ${def.maxHealth} · ATK ${def.damage}`}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold tabular-nums text-amber-300">
                            <span className="flex items-center gap-0.5">
                              <Coins className="h-2.5 w-2.5" />
                              {cost.coins}
                            </span>
                            <span className="flex items-center gap-0.5 text-amber-500">
                              <Trees className="h-2.5 w-2.5" />
                              {cost.wood}
                            </span>
                            <span className="flex items-center gap-0.5 text-slate-300">
                              <Mountain className="h-2.5 w-2.5" />
                              {cost.stone}
                            </span>
                          </div>
                        </button>

                        {/* Role assignment: Base / Assist / Protect */}
                        <div className="mt-1.5 grid grid-cols-3 gap-0.5 border-t border-slate-700/70 pt-1 text-[9.5px] font-bold">
                          {(
                            [
                              { id: 'base', ar: 'قاعدة', en: 'Base' },
                              { id: 'assist', ar: 'مساعدة', en: 'Help' },
                              { id: 'protect', ar: 'حماية', en: 'Guard' },
                            ] as { id: UnitRole; ar: string; en: string }[]
                          ).map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => onSetUnitRole(kind, r.id)}
                              className={`rounded py-0.5 cursor-pointer transition-colors ${
                                role === r.id
                                  ? r.id === 'base'
                                    ? 'bg-sky-500 text-[#0c1118]'
                                    : r.id === 'protect'
                                      ? 'bg-emerald-500 text-[#0c1118]'
                                      : 'bg-amber-400 text-[#0c1118]'
                                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
                              }`}
                            >
                              {isAr ? r.ar : r.en}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'buildings' && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {(Object.keys(BUILDING_DEFS) as BuildingId[]).map((id) => {
                  const def = BUILDING_DEFS[id];
                  const lvl = snap.buildings[id];
                  const isMax = lvl >= def.maxLevel;
                  const cost = getBuildingUpgradeCost(id, lvl);
                  const canAfford =
                    !isMax &&
                    snap.coins >= cost.coins &&
                    snap.wood >= cost.wood &&
                    snap.stone >= cost.stone;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpgradeBuilding(id)}
                      disabled={!canAfford}
                      className={`flex flex-col justify-between rounded-xl border p-2 text-right cursor-pointer ${
                        canAfford
                          ? 'border-slate-700 bg-[#1a222e] hover:border-amber-400'
                          : 'border-slate-800 bg-[#151b24] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-white truncate">
                          {isAr ? def.nameAr : def.nameEn}
                        </span>
                        <span className="text-[10px] font-mono text-amber-300">
                          {isAr ? `م${lvl}` : `L${lvl}`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[9.5px] leading-snug text-slate-400">
                        {isAr ? def.shortDescAr : def.shortDescEn}
                      </p>
                      <div className="mt-1 text-[10px] font-semibold tabular-nums text-amber-300">
                        {isMax
                          ? isAr
                            ? 'أقصى مستوى'
                            : 'Max'
                          : `${cost.coins}💰 ${cost.wood}🪵 ${cost.stone}🪨`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'regions' && (
              <div className="space-y-2">
                {/* 4-Zone Camp Perimeter Wall Unlock Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    snap.perimeterWallBought
                      ? 'border-blue-400/50 bg-blue-950/40'
                      : snap.perimeterWallUnlocked
                        ? 'border-amber-400/70 bg-amber-950/40'
                        : 'border-slate-700 bg-[#1a222e]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-amber-300 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {isAr ? 'سور الحماية الكبير حول المعسكر (مع حرس مسلحين)' : 'Grand Camp Perimeter Wall (Armed Guards)'}
                      </div>
                      <div className="text-[10px] text-slate-300">
                        {snap.perimeterWallBought
                          ? isAr
                            ? 'تم البناء! حرس السور يحمون كل البوابات الأربع تلقائياً.'
                            : 'Built! Armed guards protect all 4 gates.'
                          : isAr
                            ? `تقدم الفتح: ${Math.min(PERIMETER_WALL_REQUIRED_CENTERS, snap.capturedCentersCount)}/${PERIMETER_WALL_REQUIRED_CENTERS} مراكز حول المعسكر`
                            : `Unlock progress: ${Math.min(PERIMETER_WALL_REQUIRED_CENTERS, snap.capturedCentersCount)}/${PERIMETER_WALL_REQUIRED_CENTERS} camp centers`}
                      </div>
                    </div>
                  </div>
                  {!snap.perimeterWallBought && (
                    <button
                      type="button"
                      disabled={!snap.perimeterWallUnlocked || snap.coins < snap.perimeterWallCost}
                      onClick={onBuyPerimeterWall}
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                        snap.perimeterWallUnlocked && snap.coins >= snap.perimeterWallCost
                          ? 'bg-amber-500 text-[#11151b] hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {snap.perimeterWallUnlocked
                        ? `${isAr ? 'شراء السور' : 'Buy Wall'} (${snap.perimeterWallCost}💰)`
                        : `${snap.capturedCentersCount}/${PERIMETER_WALL_REQUIRED_CENTERS}`}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ALL_CAPTURABLE_REGIONS.map((rid) => {
                    const def = REGION_DEFS[rid];
                    const rp = snap.regionProgress.find((r) => r.id === rid);
                    const captured = rp?.captured ?? false;
                    const pct = Math.round((rp?.progress ?? 0) * 100);
                    return (
                      <div
                        key={rid}
                        className={`rounded-xl border p-2 ${
                          captured
                            ? 'border-blue-400/50 bg-blue-950/35'
                            : 'border-slate-700 bg-[#1a222e]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-white truncate">
                            {isAr ? def.nameAr : def.nameEn}
                          </span>
                          <span className="rounded bg-black/50 px-1 text-[9.5px] font-bold text-amber-300 tabular-nums whitespace-nowrap">
                            {def.powerPercent}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-[9.5px] text-slate-400 truncate">
                          {captured
                            ? isAr
                              ? 'تحت سيطرتك ✓'
                              : 'Captured ✓'
                            : isAr
                              ? def.descAr
                              : def.descEn}
                        </p>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-all ${
                              captured ? 'bg-blue-400' : 'bg-amber-400'
                            }`}
                            style={{ width: `${captured ? 100 : pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'upgrades' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['health', 'damage', 'speed', 'capacity'] as UpgradeKey[]).map((key) => {
                    const def = UPGRADE_DEFS[key];
                    const lvl = snap.upgrades[key];
                    const isMax = lvl >= def.maxLevel;
                    const cost = getUpgradeCost(key, lvl);
                    const canAfford =
                      !isMax &&
                      snap.coins >= cost.coins &&
                      snap.wood >= cost.wood &&
                      snap.stone >= cost.stone;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpgradeArmy(key)}
                        disabled={!canAfford}
                        className={`flex flex-col justify-between rounded-xl border p-2 text-right cursor-pointer ${
                          canAfford
                            ? 'border-slate-700 bg-[#1a222e] hover:border-amber-400'
                            : 'border-slate-800 bg-[#151b24] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">
                            {isAr ? def.nameAr : def.nameEn}
                          </span>
                          <span className="font-mono text-[10px] text-amber-300">
                            {lvl}/{def.maxLevel}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {isAr ? def.descAr : def.descEn}
                        </div>
                        <div className="mt-1 text-[10px] font-semibold tabular-nums text-amber-300">
                          {isMax
                            ? isAr
                              ? 'مكتمل'
                              : 'Max'
                            : `${cost.coins}💰 ${cost.wood}🪵 ${cost.stone}🪨`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Castle & Wall Repair + Major Invasion Status */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-[#0e1f19] px-3 py-2 text-[11px]">
                  <div className="text-emerald-200 font-semibold">
                    {isAr
                      ? `صحة القلعة والأسوار: ${snap.castleHp}/${snap.castleMaxHp} · الغزو الكبير بعد ${Math.floor(snap.nextMajorInvasionSec / 60)}د${snap.pendingWaveEnemies > 0 ? ` · متبقي في الموجة: ${snap.pendingWaveEnemies}` : ''}`
                      : `Castle & Walls: ${snap.castleHp}/${snap.castleMaxHp} · Invasion in ${Math.floor(snap.nextMajorInvasionSec / 60)}m`}
                  </div>
                  <button
                    type="button"
                    disabled={
                      snap.castleHp >= snap.castleMaxHp ||
                      snap.coins < CASTLE_REPAIR_COST.coins ||
                      snap.wood < CASTLE_REPAIR_COST.wood ||
                      snap.stone < CASTLE_REPAIR_COST.stone
                    }
                    onClick={onRepairCastle}
                    className={`rounded-lg px-3 py-1 text-[10px] font-extrabold cursor-pointer ${
                      snap.castleHp < snap.castleMaxHp &&
                      snap.coins >= CASTLE_REPAIR_COST.coins &&
                      snap.wood >= CASTLE_REPAIR_COST.wood &&
                      snap.stone >= CASTLE_REPAIR_COST.stone
                        ? 'bg-emerald-500 text-[#0c1411] hover:bg-emerald-400'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isAr
                      ? `إصلاح +35% (${CASTLE_REPAIR_COST.coins}💰 ${CASTLE_REPAIR_COST.wood}🪵 ${CASTLE_REPAIR_COST.stone}🪨)`
                      : `Repair +35% (${CASTLE_REPAIR_COST.coins}💰 ${CASTLE_REPAIR_COST.wood}🪵 ${CASTLE_REPAIR_COST.stone}🪨)`}
                  </button>
                </div>

                {/* 8 Shared Army Weapon Classes Arsenal */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Swords className="h-3.5 w-3.5" />
                      {isAr ? 'ترسانة الأسلحة المشتركة للجيش (8 فئات)' : 'Shared Army Weapon Arsenal (8 Classes)'}
                    </span>
                    <span className="text-[10px] text-emerald-300">
                      {isAr
                        ? `المجهّز: ${WEAPON_DEFS[snap.equippedWeapon].nameAr}`
                        : `Equipped: ${WEAPON_DEFS[snap.equippedWeapon].nameEn}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {WEAPON_IDS.map((wid) => {
                      const w = WEAPON_DEFS[wid];
                      const unlocked = snap.unlockedWeapons.includes(wid);
                      const equipped = snap.equippedWeapon === wid;
                      const affordable =
                        snap.coins >= w.coinCost &&
                        snap.wood >= w.woodCost &&
                        snap.stone >= w.stoneCost &&
                        snap.gems >= w.gemCost;
                      return (
                        <button
                          key={wid}
                          type="button"
                          onClick={() => onSelectWeapon(wid)}
                          disabled={!unlocked && !affordable}
                          className={`flex flex-col justify-between rounded-xl border p-2 text-right cursor-pointer ${
                            equipped
                              ? 'border-amber-400 bg-amber-500/20'
                              : unlocked
                                ? 'border-emerald-400/45 bg-[#12201b] hover:border-amber-400'
                                : affordable
                                  ? 'border-slate-700 bg-[#1a222e] hover:border-amber-400'
                                  : 'border-slate-800 bg-[#151b24] opacity-65 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-white truncate">
                              {isAr ? w.nameAr : w.nameEn}
                            </span>
                            {equipped && (
                              <span className="shrink-0 rounded bg-amber-400 px-1 py-0.2 text-[9px] font-extrabold text-[#11151b]">
                                {isAr ? 'مجهز' : 'ON'}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10px] leading-snug text-slate-300">
                            {isAr ? w.descAr : w.descEn}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold tabular-nums text-amber-300">
                            {equipped
                              ? isAr
                                ? 'مُفعّل على الجيش ✓'
                                : 'Active ✓'
                              : unlocked
                                ? isAr
                                  ? 'مملوك — اضغط للتجهيز'
                                  : 'Owned — Tap to equip'
                                : `${w.coinCost}💰${w.woodCost > 0 ? ` ${w.woodCost}🪵` : ''}${w.stoneCost > 0 ? ` ${w.stoneCost}🪨` : ''}${w.gemCost > 0 ? ` ${w.gemCost}💎` : ''}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'quests' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {QUEST_DEFS.map((q) => {
                  const claimed = snap.claimedQuests.includes(q.id);
                  const prog = Math.min(q.target, getQuestProgress(q.metric));
                  const done = prog >= q.target;
                  return (
                    <div
                      key={q.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        claimed
                          ? 'border-slate-800 bg-[#151b24] opacity-60'
                          : done
                            ? 'border-amber-400/60 bg-amber-500/10'
                            : 'border-slate-800 bg-[#1a222e]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {isAr ? q.titleAr : q.titleEn}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isAr ? q.descAr : q.descEn}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-amber-300">
                          {prog}/{q.target} · +{q.coinReward}💰 +{q.gemReward}💎
                        </div>
                      </div>
                      {claimed ? (
                        <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                          {isAr ? 'تم' : 'Done'}
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => onClaimQuest(q.id)}
                          className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#11151b] cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="h-3 w-3" />
                          {isAr ? 'استلام' : 'Claim'}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'achievements' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ACHIEVEMENT_DEFS.map((a) => {
                  const claimed = snap.achievements.includes(a.id);
                  const prog = Math.min(a.target, getAchievementProgress(a.metric));
                  const done = prog >= a.target;
                  return (
                    <div
                      key={a.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        claimed
                          ? 'border-cyan-500/35 bg-cyan-950/25'
                          : done
                            ? 'border-amber-400/70 bg-amber-500/15'
                            : 'border-slate-800 bg-[#1a222e]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Award className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                          <span>{isAr ? a.titleAr : a.titleEn}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isAr ? a.descAr : a.descEn}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-cyan-300">
                          {prog}/{a.target} · +{a.gemReward}💎 {isAr ? '(دائم)' : '(perm)'}
                        </div>
                      </div>
                      {claimed ? (
                        <span className="text-[11px] font-semibold text-cyan-300 whitespace-nowrap">
                          {isAr ? 'مكتمل ✓' : 'Owned ✓'}
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => onClaimAchievement(a.id)}
                          className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#11151b] cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="h-3 w-3" />
                          {isAr ? 'جائزة' : 'Claim'}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
