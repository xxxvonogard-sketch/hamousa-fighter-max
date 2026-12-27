import { Crown, Monitor, Smartphone } from 'lucide-react';
import type { PlatformType } from '../game/types';

interface PlatformModalProps {
  onSelect: (platform: PlatformType) => void;
}

export function PlatformModal({ onSelect }: PlatformModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/35 bg-[#121821] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
            <Crown className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300">
            حموصة المقاتل
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            اختر منصة التحكم المناسبة لجهازك — يمكنك تغييرها لاحقاً من الإعدادات.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelect('desktop')}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-700 bg-[#1a222e] p-4 text-center transition-colors hover:border-amber-400 hover:bg-[#212b3a] focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
          >
            <Monitor className="h-7 w-7 text-blue-400" />
            <span className="text-base font-bold text-white">كمبيوتر</span>
            <span className="text-xs leading-relaxed text-slate-400">
              ماوس + لوحة مفاتيح، تحديد بالسحب، وتدوير بالكاميرا
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelect('android')}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-700 bg-[#1a222e] p-4 text-center transition-colors hover:border-amber-400 hover:bg-[#212b3a] focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
          >
            <Smartphone className="h-7 w-7 text-amber-400" />
            <span className="text-base font-bold text-white">جوال / تابلت (لمس)</span>
            <span className="text-xs leading-relaxed text-slate-400">
              تحكم باللمس داخل المتصفح وأزرار افتراضية قابلة لتغيير الحجم والموضع
            </span>
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-3 text-xs text-slate-400">
          <span>يعمل مباشرة على المتصفح</span>
          <span aria-hidden="true">·</span>
          <span>حفظ سحابي ومحلي تلقائي</span>
          <span aria-hidden="true">·</span>
          <span>دون تثبيت تطبيق</span>
        </div>
      </div>
    </div>
  );
}
