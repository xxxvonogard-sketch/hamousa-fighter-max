import { Minus, Plus, Shield, Snowflake, Swords, Tent, Heart, X } from 'lucide-react';
import { getBuildingUpgradeCost, getUpgradeCost } from '../game/data';
import type { BuildingId, GameSnapshot, UpgradeKey, WallSideId } from '../game/types';

interface WallGarrisonModalProps {
  wallId: WallSideId;
  snap: GameSnapshot;
  onSetCount: (wallId: WallSideId, count: number) => void;
  onUpgradeBuilding: (id: BuildingId) => void;
  onUpgradeArmy: (key: UpgradeKey) => void;
  onBuyWinterGear: () => void;
  onSummonMedic: () => void;
  onClose: () => void;
}

const WALL_LABELS: Record<WallSideId, { ar: string; en: string }> = {
  inner: { ar: 'أسوار القلعة الداخلية', en: 'Inner Castle Walls' },
  north: { ar: 'السور الشمالي الخارجي', en: 'North Outer Wall' },
  south: { ar: 'السور الجنوبي الخارجي', en: 'South Outer Wall' },
  east: { ar: 'السور الشرقي الخارجي', en: 'East Outer Wall' },
  west: { ar: 'السور الغربي الخارجي', en: 'West Outer Wall' },
};

export function WallGarrisonModal({
  wallId,
  snap,
  onSetCount,
  onUpgradeBuilding,
  onUpgradeArmy,
  onBuyWinterGear,
  onSummonMedic,
  onClose,
}: WallGarrisonModalProps) {
  const isAr = snap.settings.language === 'ar';
  const count = snap.wallGarrisons[wallId] ?? 0;
  const label = WALL_LABELS[wallId];

  const wallCost = getBuildingUpgradeCost('walls', snap.buildings.walls);
  const towerCost = getBuildingUpgradeCost('tower', snap.buildings.tower);
  const dmgCost = getUpgradeCost('damage', snap.upgrades.damage);

  const advice =
    count === 0
      ? {
          tone: 'warn',
          text: isAr
            ? 'تحذير: هذا الجدار بلا حراس! الأعداء الحمر قد يعبرون بسهولة نحو القاعدة. أنصح بوضع 4 جنود على الأقل هنا.'
            : 'Warning: This wall has 0 guards! Place at least 4 armed soldiers here to protect your base.',
        }
      : count < 4
        ? {
            tone: 'info',
            text: isAr
              ? `حماية متوسطة (${count} جنود يطلقون النار من الخيمة). لردّ العمالقة الحمر أنصح برفع العدد إلى 6 أو تطوير الأسلحة والبرج.`
              : `Moderate defense (${count} shooters). Increase to 6 or upgrade Tower & Weapons to stop Red Giants.`,
          }
        : {
            tone: 'good',
            text: isAr
              ? `تشكيل ممتاز (${count} جنود مسلحين بجانب الخيمة)! أنصح الآن بتقوية الأسلحة أو شراء الملابس الشتوية لحماية الجنود من المطر والبرد.`
              : `Strong defense (${count} shooters beside the tent)! Now upgrade Weapons or buy Winter Gear against cold rain.`,
          };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#121821] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-amber-300">
            <Tent className="h-5 w-5" />
            <div>
              <h2 className="text-base font-bold leading-tight">
                {isAr ? label.ar : label.en}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'خيمة الحراسة وإدارة الجنود المسلحين فوق الجدار'
                  : 'Wall Guard Tent & Shooter Controls'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Guard Count Slider & Buttons */}
        <div className="mt-3 rounded-xl border border-slate-700 bg-[#171f2b] p-3">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span>{isAr ? 'عدد الجنود المسلحين على هذا الجدار' : 'Soldiers on this wall'}</span>
            <span className="font-mono text-lg text-amber-300 tabular-nums">{count}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetCount(wallId, Math.max(0, count - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600 bg-slate-800 text-white hover:border-amber-400 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={0}
              max={12}
              value={count}
              onChange={(e) => onSetCount(wallId, Number(e.target.value))}
              className="flex-1 accent-amber-400 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onSetCount(wallId, Math.min(12, count + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600 bg-slate-800 text-white hover:border-amber-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Smart Dynamic Advice */}
        <div
          className={`mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
            advice.tone === 'warn'
              ? 'border-red-500/50 bg-red-950/35 text-red-200'
              : advice.tone === 'good'
                ? 'border-emerald-500/50 bg-emerald-950/35 text-emerald-200'
                : 'border-amber-400/40 bg-amber-950/30 text-amber-200'
          }`}
        >
          {advice.text}
        </div>

        {/* Quick Base Defense Purchase Suggestions */}
        <div className="mt-3">
          <div className="mb-1.5 text-[11px] font-bold text-slate-300">
            {isAr ? 'مشتريات مقترحة لحماية القاعدة:' : 'Recommended Base Upgrades:'}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onUpgradeBuilding('walls')}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-2 text-right font-bold text-white hover:border-amber-400 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Shield className="h-3.5 w-3.5 text-sky-400" />
                {isAr ? 'تقوية السور' : 'Walls'}
              </span>
              <span className="font-mono text-amber-300">{wallCost.coins}💰</span>
            </button>
            <button
              type="button"
              onClick={() => onUpgradeBuilding('tower')}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-2 text-right font-bold text-white hover:border-amber-400 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Tent className="h-3.5 w-3.5 text-amber-300" />
                {isAr ? 'برج القناصة' : 'Tower'}
              </span>
              <span className="font-mono text-amber-300">{towerCost.coins}💰</span>
            </button>
            <button
              type="button"
              onClick={() => onUpgradeArmy('damage')}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#1a222e] px-2.5 py-2 text-right font-bold text-white hover:border-amber-400 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Swords className="h-3.5 w-3.5 text-rose-400" />
                {isAr ? 'تطوير الأسلحة' : 'Weapons'}
              </span>
              <span className="font-mono text-amber-300">{dmgCost.coins}💰</span>
            </button>
            {!snap.winterGearBought ? (
              <button
                type="button"
                onClick={onBuyWinterGear}
                className="flex items-center justify-between rounded-lg border border-sky-500/50 bg-sky-950/40 px-2.5 py-2 text-right font-bold text-sky-200 hover:bg-sky-900/50 cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <Snowflake className="h-3.5 w-3.5 text-sky-300" />
                  {isAr ? 'ملابس شتوية' : 'Winter Gear'}
                </span>
                <span className="font-mono text-amber-300">{snap.winterGearCost}💰</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSummonMedic}
                className="flex items-center justify-between rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-2.5 py-2 text-right font-bold text-emerald-200 hover:bg-emerald-900/50 cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5 text-emerald-400" />
                  {isAr ? 'طلب طبيب' : 'Call Medic'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
