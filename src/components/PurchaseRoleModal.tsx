import { Castle, HeartPulse, Shield, X } from 'lucide-react';
import type { LangCode, UnitRole } from '../game/types';

interface PurchaseRoleModalProps {
  title: string;
  subtitle?: string;
  lang: LangCode;
  onChoose: (role: UnitRole) => void;
  onClose: () => void;
}

export function PurchaseRoleModal({
  title,
  subtitle,
  lang,
  onChoose,
  onClose,
}: PurchaseRoleModalProps) {
  const isAr = lang === 'ar';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#121821] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <h2 className="text-base font-extrabold text-amber-300">
              {isAr ? 'أين تريد وضع الوحدة بعد الشراء؟' : 'Where should your new unit serve?'}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-300">
              {title}
              {subtitle ? ` · ${subtitle}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => onChoose('assist')}
            className="flex w-full items-center gap-3 rounded-xl border border-amber-400/55 bg-amber-500/15 p-3 text-right hover:bg-amber-500/25 cursor-pointer"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-[#11151b]">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-extrabold text-amber-200">
                {isAr ? 'مساعد (مساعد الطبيب والملك)' : 'Assist (Medic & King Helper)'}
              </div>
              <div className="text-[11px] text-slate-300">
                {isAr
                  ? 'يتحرك معك ومع الطبيب الملكي للمساندة والإسعاف والهجوم.'
                  : 'Stays alongside the Royal Medic and King to assist and heal.'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChoose('base')}
            className="flex w-full items-center gap-3 rounded-xl border border-sky-400/50 bg-sky-500/15 p-3 text-right hover:bg-sky-500/25 cursor-pointer"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-[#0c1118]">
              <Castle className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-extrabold text-sky-200">
                {isAr ? 'في القلعة (حماية القاعدة)' : 'Inside Castle (Base Defense)'}
              </div>
              <div className="text-[11px] text-slate-300">
                {isAr
                  ? 'يتمركز داخل القلعة ويحمي البوابة الرئيسية والمباني.'
                  : 'Holds position inside the castle to defend gates and buildings.'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChoose('protect')}
            className="flex w-full items-center gap-3 rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-3 text-right hover:bg-emerald-500/25 cursor-pointer"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-[#0c1118]">
              <Shield className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-extrabold text-emerald-200">
                {isAr ? 'حمايتك (طوق حماية حول الملك)' : 'Protect You (Close King Guard)'}
              </div>
              <div className="text-[11px] text-slate-300">
                {isAr
                  ? 'يشكل درعاً لصيقاً حول الملك حموصة والأطباء طوال المعركة.'
                  : 'Forms a tight protective ring directly around King Hamousa.'}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
