import { useState } from 'react';
import { Cloud, Crown, Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserPlus, UserRound } from 'lucide-react';

interface GoogleSignInGateProps {
  isAr: boolean;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  onGoogleSignIn: () => void;
  onRegisterWithNameAndCode: (name: string, code: string) => void;
  onLoginWithNameAndCode: (name: string, code: string) => void;
}

const ADVISOR_AVATAR_PATH =
  './assets/aistudio/file_0000000096288210a00e689432b70ce4_beeec90c.png';

export function GoogleSignInGate({
  isAr,
  loading,
  syncing,
  error,
  onGoogleSignIn,
  onRegisterWithNameAndCode,
  onLoginWithNameAndCode,
}: GoogleSignInGateProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [playerName, setPlayerName] = useState('');
  const [secretCode, setSecretCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const busy = loading || syncing;
  const shownError = localError || error;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = playerName.trim();
    if (cleanName.length < 3) {
      setLocalError(
        isAr ? 'اكتب اسمك (3 أحرف على الأقل).' : 'Enter your name (at least 3 characters).'
      );
      return;
    }
    if (secretCode.length < 6) {
      setLocalError(
        isAr
          ? 'الرمز السري يجب أن يكون 6 أحرف أو أرقام على الأقل.'
          : 'Your secret code must be at least 6 characters.'
      );
      return;
    }
    if (mode === 'register') {
      onRegisterWithNameAndCode(cleanName, secretCode);
    } else {
      onLoginWithNameAndCode(cleanName, secretCode);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d14]/95 p-4"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="max-h-[94vh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/50 bg-[#111720] p-5 text-center shadow-2xl game-scroll">
        <div className="mx-auto mb-2.5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-[#1a2230] shadow-lg">
          <img
            src={ADVISOR_AVATAR_PATH}
            alt={isAr ? 'حموضه الأصلي' : 'Hamousa Original'}
            className="h-full w-full object-cover object-top"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 text-amber-300">
          <Crown className="h-4 w-4" />
          <h1 className="text-lg font-extrabold">
            {isAr ? 'حموصة المقاتل · حموضه الأصلي' : 'Hamousa The Fighter'}
          </h1>
        </div>

        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
          {isAr
            ? 'الدخول إلزامي قبل بدء اللعب: سجّل اسمك والرمز السري الخاص بك أو ادخل بحساب جوجل لحفظ جميع بياناتك وأرقامك وجيشك في السحابة.'
            : 'Account required to play: register with your player name & personal secret code, or sign in with Google to save all progress to the cloud.'}
        </p>

        <div className="mt-2.5 flex items-center justify-center gap-3 text-[10px] font-semibold text-emerald-300">
          <span className="flex items-center gap-1">
            <Cloud className="h-3.5 w-3.5" />
            {isAr ? 'حفظ سحابي تلقائي' : 'Auto Cloud Save'}
          </span>
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            {isAr ? 'حساب خاص ومشفّر' : 'Encrypted Private Account'}
          </span>
        </div>

        {/* Mode Toggle: Register / Login */}
        <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#0b1017] p-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('register');
              setLocalError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{isAr ? 'حساب جديد' : 'Register'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('login');
              setLocalError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{isAr ? 'دخول بحسابي' : 'Sign In'}</span>
          </button>
        </div>

        {/* Name + Personal Code Form */}
        <form onSubmit={handleSubmit} className="mt-3 space-y-2.5 text-start">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-200">
              {isAr ? 'اسم اللاعب الخاص بك' : 'Player Name'}
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
              <input
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                disabled={busy}
                autoComplete="username"
                placeholder={isAr ? 'مثال: فارس المملكة' : 'e.g. KingdomKnight'}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1017] py-2.5 text-xs font-bold text-white outline-none focus:border-amber-400 ltr:pl-9 ltr:pr-3 rtl:pr-9 rtl:pl-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-200">
              {isAr ? 'الرمز السري الخاص بك (6 أحرف/أرقام+)' : 'Personal Secret Code (6+ chars)'}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
              <input
                type={showCode ? 'text' : 'password'}
                maxLength={48}
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value)}
                disabled={busy}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                placeholder={isAr ? 'اكتب رمزك السري الخاص' : 'Enter your secret code'}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1017] py-2.5 text-xs font-bold text-white outline-none focus:border-amber-400 ltr:pl-9 ltr:pr-10 rtl:pr-9 rtl:pl-10"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label={showCode ? 'Hide code' : 'Show code'}
                className="absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300 cursor-pointer ltr:right-3 rtl:left-3"
              >
                {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {shownError && (
            <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-[11px] font-semibold text-rose-200">
              {shownError}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition-colors cursor-pointer ${
              busy ? 'opacity-70 cursor-wait' : 'hover:bg-amber-300'
            }`}
          >
            {syncing
              ? isAr
                ? 'جارٍ مزامنة بياناتك...'
                : 'Syncing your data...'
              : loading
                ? isAr
                  ? 'جارٍ التحقق...'
                  : 'Checking account...'
                : mode === 'register'
                  ? isAr
                    ? 'إنشاء الحساب والبدء'
                    : 'Create Account & Play'
                  : isAr
                    ? 'دخول ومتابعة اللعب'
                    : 'Sign In & Play'}
          </button>
        </form>

        <div className="my-3 flex items-center gap-2 text-[10px] font-bold text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>{isAr ? 'أو' : 'OR'}</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onGoogleSignIn}
          className={`flex w-full items-center justify-center gap-2.5 rounded-xl border border-amber-300/60 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow-lg transition-colors cursor-pointer ${
            busy ? 'opacity-70 cursor-wait' : 'hover:bg-amber-50'
          }`}
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>{isAr ? 'الدخول بحساب جوجل' : 'Continue with Google'}</span>
        </button>

        <p className="mt-2.5 text-[10px] text-slate-500">
          {isAr
            ? 'لا يمكن دخول اللعبة أو البدء دون تسجيل حساب خاص لحفظ تقدمك.'
            : 'An account is required to enter and save your kingdom progress.'}
        </p>
      </div>
    </div>
  );
}
