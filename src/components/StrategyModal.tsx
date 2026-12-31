import { useEffect, useState } from 'react';
import {
  Building2,
  Castle,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Eye,
  Flag,
  Flame,
  Hammer,
  Lightbulb,
  Lock,
  Mountain,
  Package,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trees,
  Truck,
  Users,
  Wheat,
  Wrench,
  X,
} from 'lucide-react';
import { ALL_CAPTURABLE_REGIONS, REGION_DEFS } from '../game/data';
import {
  CITY_STAGE_DEFS,
  GEOGRAPHY_LABEL,
  SIEGE_EQUIP_DEFS,
  SIEGE_EQUIP_IDS,
  SPY_RANK_DEFS,
  getGateLabel,
  getSiegeIntelBonus,
  type CityDistrictType,
  type CityStage,
  type CityZoneFocus,
  type GateDir,
  type SiegeEquipId,
  type SpyMissionTarget,
  type SpyRank,
} from '../game/strategySystems';
import type { GameSnapshot, RegionId } from '../game/types';

type StrategyTab = 'espionage' | 'siege' | 'cities';

interface StrategyModalProps {
  snap: GameSnapshot;
  onClose: () => void;
  onToggleTips: (show: boolean) => void;
  onHireSpy: (rank: SpyRank) => void;
  onDispatchSpy: (spyId: string, regionId: RegionId, missionTarget: SpyMissionTarget) => void;
  onRansomSpy: (spyId: string) => void;
  onBuySiegeEquip: (equipId: SiegeEquipId) => void;
  onSetupSiegeCamp: (regionId: RegionId, targetGate: GateDir) => void;
  onSendConvoy: (regionId: RegionId) => void;
  onExecuteAssault: (regionId: RegionId) => void;
  onStormCastle: (regionId: RegionId) => void;
  onUpgradeCity: (regionId: RegionId) => void;
  onToggleCityAutoGrow: (regionId: RegionId) => void;
  onSetCityPriority: (regionId: RegionId, priority: CityZoneFocus) => void;
  onSetCityDistrict: (regionId: RegionId, district: CityDistrictType) => void;
  onAutoSuggestCity: (regionId: RegionId) => void;
  onDemolishBuilding: (regionId: RegionId) => void;
}

const SPY_RANKS: SpyRank[] = ['novice', 'pro', 'expert', 'royal'];
const GATE_DIRS: GateDir[] = ['north', 'south', 'east', 'west'];

const MISSION_TARGET_LABELS: Record<SpyMissionTarget, { ar: string; en: string }> = {
  castle: { ar: 'قلعة العدو', en: 'Enemy Castle' },
  city: { ar: 'المدينة', en: 'City' },
  tower: { ar: 'الأبراج', en: 'Towers' },
  camp: { ar: 'معسكر الجيش', en: 'Army Camp' },
  road: { ar: 'طرق الإمداد', en: 'Supply Roads' },
  depot: { ar: 'مخزن الأسلحة', en: 'Weapon Depot' },
};

const MISSION_TARGETS: SpyMissionTarget[] = ['castle', 'city', 'tower', 'camp', 'road', 'depot'];

const PRIORITY_OPTIONS: { id: CityZoneFocus; ar: string; en: string }[] = [
  { id: 'balanced', ar: 'متوازن', en: 'Balanced' },
  { id: 'agriculture', ar: 'زراعة', en: 'Agriculture' },
  { id: 'industry', ar: 'صناعة', en: 'Industry' },
  { id: 'military', ar: 'عسكري', en: 'Military' },
];

const DISTRICT_OPTIONS: { id: CityDistrictType; ar: string; en: string }[] = [
  { id: 'residential', ar: 'حي سكني', en: 'Residential' },
  { id: 'commercial', ar: 'حي تجاري', en: 'Commercial' },
  { id: 'military', ar: 'حي عسكري', en: 'Military' },
];

