import { useState } from 'react';
import { CheckCircle2, HardDrive, KeyRound, ShieldCheck, X } from 'lucide-react';
import { HamoosaLives } from '../game/HamoosaLives';
import type { LangCode } from '../game/types';

interface RechargeModalProps {
  lang: LangCode;
  currentAttempts: number;
  totalRecharges?: number;
  onClose: () => void;
  onRecharged: (newAttempts: number, added: number, totalRecharges: number) => void;
}

export function RechargeModal({
  lang,
  currentAttempts,
  totalRecharges = 0,
  onClose,
  onRecharged,
}: RechargeModalProps) {
  const isAr = lang === 'ar';
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [staticMode, setStaticMode] = useState(() => HamoosaLives.isStaticMode());
  const [feedback, setFeedback] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);

  const handleLocalRestore = () => {
    const res = HamoosaLives.restoreLocalFree();
    const added = res.added ?? 4;
    setFeedback({
      kind: 'success',
      text: isAr
        ? `${res.message}! الرصيد الجديد: ${res.lives}`
        : `Restored +${added} attempts locally! New balance: ${res.lives}`,
    });
    onRecharged(res.lives, added, res.totalRecharge);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = code.trim();
    if (!trimmed) {
      setFeedback({
        kind: 'error',
        text: isAr ? 'يرجى إدخال رمز الشحن أولاً.' : 'Please enter the recharge code.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const res = await HamoosaLives.recharge(trimmed);
    setSubmitting(false);

    if (res.staticMode) {
      setStaticMode(true);
    }

    if (res.success) {
      const added = res.added ?? 4;
      setCode('');
      setFeedback({
        kind: 'success',
        text: isAr
          ? `${res.message}! الرصيد الجديد: ${res.lives}`
          : `Added +${added} attempts! New balance: ${res.lives}`,
      });
      onRecharged(res.lives, added, res.totalRecharge);
      return;
    }

    setFeedback({
      kind: 'error',
      text: isAr
        ? res.message
        : res.message === 'الكود غير صحيح'
          ? 'Invalid recharge code. Please try again.'
          : res.staticMode
            ? 'Static site mode detected (no backend server). Use free local restore below.'
            : 'Could not reach the server. Please try again.',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#121821] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-amber-300">
            <KeyRound className="h-4 w-4" />
            <h2 className="text-base font-extrabold">
              {isAr ? 'إضافة محاولات جديدة' : 'Add Attempts'}
            </h2>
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

        <div className="mt-4 space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col rounded-xl border border-slate-800 bg-[#171f2b] px-3 py-2 text-xs">
              <span className="text-slate-400">
                {isAr ? 'المحاولات المتبقية' : 'Current Attempts'}
              </span>
              <span className="mt-0.5 font-mono text-base font-extrabold text-amber-300 tabular-nums">
                {currentAttempts}
              </span>
            </div>
            <div className="flex flex-col rounded-xl border border-slate-800 bg-[#171f2b] px-3 py-2 text-xs">
              <span className="text-slate-400">
                {isAr ? 'مرات الشحن' : 'Total Recharges'}
              </span>
              <span className="mt-0.5 font-mono text-base font-extrabold text-emerald-300 tabular-nums">
                {totalRecharges}
              </span>
            </div>
          </div>

          {currentAttempts <= 0 && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-1.5 text-center text-xs font-bold text-red-300">
              {isAr ? 'انتهت المحاولات' : 'No attempts left'}
            </div>
          )}

          {staticMode ? (
            <div className="space-y-3 rounded-xl border border-cyan-500/35 bg-[#0d1c28] p-3">
              <div className="flex items-start gap-2 text-[11px] leading-relaxed text-cyan-200">
                <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                <span>
                  {isAr
                    ? 'الموقع يعمل حالياً بوضع الاستضافة المجانية الثابتة (تخزين محلي LocalStorage في المتصفح بدون أي خادم مدفوع). يمكنك استعادة +4 محاولات مجاناً.'
                    : 'Running in free static browser mode (LocalStorage only, no paid backend server). You can restore +4 attempts locally for free.'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLocalRestore}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
              >
                {isAr ? 'استعادة +4 محاولات مجاناً (محلياً)' : 'Restore +4 Attempts Free (Local)'}
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="hamousa-recharge-code"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  {isAr
                    ? 'أدخل رمز الشحن لإضافة +4 محاولات'
                    : 'Enter recharge code to add +4 attempts'}
                </label>
                <input
                  id="hamousa-recharge-code"
                  type="password"
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={isAr ? 'أدخل الرمز هنا...' : 'Enter code here...'}
                  className="w-full rounded-xl border border-slate-700 bg-[#0d121a] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300/90">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isAr
                    ? 'يتم التحقق من الرمز وحفظ الرصيد بشكل آمن عبر الخادم.'
                    : 'Code verification and balance storage are handled securely by the server.'}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-[#11151b] transition-colors cursor-pointer ${
                  submitting ? 'opacity-60 cursor-wait' : 'hover:bg-amber-400'
                }`}
              >
                {submitting
                  ? isAr
                    ? 'جاري التحقق...'
                    : 'Verifying...'
                  : isAr
                    ? 'شحن +4 محاولات'
                    : 'Add +4 Attempts'}
              </button>
            </form>
          )}

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                feedback.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                  : 'border-red-500/40 bg-red-950/50 text-red-300'
              }`}
            >
              {feedback.kind === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
