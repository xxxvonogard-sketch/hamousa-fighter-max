import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import type { LangCode } from '../game/types';

export type AdvisorTipActionKind =
  | 'winter_gear'
  | 'summon_medic'
  | 'upgrade_weapons'
  | 'upgrade_autospawn'
  | 'buy_bulk20'
  | 'repair_gate'
  | 'hire_spy'
  | 'buy_siege_gear'
  | 'upgrade_walls'
  | 'boost_resources';

export interface AdvisorTipPayload {
  text: string;
  action: AdvisorTipActionKind;
  actionLabelAr: string;
  actionLabelEn: string;
  costCoins: number;
}

interface AdvisorTipToastProps {
  tip: AdvisorTipPayload;
  coins: number;
  lang: LangCode;
  onExecute: (action: AdvisorTipActionKind) => void;
  onNextTip?: () => void;
  onClose: () => void;
}

const ADVISOR_AVATAR_PATH =
  './assets/aistudio/file_0000000096288210a00e689432b70ce4_beeec90c.png';

export function AdvisorTipToast({
  tip,
  coins,
  lang,
  onExecute,
  onNextTip,
  onClose,
}: AdvisorTipToastProps) {
  const isAr = lang === 'ar';
  const canAfford = coins >= tip.costCoins;

  return (
    <div className="pointer-events-auto fixed right-3 top-3 z-40 w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-amber-400/60 bg-[#0e131b]/95 p-3 shadow-2xl">
      <div className="flex items-start gap-2.5">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-amber-400/70 bg-[#1a2230]">
          <img
            src={ADVISOR_AVATAR_PATH}
            alt={isAr ? 'حموضه الأصلي' : 'Hamousa Original'}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-extrabold text-amber-300">
              {isAr ? 'حموضه الأصلي' : 'Hamousa Original'}
            </span>
            <div className="flex items-center gap-0.5">
              {onNextTip && (
                <button
                  type="button"
                  onClick={onNextTip}
                  title={isAr ? 'نصيحة أخرى' : 'Next tip'}
                  aria-label={isAr ? 'نصيحة أخرى' : 'Next tip'}
                  className="flex h-5 items-center gap-0.5 rounded-md px-1 text-[10px] font-bold text-amber-200 hover:bg-slate-800 hover:text-amber-100 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isAr ? 'إغلاق النصيحة' : 'Dismiss tip'}
                className="flex h-5 w-5 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-100">{tip.text}</p>

          <button
            type="button"
            disabled={!canAfford}
            onClick={() => onExecute(tip.action)}
            className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
              canAfford
                ? 'border-amber-300/70 bg-amber-500 text-[#11151b] hover:bg-amber-400'
                : 'border-slate-700 bg-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {isAr ? tip.actionLabelAr : tip.actionLabelEn}
            </span>
            <span className="font-mono tabular-nums shrink-0">({tip.costCoins}💰)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