export function StrategyModal({
  snap,
  onClose,
  onToggleTips,
  onHireSpy,
  onDispatchSpy,
  onRansomSpy,
  onBuySiegeEquip,
  onSetupSiegeCamp,
  onSendConvoy,
  onExecuteAssault,
  onStormCastle,
  onUpgradeCity,
  onToggleCityAutoGrow,
  onSetCityPriority,
  onSetCityDistrict,
  onAutoSuggestCity,
  onDemolishBuilding,
}: StrategyModalProps) {
  const isAr = snap.settings.language === 'ar';
  const st = snap.strategy;

  const uncapturedRegions = ALL_CAPTURABLE_REGIONS.filter(
    (rid) => !snap.capturedRegions.includes(rid)
  );
  const firstEnemy: RegionId = uncapturedRegions[0] ?? 2;

  const [tab, setTab] = useState<StrategyTab>('espionage');
  const [spyTargetRegion, setSpyTargetRegion] = useState<RegionId>(firstEnemy);
  const [spyMissionTarget, setSpyMissionTarget] = useState<SpyMissionTarget>('castle');
  const [siegeRegionId, setSiegeRegionId] = useState<RegionId>(firstEnemy);
  const [targetGate, setTargetGate] = useState<GateDir>('south');

  // Keep selected uncaptured region valid after conquering a castle
  useEffect(() => {
    if (uncapturedRegions.length === 0) return;
    if (!uncapturedRegions.includes(spyTargetRegion)) {
      setSpyTargetRegion(uncapturedRegions[0]);
    }
    if (!uncapturedRegions.includes(siegeRegionId)) {
      setSiegeRegionId(uncapturedRegions[0]);
    }
  }, [uncapturedRegions, spyTargetRegion, siegeRegionId]);

  const activeSiege = st.sieges[siegeRegionId];
  const activeReport = st.reports[siegeRegionId];
  const siegeRegionDef = REGION_DEFS[siegeRegionId];
  const estimatedWallMax = Math.round(180 * Math.max(1, siegeRegionDef.powerPercent / 50));
  const estimatedGateMax = Math.round(130 * Math.max(1, siegeRegionDef.powerPercent / 50));
  const wallHp = activeSiege?.wallHp ?? estimatedWallMax;
  const wallMaxHp = activeSiege?.wallMaxHp ?? estimatedWallMax;
  const gateHp = activeSiege?.gateHp ?? estimatedGateMax;
  const gateMaxHp = activeSiege?.gateMaxHp ?? estimatedGateMax;
  const supplyFood = activeSiege?.supplyFood ?? 90;
  const supplyAmmo = activeSiege?.supplyAmmo ?? 70;
  const intelMult = getSiegeIntelBonus(st, siegeRegionId, targetGate);
  const hasConfirmedWeakGate =
    activeReport?.confidence === 'confirmed' && activeReport.weakGate === targetGate;

  const jumpToSiegeWithIntel = (rid: RegionId) => {
    setSiegeRegionId(rid);
    const rep = st.reports[rid];
    if (rep) setTargetGate(rep.weakGate);
    setTab('siege');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-400/40 bg-[#111720] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0d121a] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-amber-300 sm:text-base">
                {isAr
                  ? 'القيادة الاستراتيجية: التجسس · الحصار · المدن'
                  : 'Strategic Command: Spy · Siege · Cities'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'التجسس يكشف البوابة الضعيفة (+30% ضرر حصار)، وفتح القلعة يحوّلها إلى مدينة منتجة.'
                  : 'Spies reveal weak gates (+30% siege DMG), captured castles evolve into producing cities.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleTips(!st.showTips)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:border-amber-400 cursor-pointer"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>
                {st.showTips
                  ? isAr ? 'إخفاء الشرح' : 'Hide Tips'
                  : isAr ? 'عرض الشرح' : 'Show Tips'}
              </span>
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:border-amber-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Resource Bar */}
        <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto border-b border-slate-800 bg-[#141b26] px-4 py-2 text-[11px] font-bold tabular-nums">
          <span className="flex items-center gap-1 text-emerald-300 whitespace-nowrap">
            <Wheat className="h-3.5 w-3.5" />
            {isAr ? 'طعام:' : 'Food:'} {st.resources.food}
          </span>
          <span className="flex items-center gap-1 text-slate-300 whitespace-nowrap">
            <Hammer className="h-3.5 w-3.5" />
            {isAr ? 'حديد:' : 'Iron:'} {st.resources.iron}
          </span>
          <span className="flex items-center gap-1 text-rose-300 whitespace-nowrap">
            <Swords className="h-3.5 w-3.5" />
            {isAr ? 'أسلحة:' : 'Weapons:'} {st.resources.weapons}
          </span>
          <span className="flex items-center gap-1 text-amber-200 whitespace-nowrap">
            <Package className="h-3.5 w-3.5" />
            {isAr ? 'مواد بناء:' : 'Materials:'} {st.resources.materials}
          </span>
          <span className="mx-1 h-3.5 w-px bg-slate-700" />
          <span className="flex items-center gap-1 text-amber-400 whitespace-nowrap">
            <Coins className="h-3.5 w-3.5" />
            {snap.coins}
          </span>
          <span className="flex items-center gap-1 text-amber-500 whitespace-nowrap">
            <Trees className="h-3.5 w-3.5" />
            {snap.wood}
          </span>
          <span className="flex items-center gap-1 text-slate-400 whitespace-nowrap">
            <Mountain className="h-3.5 w-3.5" />
            {snap.stone}
          </span>
        </div>

        {/* Toggleable Interactive Guide & Tips */}
        {st.showTips && (
          <div className="border-b border-amber-400/25 bg-[#1b190f] px-4 py-2.5 text-[11px] text-amber-100">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-amber-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {tab === 'espionage'
                    ? isAr
                      ? 'شرح التجسس والاستطلاع + نصائح سريعة'
                      : 'Espionage Guide & Quick Tips'
                    : tab === 'siege'
                      ? isAr
                        ? 'شرح حصار القلاع خطوة بخطوة + نصائح'
                        : 'Castle Siege Step-by-Step Guide & Tips'
                      : isAr
                        ? 'شرح تطوير المدن والمستوطنات + نصائح'
                        : 'City Growth Guide & Quick Tips'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleTips(false)}
                className="text-amber-300/80 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {tab === 'espionage' && (
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[10px] leading-relaxed text-amber-100/95 sm:grid-cols-2">
                <div className="rounded-lg border border-cyan-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-cyan-300">
                    {isAr ? 'الخطوات: ' : 'Steps: '}
                  </strong>
                  {isAr
                    ? '1) جنّد جاسوساً (كلما زادت رتبته زادت نسبة نجاحه). 2) اختر القلعة الحمراء والهدف (القلعة / الأبراج / طرق الإمداد). 3) أرسله وانتظر عودة التقرير المؤكد.'
                    : '1) Hire a spy (higher rank = higher success rate). 2) Pick an enemy castle & mission target. 3) Dispatch and wait for the confirmed intel report.'}
                </div>
                <div className="rounded-lg border border-amber-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-amber-300">
                    {isAr ? 'نصيحة ذهبية: ' : 'Pro Tip: '}
                  </strong>
                  {isAr
                    ? 'لا تبدأ حصار أي قلعة قبل تجسسها! التقرير المؤكد يكشف البوابة الضعيفة (+30% ضرر حصار) ويقلل كمائن قوافل الإمداد بشكل كبير. وإذا أُسر جاسوسك ادفع فديته ليحتفظ بخبرته.'
                    : 'Never besiege blind! A confirmed report reveals the weak gate (+30% siege DMG) and drastically lowers supply convoy ambushes. Ransom captured spies to keep their XP.'}
                </div>
              </div>
            )}

            {tab === 'siege' && (
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[10px] leading-relaxed text-amber-100/95 sm:grid-cols-2">
                <div className="rounded-lg border border-rose-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-rose-300">
                    {isAr ? 'الترتيب الصحيح للحصار: ' : 'Proper Siege Order: '}
                  </strong>
                  {isAr
                    ? '1) اختر القلعة والبوابة ذات النجمة ★ (الضعيفة). 2) أنشئ المعسكر وحدد البوابة. 3) اصنع معدات حصار من الورشة بالأسفل. 4) أرسل قافلة إمداد. 5) اضغط «قصف وهجوم» حتى يصبح «جاهز للاقتحام» ثم اقتحم القلعة!'
                    : '1) Select the castle & ★ weak gate. 2) Setup siege camp. 3) Craft siege equipment below. 4) Send a supply convoy. 5) Breach until "Ready to Storm", then capture!'}
                </div>
                <div className="rounded-lg border border-amber-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-amber-300">
                    {isAr ? 'نصائح القصف والدفاع: ' : 'Assault & Defense Tips: '}
                  </strong>
                  {isAr
                    ? 'ركّز على القصف بالمنجنيق والمدق معاً لكسر السور والبوابة بسرعة. وحافظ على حراس داخل قلعتك لأن الأعداء يزحفون من أقصى أطراف الخريطة نحو بوابتك!'
                    : 'Pair catapults and battering rams to crack walls and gates fast. Keep defenders near your own castle because enemy waves march from the far edges of the map!'}
                </div>
              </div>
            )}

            {tab === 'cities' && (
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[10px] leading-relaxed text-amber-100/95 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-emerald-300">
                    {isAr ? 'طريقة التشغيل: ' : 'How It Works: '}
                  </strong>
                  {isAr
                    ? 'كل قلعة تحتلها تتحول إلى مدينة تنمو عبر 5 مراحل، وتنتج الطعام والحديد والأسلحة ومواد البناء والذهب تلقائياً لتمويل الجواسيس ومعدات الحصار.'
                    : 'Each captured castle becomes a city evolving through 5 stages, generating food, iron, weapons, materials & gold automatically to fund spies and siege gear.'}
                </div>
                <div className="rounded-lg border border-amber-400/25 bg-black/25 px-2.5 py-1.5">
                  <strong className="text-amber-300">
                    {isAr ? 'نصائح الإدارة: ' : 'Management Tips: '}
                  </strong>
                  {isAr
                    ? 'فعّل «نمو تلقائي» مع «اقتراح ذكي» لتوازن الطعام والسعادة. إذا قلّ الطعام غيّر الأولوية إلى «زراعة»، وإذا كنت تجهّز لحصار كبير حوّلها إلى «صناعة» أو «عسكري».'
                    : 'Enable Auto-Grow and use Auto-Suggest to keep food & happiness balanced. Pick Agriculture when food drops, or Industry/Military before a major siege.'}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0f151e]">
          {(
            [
              {
                id: 'espionage' as StrategyTab,
                icon: Eye,
                labelAr: `التجسس والاستطلاع (${st.spies.length})`,
                labelEn: `Espionage (${st.spies.length})`,
                activeClass: 'border-cyan-400 bg-cyan-500/10 text-cyan-300',
              },
              {
                id: 'siege' as StrategyTab,
                icon: Castle,
                labelAr: `حصار القلاع (${uncapturedRegions.length})`,
                labelEn: `Castle Siege (${uncapturedRegions.length})`,
                activeClass: 'border-rose-400 bg-rose-500/10 text-rose-300',
              },
              {
                id: 'cities' as StrategyTab,
                icon: Building2,
                labelAr: `المدن والمستوطنات (${snap.capturedRegions.length})`,
                labelEn: `Cities (${snap.capturedRegions.length})`,
                activeClass: 'border-emerald-400 bg-emerald-500/10 text-emerald-300',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? t.activeClass
                    : 'border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{isAr ? t.labelAr : t.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="game-scroll flex-1 overflow-y-auto p-3 sm:p-4">
          {/* ============ TAB 1: ESPIONAGE ============ */}
          {tab === 'espionage' && (
            <div className="space-y-4">
              {/* Hire Spies */}
              <section className="rounded-xl border border-slate-800 bg-[#151d28] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-cyan-300">
                    {isAr ? 'تجنيد الجواسيس (الحد الأقصى 6)' : 'Hire Spies (Max 6)'}
                  </h3>
                  <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {st.spies.length}/6
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {SPY_RANKS.map((rank) => {
                    const def = SPY_RANK_DEFS[rank];
                    const canBuy = st.spies.length < 6 && snap.coins >= def.hireCost;
                    return (
                      <div
                        key={rank}
                        className="flex flex-col justify-between rounded-lg border border-slate-700/80 bg-[#0f151e] p-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-slate-100">
                              {isAr ? def.nameAr : def.nameEn}
                            </span>
                            <span className="text-[10px] font-bold text-cyan-300 tabular-nums">
                              {Math.round(def.baseSuccess * 100)}%
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {isAr ? def.intelLabelAr : def.intelLabelEn}
                          </p>
                          <div className="mt-1 text-[10px] text-slate-500 tabular-nums">
                            {isAr
                              ? `المدة: ${def.durationSec}ث · تكلفة مهمة: ${def.missionCost}💰`
                              : `Time: ${def.durationSec}s · Mission: ${def.missionCost}💰`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onHireSpy(rank)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-[11px] font-extrabold cursor-pointer ${
                            canBuy
                              ? 'bg-cyan-600 text-white hover:bg-cyan-500'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isAr ? `تجنيد (${def.hireCost}💰)` : `Hire (${def.hireCost}💰)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Mission Target Picker & Active Spies */}
              <section className="rounded-xl border border-slate-800 bg-[#151d28] p-3">
                <h3 className="mb-2 text-xs font-extrabold text-amber-300">
                  {isAr ? 'إدارة وإرسال الجواسيس' : 'Manage & Dispatch Spies'}
                </h3>

                {uncapturedRegions.length === 0 ? (
                  <p className="text-xs text-emerald-300">
                    {isAr
                      ? 'تم احتلال جميع القلاع في الخريطة!'
                      : 'All enemy castles have been captured!'}
                  </p>
                ) : (
                  <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-700/70 bg-[#0f151e] p-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-400">
                        {isAr ? 'اختر القلعة المستهدفة للاستطلاع:' : 'Target Castle:'}
                      </label>
                      <select
                        value={spyTargetRegion}
                        onChange={(e) => setSpyTargetRegion(Number(e.target.value) as RegionId)}
                        className="w-full rounded-lg border border-slate-700 bg-[#151d28] px-2.5 py-1.5 text-xs font-bold text-slate-100 outline-none focus:border-cyan-400"
                      >
                        {uncapturedRegions.map((rid) => (
                          <option key={rid} value={rid}>
                            {isAr ? REGION_DEFS[rid].nameAr : REGION_DEFS[rid].nameEn} (
                            {REGION_DEFS[rid].powerPercent}%)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-400">
                        {isAr ? 'نوع هدف التجسس:' : 'Mission Target:'}
                      </label>
                      <select
                        value={spyMissionTarget}
                        onChange={(e) => setSpyMissionTarget(e.target.value as SpyMissionTarget)}
                        className="w-full rounded-lg border border-slate-700 bg-[#151d28] px-2.5 py-1.5 text-xs font-bold text-slate-100 outline-none focus:border-cyan-400"
                      >
                        {MISSION_TARGETS.map((mt) => (
                          <option key={mt} value={mt}>
                            {isAr ? MISSION_TARGET_LABELS[mt].ar : MISSION_TARGET_LABELS[mt].en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {st.spies.map((spy) => {
                    const def = SPY_RANK_DEFS[spy.rank];
                    const remainingSec = Math.max(0, Math.ceil(spy.missionEndsAt - st.clockSec));
                    const canSend =
                      spy.status === 'idle' &&
                      uncapturedRegions.length > 0 &&
                      snap.coins >= def.missionCost;
                    const canRansom = spy.status === 'captured' && snap.coins >= spy.ransomCost;

                    return (
                      <div
                        key={spy.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-[#0f151e] p-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-100">
                              {isAr ? def.nameAr : def.nameEn}
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                              {isAr ? `م${spy.level}` : `Lv${spy.level}`}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                spy.status === 'idle'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : spy.status === 'mission'
                                    ? 'bg-cyan-500/20 text-cyan-300'
                                    : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {spy.status === 'idle'
                                ? isAr ? 'جاهز' : 'Ready'
                                : spy.status === 'mission'
                                  ? isAr ? `في مهمة (${remainingSec}ث)` : `On Mission (${remainingSec}s)`
                                  : isAr ? 'مأسور' : 'Captured'}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-slate-400">
                            {spy.status === 'mission' && spy.targetRegionId
                              ? isAr
                                ? `الهدف: ${REGION_DEFS[spy.targetRegionId].nameAr} · ${MISSION_TARGET_LABELS[spy.missionTarget].ar}`
                                : `Target: ${REGION_DEFS[spy.targetRegionId].nameEn}`
                              : isAr
                                ? `الخبرة: ${spy.xp}/${spy.level * 100} · نسبة النجاح الأساسية: ${Math.round(def.baseSuccess * 100)}%`
                                : `XP: ${spy.xp}/${spy.level * 100} · Base: ${Math.round(def.baseSuccess * 100)}%`}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {spy.status === 'idle' && (
                            <button
                              type="button"
                              disabled={!canSend}
                              onClick={() => onDispatchSpy(spy.id, spyTargetRegion, spyMissionTarget)}
                              className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                                canSend
                                  ? 'bg-amber-500 text-[#11151b] hover:bg-amber-400'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {isAr ? `إرسال (${def.missionCost}💰)` : `Send (${def.missionCost}💰)`}
                            </button>
                          )}
                          {spy.status === 'mission' && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-300 tabular-nums">
                              <Clock className="h-3.5 w-3.5" />
                              {remainingSec}s
                            </div>
                          )}
                          {spy.status === 'captured' && (
                            <button
                              type="button"
                              disabled={!canRansom}
                              onClick={() => onRansomSpy(spy.id)}
                              className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                                canRansom
                                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {isAr ? `فدية (${spy.ransomCost}💰)` : `Ransom (${spy.ransomCost}💰)`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Intel Reports */}
              <section className="rounded-xl border border-slate-800 bg-[#151d28] p-3">
                <h3 className="mb-2 text-xs font-extrabold text-emerald-300">
                  {isAr ? 'تقارير الاستخبارات المجموعة' : 'Gathered Intel Reports'}
                </h3>
                {Object.keys(st.reports).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {isAr
                      ? 'لا توجد تقارير بعد. أرسل جاسوساً لاستطلاع إحدى القلاع الحمراء!'
                      : 'No reports yet. Send a spy to scout an enemy castle!'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {Object.values(st.reports).map((rep) => {
                      if (!rep) return null;
                      const rDef = REGION_DEFS[rep.regionId];
                      const alreadyCaptured = snap.capturedRegions.includes(rep.regionId);
                      return (
                        <div
                          key={rep.regionId}
                          className="rounded-lg border border-slate-700 bg-[#0f151e] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-100">
                              {isAr ? rDef.nameAr : rDef.nameEn}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                                rep.confidence === 'confirmed'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : rep.confidence === 'outdated'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-slate-700 text-slate-300'
                              }`}
                            >
                              {rep.confidence === 'confirmed'
                                ? isAr ? 'مؤكد ✓' : 'Confirmed'
                                : rep.confidence === 'outdated'
                                  ? isAr ? 'قديم' : 'Outdated'
                                  : isAr ? 'غير مؤكد' : 'Unconfirmed'}
                            </span>
                          </div>

                          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-slate-300">
                            <div>
                              {isAr ? 'عدد الجنود:' : 'Troops:'}{' '}
                              <span className="font-bold text-rose-300 tabular-nums">
                                {rep.enemyCount}
                              </span>
                            </div>
                            <div>
                              {isAr ? 'مستوى السور:' : 'Wall Lv:'}{' '}
                              <span className="font-bold text-amber-300 tabular-nums">
                                {rep.wallLevel}
                              </span>
                            </div>
                            <div>
                              {isAr ? 'الأبراج:' : 'Towers:'}{' '}
                              <span className="font-bold text-slate-100 tabular-nums">
                                {rep.towersCount}
                              </span>
                            </div>
                            <div>
                              {isAr ? 'حرس البوابة:' : 'Gate Guards:'}{' '}
                              <span className="font-bold text-slate-100 tabular-nums">
                                {rep.gateGuards}
                              </span>
                            </div>
                            <div>
                              {isAr ? 'الغذاء:' : 'Food:'}{' '}
                              <span className="font-bold text-emerald-300 tabular-nums">
                                {rep.foodStock}
                              </span>
                            </div>
                            <div>
                              {isAr ? 'تقليل الكمائن:' : 'Ambush -:'}{' '}
                              <span className="font-bold text-cyan-300 tabular-nums">
                                -{rep.ambushReductionPct}%
                              </span>
                            </div>
                            <div className="col-span-2">
                              {isAr ? 'نوعية القوات:' : 'Types:'}{' '}
                              <span className="font-semibold text-slate-200">{rep.troopTypes}</span>
                            </div>
                            <div className="col-span-2">
                              {isAr ? 'مخزن الأسلحة:' : 'Depot:'}{' '}
                              <span className="font-semibold text-slate-200">{rep.weaponDepot}</span>
                            </div>
                            <div className="col-span-2">
                              {isAr ? 'طريق التعزيزات:' : 'Reinforcements:'}{' '}
                              <span className="font-semibold text-slate-200">
                                {rep.reinforcementRoute}
                              </span>
                            </div>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
                            <span className="text-[11px] font-extrabold text-amber-300">
                              {isAr
                                ? `نقطة الضعف: البوابة ${getGateLabel(rep.weakGate, true)}`
                                : `Weak Gate: ${getGateLabel(rep.weakGate, false)}`}
                            </span>
                            {!alreadyCaptured && (
                              <button
                                type="button"
                                onClick={() => jumpToSiegeWithIntel(rep.regionId)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-rose-500 cursor-pointer"
                              >
                                {isAr ? 'خطط الحصار ←' : 'Plan Siege →'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ============ TAB 2: CASTLE SIEGE ============ */}
          {tab === 'siege' && (
            <div className="space-y-4">
              {uncapturedRegions.length === 0 ? (
                <div className="rounded-xl border border-emerald-400/40 bg-[#0d1f18] p-6 text-center">
                  <Flag className="mx-auto h-9 w-9 text-emerald-300" />
                  <h3 className="mt-2 text-base font-extrabold text-emerald-200">
                    {isAr
                      ? 'مبروك! احتللت جميع القلاع الحمراء!'
                      : 'Congratulations! Every red castle is captured!'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {isAr
                      ? 'انتقل إلى تبويب المدن والمستوطنات لتطوير مملكتك إلى مدن ملكية.'
                      : 'Head to the Cities tab to upgrade your conquered castles into Royal Cities.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Target Castle Selector */}
                  <section className="rounded-xl border border-slate-800 bg-[#151d28] p-3">
                    <h3 className="mb-2 text-xs font-extrabold text-rose-300">
                      {isAr ? '1. اختر القلعة المستهدفة بالحصار' : '1. Choose Target Castle'}
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {uncapturedRegions.map((rid) => {
                        const r = REGION_DEFS[rid];
                        const rep = st.reports[rid];
                        const sState = st.sieges[rid];
                        const selected = siegeRegionId === rid;
                        return (
                          <button
                            key={rid}
                            type="button"
                            onClick={() => {
                              setSiegeRegionId(rid);
                              if (rep) setTargetGate(rep.weakGate);
                              else if (sState) setTargetGate(sState.targetGate);
                            }}
                            className={`rounded-lg border p-2 text-start transition-colors cursor-pointer ${
                              selected
                                ? 'border-rose-400 bg-rose-500/20 text-white'
                                : 'border-slate-700 bg-[#0f151e] text-slate-300 hover:border-rose-400/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-[11px] font-extrabold">
                                {isAr ? r.nameAr : r.nameEn}
                              </span>
                              {sState?.phase === 'ready_to_storm' && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                              <span>{r.powerPercent}%</span>
                              {rep ? (
                                <span className="text-cyan-300">
                                  {isAr ? 'مُستطلع' : 'Scouted'}
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  {isAr ? 'بلا تقرير' : 'No Intel'}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Active Siege Dashboard */}
                  <section className="rounded-xl border border-rose-400/30 bg-[#151d28] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-amber-300">
                          {isAr ? siegeRegionDef.nameAr : siegeRegionDef.nameEn}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {activeReport
                            ? isAr
                              ? `تقرير التجسس (${activeReport.confidence === 'confirmed' ? 'مؤكد' : 'قديم'}): البوابة الضعيفة هي ${getGateLabel(activeReport.weakGate, true)} · تقليل الكمائن -${activeReport.ambushReductionPct}%`
                              : `Intel (${activeReport.confidence}): Weak gate ${getGateLabel(activeReport.weakGate, false)} · Ambush -${activeReport.ambushReductionPct}%`
                            : isAr
                              ? 'لا يوجد تقرير تجسس لهذه القلعة — أرسل جاسوساً للحصول على +30% ضرر حصار!'
                              : 'No spy report yet — scout this castle for +30% siege damage!'}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-[10px] font-extrabold ${
                          activeSiege?.phase === 'ready_to_storm'
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                            : activeSiege?.phase === 'breaching'
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                              : activeSiege?.campEstablished
                                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-300'
                                : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {activeSiege?.phase === 'ready_to_storm'
                          ? isAr ? 'جاهز للاقتحام!' : 'Ready to Storm!'
                          : activeSiege?.phase === 'breaching'
                            ? isAr ? 'قصف جارٍ' : 'Breaching'
                            : activeSiege?.campEstablished
                              ? isAr ? 'المعسكر جاهز' : 'Camp Ready'
                              : isAr ? 'مرحلة التخطيط' : 'Planning'}
                      </span>
                    </div>

                    {/* Gate Selector */}
                    <div className="mt-3">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-300">
                          {isAr ? '2. اختر البوابة المستهدفة:' : '2. Target Gate:'}
                        </span>
                        <span
                          className={
                            hasConfirmedWeakGate
                              ? 'text-emerald-300'
                              : intelMult > 1.05
                                ? 'text-amber-300'
                                : 'text-slate-400'
                          }
                        >
                          {hasConfirmedWeakGate
                            ? isAr ? 'ميزة استخبارات: +30% ضرر!' : 'Intel Bonus: +30% DMG!'
                            : intelMult > 1.05
                              ? isAr ? `ميزة جزئية: +${Math.round((intelMult - 1) * 100)}%` : `Bonus: +${Math.round((intelMult - 1) * 100)}%`
                              : isAr ? 'ضرر عادي (100%)' : 'Standard DMG (100%)'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {GATE_DIRS.map((g) => {
                          const isWeak = activeReport?.weakGate === g;
                          const isSel = targetGate === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setTargetGate(g)}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-extrabold cursor-pointer ${
                                isSel
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                  : isWeak
                                    ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                    : 'border-slate-700 bg-[#0f151e] text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              {getGateLabel(g, isAr)}
                              {isWeak && (isAr ? ' ★' : ' ★')}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* HP & Supplies Bars */}
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0f151e] p-2.5">
                        <div>
                          <div className="mb-1 flex justify-between text-[10px] font-bold">
                            <span className="text-slate-300">
                              {isAr ? 'متانة السور' : 'Wall HP'}
                            </span>
                            <span className="text-rose-300 tabular-nums">
                              {wallHp}/{wallMaxHp}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-rose-500 transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, (wallHp / Math.max(1, wallMaxHp)) * 100))}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-[10px] font-bold">
                            <span className="text-slate-300">
                              {isAr ? 'متانة البوابة' : 'Gate HP'}
                            </span>
                            <span className="text-amber-300 tabular-nums">
                              {gateHp}/{gateMaxHp}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-amber-400 transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, (gateHp / Math.max(1, gateMaxHp)) * 100))}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0f151e] p-2.5">
                        <div>
                          <div className="mb-1 flex justify-between text-[10px] font-bold">
                            <span className="text-slate-300">
                              {isAr ? 'إمداد الطعام بالمعسكر' : 'Camp Food'}
                            </span>
                            <span className="text-emerald-300 tabular-nums">
                              {Math.round(supplyFood)}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, (supplyFood / 200) * 100))}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-[10px] font-bold">
                            <span className="text-slate-300">
                              {isAr ? 'الذخيرة والحجارة' : 'Siege Ammo'}
                            </span>
                            <span className="text-sky-300 tabular-nums">
                              {Math.round(supplyAmmo)}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-sky-400 transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, (supplyAmmo / 200) * 100))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Enemy status & Convoy indicator */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5 text-rose-400" />
                        {isAr
                          ? activeSiege?.lastEnemyActionAr ?? 'الحراسة تراقب المحيط.'
                          : activeSiege?.lastEnemyActionEn ?? 'Garrison patrolling walls.'}
                      </span>
                      {activeSiege && activeSiege.convoyInTransitSec > 0 && (
                        <span className="flex items-center gap-1 font-bold text-cyan-300 tabular-nums">
                          <Truck className="h-3.5 w-3.5" />
                          {isAr
                            ? `قافلة في الطريق (${Math.ceil(activeSiege.convoyInTransitSec)}ث)...`
                            : `Convoy arriving (${Math.ceil(activeSiege.convoyInTransitSec)}s)...`}
                        </span>
                      )}
                    </div>

                    {/* Siege Actions */}
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => onSetupSiegeCamp(siegeRegionId, targetGate)}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-700/80 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-cyan-600 cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        {isAr ? 'إنشاء معسكر وتحديد البوابة' : 'Setup Camp & Gate'}
                      </button>

                      <button
                        type="button"
                        disabled={
                          !activeSiege ||
                          activeSiege.convoyInTransitSec > 0 ||
                          st.resources.food < 30 ||
                          st.resources.materials < 15
                        }
                        onClick={() => onSendConvoy(siegeRegionId)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-extrabold cursor-pointer ${
                          activeSiege &&
                          activeSiege.convoyInTransitSec <= 0 &&
                          st.resources.food >= 30 &&
                          st.resources.materials >= 15
                            ? 'border-amber-400/60 bg-amber-600/80 text-white hover:bg-amber-500'
                            : 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Truck className="h-3.5 w-3.5" />
                        {isAr ? 'قافلة إمداد (30 طعام·15 مواد)' : 'Send Convoy (30F·15M)'}
                      </button>

                      <button
                        type="button"
                        disabled={activeSiege?.phase === 'ready_to_storm'}
                        onClick={() => onExecuteAssault(siegeRegionId)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-extrabold cursor-pointer ${
                          activeSiege?.phase === 'ready_to_storm'
                            ? 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'border-rose-400/70 bg-rose-600 text-white hover:bg-rose-500'
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        {isAr ? 'قصف وهجوم الحصار' : 'Execute Siege Assault'}
                      </button>

                      <button
                        type="button"
                        disabled={activeSiege?.phase !== 'ready_to_storm'}
                        onClick={() => onStormCastle(siegeRegionId)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-extrabold cursor-pointer ${
                          activeSiege?.phase === 'ready_to_storm'
                            ? 'border-emerald-300 bg-emerald-600 text-white shadow-lg hover:bg-emerald-500'
                            : 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Swords className="h-3.5 w-3.5" />
                        {isAr ? 'اقتحام واحتلال القلعة' : 'Storm & Capture'}
                      </button>
                    </div>
                  </section>

                  {/* Siege Equipment Workshop */}
                  <section className="rounded-xl border border-slate-800 bg-[#151d28] p-3">
                    <h3 className="mb-2 text-xs font-extrabold text-amber-300">
                      {isAr ? 'ورشة معدات الحصار (7 أنواع)' : 'Siege Equipment Workshop (7 types)'}
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {SIEGE_EQUIP_IDS.map((id) => {
                        const def = SIEGE_EQUIP_DEFS[id];
                        const owned = st.siegeEquip[id] ?? 0;
                        const canBuild =
                          snap.coins >= def.coinCost &&
                          snap.wood >= def.woodCost &&
                          st.resources.iron >= def.ironCost;
                        return (
                          <div
                            key={id}
                            className="flex flex-col justify-between rounded-lg border border-slate-700/80 bg-[#0f151e] p-2.5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-extrabold text-slate-100">
                                  {isAr ? def.nameAr : def.nameEn}
                                </span>
                                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 tabular-nums">
                                  ×{owned}
                                </span>
                              </div>
                              <p className="mt-1 text-[10px] text-slate-400">
                                {isAr ? def.descAr : def.descEn}
                              </p>
                              <div className="mt-1 text-[10px] text-slate-300 tabular-nums">
                                {def.coinCost}💰 · {def.woodCost}🪵 · {def.ironCost}{' '}
                                {isAr ? 'حديد' : 'Iron'}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canBuild}
                              onClick={() => onBuySiegeEquip(id)}
                              className={`mt-2 w-full rounded-lg py-1.5 text-[11px] font-extrabold cursor-pointer ${
                                canBuild
                                  ? 'bg-amber-500 text-[#11151b] hover:bg-amber-400'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {isAr ? 'بناء معدة' : 'Build'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {/* ============ TAB 3: CITIES & SETTLEMENTS ============ */}
          {tab === 'cities' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {snap.capturedRegions.map((rid) => {
                const city = st.settlements[rid];
                const rDef = REGION_DEFS[rid];
                if (!city) {
                  return (
                    <div
                      key={rid}
                      className="rounded-xl border border-slate-800 bg-[#151d28] p-3 text-xs text-slate-400"
                    >
                      {isAr
                        ? `جارٍ تأسيس مستوطنة ${rDef.nameAr}...`
                        : `Founding ${rDef.nameEn} settlement...`}
                    </div>
                  );
                }

                const stageDef = CITY_STAGE_DEFS[city.stage];
                const nextStage = city.stage < 5 ? ((city.stage + 1) as CityStage) : null;
                const nextDef = nextStage ? CITY_STAGE_DEFS[nextStage] : null;
                const canUpgrade =
                  !!nextDef &&
                  snap.coins >= nextDef.upgradeCoins &&
                  st.resources.materials >= nextDef.upgradeMaterials &&
                  st.resources.iron >= nextDef.upgradeIron;
                const geo = GEOGRAPHY_LABEL[city.geography];
                const popPct = Math.min(100, (city.population / Math.max(1, city.maxHousing)) * 100);

                return (
                  <div
                    key={rid}
                    className="flex flex-col justify-between rounded-xl border border-emerald-400/25 bg-[#151d28] p-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Building2 className="h-4 w-4 text-emerald-400" />
                            <h3 className="text-sm font-extrabold text-slate-100">
                              {isAr ? rDef.nameAr : rDef.nameEn}
                            </h3>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {isAr ? geo.ar : geo.en} · {isAr ? stageDef.descAr : stageDef.descEn}
                          </div>
                        </div>
                        <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          {isAr
                            ? `المرحلة ${city.stage}: ${stageDef.nameAr}`
                            : `Stage ${city.stage}: ${stageDef.nameEn}`}
                        </span>
                      </div>

                      {/* City KPIs */}
                      <div className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-lg border border-slate-800 bg-[#0f151e] p-2 text-center text-[10px] tabular-nums">
                        <div>
                          <div className="text-slate-400 flex items-center justify-center gap-0.5">
                            <Users className="h-3 w-3" />
                            {isAr ? 'السكان' : 'Pop'}
                          </div>
                          <div className="font-extrabold text-slate-100">
                            {city.population}/{city.maxHousing}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">{isAr ? 'السعادة' : 'Happy'}</div>
                          <div className="font-extrabold text-emerald-300">
                            {Math.round(city.happiness)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">{isAr ? 'الأمان' : 'Security'}</div>
                          <div className="font-extrabold text-sky-300">
                            {Math.round(city.security)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">{isAr ? 'الطعام' : 'Food'}</div>
                          <div
                            className={`font-extrabold ${
                              city.foodBalance >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {city.foodBalance >= 0 ? `+${city.foodBalance}` : city.foodBalance}
                          </div>
                        </div>
                      </div>

                      {/* Housing bar */}
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-emerald-400 transition-all"
                          style={{ width: `${popPct}%` }}
                        />
                      </div>

                      {/* Priority & District controls */}
                      <div className="mt-2.5 space-y-2">
                        <div>
                          <div className="mb-1 text-[10px] font-bold text-slate-400">
                            {isAr ? 'أولوية الاقتصاد:' : 'Economy Priority:'}
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {PRIORITY_OPTIONS.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onSetCityPriority(rid, p.id)}
                                className={`rounded-md border px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                                  city.priority === p.id
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                    : 'border-slate-700 bg-[#0f151e] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isAr ? p.ar : p.en}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold text-slate-400">
                            {isAr ? 'تخصيص الحي:' : 'District Focus:'}
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {DISTRICT_OPTIONS.map((d) => (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => onSetCityDistrict(rid, d.id)}
                                className={`rounded-md border px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                                  city.district === d.id
                                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                                    : 'border-slate-700 bg-[#0f151e] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isAr ? d.ar : d.en}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span className="truncate">
                          {isAr ? city.lastBuildNoteAr : city.lastBuildNoteEn}
                        </span>
                        <span className="shrink-0 font-bold text-slate-300 tabular-nums">
                          {isAr ? `المباني: ${city.buildingsCount}` : `Bldgs: ${city.buildingsCount}`}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2.5">
                      {nextDef ? (
                        <button
                          type="button"
                          disabled={!canUpgrade}
                          onClick={() => onUpgradeCity(rid)}
                          className={`w-full rounded-lg py-1.5 text-[11px] font-extrabold cursor-pointer ${
                            canUpgrade
                              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isAr
                            ? `ترقية إلى ${nextDef.nameAr} (${nextDef.upgradeCoins}💰 · ${nextDef.upgradeMaterials} مواد · ${nextDef.upgradeIron} حديد)`
                            : `Upgrade to ${nextDef.nameEn} (${nextDef.upgradeCoins}💰 · ${nextDef.upgradeMaterials}M · ${nextDef.upgradeIron}I)`}
                        </button>
                      ) : (
                        <div className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 py-1.5 text-[11px] font-extrabold text-amber-300">
                          <Lock className="h-3.5 w-3.5" />
                          {isAr ? 'وصلت لأعلى مرحلة (مدينة ملكية)!' : 'Max Stage Reached (Royal City)!'}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleCityAutoGrow(rid)}
                          className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                            city.autoGrow
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-[#0f151e] text-slate-400'
                          }`}
                        >
                          {isAr
                            ? city.autoGrow ? 'نمو تلقائي ✓' : 'نمو يدوي'
                            : city.autoGrow ? 'Auto-Grow ✓' : 'Manual'}
                        </button>

                        <button
                          type="button"
                          onClick={() => onAutoSuggestCity(rid)}
                          className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-[#1f1b0f] px-2 py-1 text-[10px] font-bold text-amber-200 hover:border-amber-400 cursor-pointer"
                        >
                          <Wrench className="h-3 w-3" />
                          {isAr ? 'اقتراح ذكي' : 'Auto-Suggest'}
                        </button>

                        <button
                          type="button"
                          disabled={city.buildingsCount <= 2}
                          onClick={() => onDemolishBuilding(rid)}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                            city.buildingsCount > 2
                              ? 'border-rose-400/40 bg-[#231215] text-rose-300 hover:border-rose-400'
                              : 'border-slate-800 bg-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                          {isAr ? 'هدم' : 'Demolish'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Compact Footer Stats */}
        <div className="no-scrollbar flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0d121a] px-4 py-2 text-[10px] font-bold text-slate-400 tabular-nums">
          <span>
            {isAr
              ? `جواسيس أُرسلوا: ${st.stats.spiesSent} (أُسر: ${st.stats.spiesCaptured})`
              : `Spies: ${st.stats.spiesSent} (Captured: ${st.stats.spiesCaptured})`}
          </span>
          <span>
            {isAr
              ? `قوافل الإمداد: ${st.stats.convoysSent} (كمائن: ${st.stats.convoysAmbushed})`
              : `Convoys: ${st.stats.convoysSent} (Ambushed: ${st.stats.convoysAmbushed})`}
          </span>
          <span>
            {isAr
              ? `قلاع مخترقة: ${st.stats.castlesBreached} · مدن مطورة: ${st.stats.citiesUpgraded}`
              : `Breached: ${st.stats.castlesBreached} · Upgraded: ${st.stats.citiesUpgraded}`}
          </span>
        </div>
      </div>
    </div>
  );
}
