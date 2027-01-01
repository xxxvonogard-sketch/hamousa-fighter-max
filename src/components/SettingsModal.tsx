import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  Download,
  Globe,
  LogOut,
  Monitor,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { UpdateState } from '../game/AppUpdater';
import { REALISM_PRESETS } from '../game/data';
import { HamoosaGraphics } from '../game/HamoosaGraphics';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { PerformancePanel } from './PerformancePanel';
import type {
  AudioProfilerStats,
  AudioStressTestReport,
  CommanderRole,
  MusicState,
} from '../game/audio/types';
import type { FullPerformanceExport } from '../game/graphics/PerformanceAnalyzer';
import type {
  BenchmarkResult,
  BenchmarkScenarioId,
  FormationType,
  PerformanceMetrics,
  PerformanceProfileId,
} from '../game/performance/types';
import { SaveManager } from '../game/SaveManager';
import type {
  GameSettings,
  PlatformType,
  QualityTier,
  RainIntensity,
  RealismLevel,
  SeasonId,
  ShadowTier,
  TargetFps,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  platform: PlatformType;
  updateState: UpdateState;
  onCheckUpdate: () => void;
  onForceUpdate: () => void;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onSetPlatform: (p: PlatformType) => void;
  onToggleTouchEdit: () => void;
  onResetRunOnly: () => void;
  onGetAudioStats?: () => AudioProfilerStats | null;
  onRunAudioStressTest?: (soldiers: number, scenario: string) => AudioStressTestReport | null;
  onPreviewMusic?: (state: MusicState) => void;
  onPreviewCommander?: (role: CommanderRole) => void;
  cloudUser?: User | null;
  cloudSyncing?: boolean;
  lastCloudSyncAt?: number | null;
  cloudError?: string | null;
  onGoogleSignIn?: () => void;
  onManualCloudSync?: () => void;
  onSignOut?: () => void;
  activeFormation?: FormationType;
  performanceProfile?: PerformanceProfileId;
  showPerfOverlay?: boolean;
  onSetPerformanceProfile?: (p: PerformanceProfileId) => void;
  onSetFormation?: (f: FormationType) => void;
  onTogglePerfOverlay?: (show: boolean) => void;
  onGetPerfMetrics?: () => PerformanceMetrics | null;
  onRunStressTest?: (scenario: BenchmarkScenarioId) => Promise<BenchmarkResult | null>;
  onExportPerfReport?: () => FullPerformanceExport | null;
}

export function SettingsModal({
  settings,
  platform,
  updateState,
  onCheckUpdate,
  onForceUpdate,
  onClose,
  onUpdateSettings,
  onSetPlatform,
  onToggleTouchEdit,
  onResetRunOnly,
  onGetAudioStats,
  onRunAudioStressTest,
  onPreviewMusic,
  onPreviewCommander,
  cloudUser,
  cloudSyncing,
  lastCloudSyncAt,
  cloudError,
  onGoogleSignIn,
  onManualCloudSync,
  onSignOut,
  activeFormation,
  performanceProfile,
  showPerfOverlay,
  onSetPerformanceProfile,
  onSetFormation,
  onTogglePerfOverlay,
  onGetPerfMetrics,
  onRunStressTest,
  onExportPerfReport,
}: SettingsModalProps) {
  const isAr = settings.language === 'ar';
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportSave = () => {
    try {
      const json = SaveManager.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hamousa-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupNotice({
        kind: 'ok',
        text: isAr ? 'تم تصدير ملف الحفظ (JSON) بنجاح.' : 'Backup JSON exported successfully.',
      });
    } catch {
      setBackupNotice({
        kind: 'err',
        text: isAr ? 'تعذر تصدير ملف الحفظ.' : 'Could not export backup.',
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = SaveManager.importBackupJson(text);
      if (res.ok) {
        setBackupNotice({
          kind: 'ok',
          text: isAr
            ? 'تم استيراد الحفظ بنجاح! جاري إعادة تحميل الصفحة...'
            : 'Backup imported! Reloading page...',
        });
        window.setTimeout(() => window.location.reload(), 700);
      } else {
        setBackupNotice({
          kind: 'err',
          text: isAr ? 'ملف JSON غير صالح.' : 'Invalid JSON backup file.',
        });
      }
    } catch {
      setBackupNotice({
        kind: 'err',
        text: isAr ? 'تعذر قراءة الملف.' : 'Failed to read file.',
      });
    }
  };

  const presets: { id: RealismLevel; labelAr: string; labelEn: string }[] = [
    { id: 'ultra_low', labelAr: 'ضعيفة جداً', labelEn: 'Ultra Low' },
    { id: 'low', labelAr: 'خفيفة', labelEn: 'Low' },
    { id: 'medium', labelAr: 'متوسطة', labelEn: 'Medium' },
    { id: 'high', labelAr: 'عالية', labelEn: 'High' },
    { id: 'cinematic', labelAr: 'فائقة جداً', labelEn: 'Cinematic' },
  ];

  const shadowTiers: { id: ShadowTier; ar: string; en: string }[] = [
    { id: 'off', ar: 'إيقاف', en: 'Off' },
    { id: 'low', ar: 'منخفضة', en: 'Low' },
    { id: 'medium', ar: 'متوسطة', en: 'Med' },
    { id: 'high', ar: 'عالية', en: 'High' },
    { id: 'ultra', ar: 'فائقة', en: 'Ultra' },
  ];

  const qualityTiers: { id: QualityTier; ar: string; en: string }[] = [
    { id: 'low', ar: 'خفيفة', en: 'Low' },
    { id: 'medium', ar: 'متوسطة', en: 'Med' },
    { id: 'high', ar: 'عالية', en: 'High' },
    { id: 'ultra', ar: 'فائقة', en: 'Ultra' },
  ];

  const fpsOptions: TargetFps[] = [30, 60, 120];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-400/30 bg-[#121821] p-5 shadow-2xl game-scroll">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-lg font-bold text-amber-300">
            {isAr ? 'الإعدادات والواقعية' : 'Settings & Realism'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          {/* Google Account & Cloud Save */}
          <div className="rounded-xl border border-emerald-400/35 bg-[#0e1c1a] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
                <Cloud className="h-4 w-4 shrink-0" />
                <span>
                  {isAr ? 'حساب جوجل والحفظ السحابي' : 'Google Account & Cloud Save'}
                </span>
              </div>
              {cloudUser && (
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  {cloudSyncing
                    ? isAr ? 'جارٍ الحفظ...' : 'Syncing...'
                    : isAr ? 'متصل ✓' : 'Synced ✓'}
                </span>
              )}
            </div>

            {cloudUser ? (
              <>
                <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-black/25 p-2">
                  {cloudUser.photoURL && (
                    <img
                      src={cloudUser.photoURL}
                      alt=""
                      className="h-9 w-9 rounded-full border border-emerald-400/50 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 text-[11px]">
                    <div className="truncate font-bold text-white">
                      {cloudUser.displayName || 'Player'}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {cloudUser.email}
                    </div>
                  </div>
                </div>
                {lastCloudSyncAt && (
                  <div className="text-[10px] text-emerald-200/80 tabular-nums">
                    {isAr
                      ? `آخر حفظ سحابي: ${new Date(lastCloudSyncAt).toLocaleTimeString('ar-SA')}`
                      : `Last synced: ${new Date(lastCloudSyncAt).toLocaleTimeString()}`}
                  </div>
                )}
                {cloudError && (
                  <div className="text-[10px] text-rose-300">{cloudError}</div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={onManualCloudSync}
                    className="flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>{isAr ? 'حفظ بالسحابة الآن' : 'Sync Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-rose-400 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-300">
                  {isAr
                    ? 'سجّل الدخول بحساب جوجل لحفظ جميع أرقامك وجيشك وقلاعك تلقائياً في السحابة.'
                    : 'Sign in with Google to automatically back up all your progress to the cloud.'}
                </p>
                {cloudError && (
                  <div className="text-[10px] text-rose-300">{cloudError}</div>
                )}
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-extrabold text-slate-900 hover:bg-amber-50 cursor-pointer"
                >
                  <Cloud className="h-4 w-4 text-sky-600" />
                  <span>{isAr ? 'تسجيل الدخول بحساب جوجل' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Language switcher */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              {isAr ? 'اللغة' : 'Language'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'ar' })}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  isAr
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                العربية (RTL)
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'en' })}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  !isAr
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                English (LTR)
              </button>
            </div>
          </div>

          {/* Platform switcher */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              {isAr ? 'منصة التحكم' : 'Platform'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetPlatform('desktop')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  platform === 'desktop'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Monitor className="h-4 w-4" />
                <span>{isAr ? 'كمبيوتر' : 'Desktop'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetPlatform('android')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  platform === 'android'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>{isAr ? 'أندرويد' : 'Android'}</span>
              </button>
            </div>
            {platform === 'android' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onToggleTouchEdit();
                }}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#1a222e] py-2 text-xs font-semibold text-amber-300 hover:border-amber-400 cursor-pointer"
              >
                {isAr ? 'تعديل حجم وموضع عصا التحكم والكاميرا' : 'Customize touch controls'}
              </button>
            )}
          </div>

          {/* REALISM LEVEL Presets */}
          <div className="rounded-xl border border-amber-400/25 bg-[#171f2b] p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isAr ? 'مستوى الواقعية (REALISM LEVEL)' : 'REALISM LEVEL'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    HamoosaGraphics.setQuality(p.id);
                    onUpdateSettings(REALISM_PRESETS[p.id]);
                  }}
                  className={`rounded-lg border px-2 py-2 text-[11px] font-bold cursor-pointer ${
                    settings.realismLevel === p.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {isAr ? p.labelAr : p.labelEn}
                </button>
              ))}
            </div>

            {/* Independent Graphics Controls */}
            <div className="mt-3 space-y-2.5 border-t border-slate-800 pt-3 text-[11px]">
              {/* Shadows */}
              <div>
                <div className="mb-1 text-slate-300">{isAr ? 'جودة الظلال' : 'Shadow Quality'}</div>
                <div className="grid grid-cols-5 gap-1">
                  {shadowTiers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ shadowQuality: t.id })}
                      className={`rounded border py-1 font-semibold cursor-pointer ${
                        settings.shadowQuality === t.id
                          ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                          : 'border-slate-700 bg-slate-900/70 text-slate-400'
                      }`}
                    >
                      {isAr ? t.ar : t.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Textures */}
              <div>
                <div className="mb-1 text-slate-300">{isAr ? 'دقة الخامات والنتوءات' : 'Texture & Bump Detail'}</div>
                <div className="grid grid-cols-4 gap-1">
                  {qualityTiers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ textureQuality: t.id })}
                      className={`rounded border py-1 font-semibold cursor-pointer ${
                        settings.textureQuality === t.id
                          ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                          : 'border-slate-700 bg-slate-900/70 text-slate-400'
                      }`}
                    >
                      {isAr ? t.ar : t.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lighting & Effects */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'الإضاءة والمشاعل' : 'Lighting'}</div>
                  <select
                    value={settings.lightingQuality}
                    onChange={(e) =>
                      onUpdateSettings({ lightingQuality: e.target.value as QualityTier })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
                  >
                    {qualityTiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {isAr ? t.ar : t.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'المؤثرات والغبار' : 'Effects'}</div>
                  <select
                    value={settings.effectsQuality}
                    onChange={(e) =>
                      onUpdateSettings({ effectsQuality: e.target.value as QualityTier })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
                  >
                    {qualityTiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {isAr ? t.ar : t.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Detail Density & FPS Target */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'كثافة التفاصيل البيئية' : 'World Detail Density'}</div>
                  <select
                    value={settings.detailDensity}
                    onChange={(e) =>
                      onUpdateSettings({ detailDensity: e.target.value as QualityTier })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
                  >
                    {qualityTiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {isAr ? t.ar : t.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'هدف الإطارات (FPS)' : 'Target FPS'}</div>
                  <div className="grid grid-cols-3 gap-1">
                    {fpsOptions.map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => onUpdateSettings({ targetFps: fps })}
                        className={`rounded border py-1.5 font-mono font-bold cursor-pointer ${
                          settings.targetFps === fps
                            ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                            : 'border-slate-700 bg-slate-900/70 text-slate-400'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Resolution Scale */}
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">
                    {isAr ? 'دقة العرض (Resolution Scale)' : 'Resolution Scale'}
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {Math.round(settings.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.5}
                  step={0.05}
                  value={settings.resolutionScale}
                  onChange={(e) =>
                    onUpdateSettings({ resolutionScale: Number(e.target.value) })
                  }
                  className="w-full accent-amber-400"
                />
                <label className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 cursor-pointer">
                  <span className="font-semibold text-slate-200">
                    {isAr ? 'دقة ديناميكية تلقائية (تقليل اللاج)' : 'Dynamic Resolution (Auto FPS)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.dynamicResolution !== false}
                    onChange={(e) =>
                      onUpdateSettings({ dynamicResolution: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>
              </div>

              {/* Day/Night Cycle Toggle */}
              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 cursor-pointer">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  {isAr ? 'دورة الليل والنهار التلقائية' : 'Automatic Day/Night Cycle'}
                </span>
                <input
                  type="checkbox"
                  checked={settings.dayNightCycle}
                  onChange={(e) => onUpdateSettings({ dayNightCycle: e.target.checked })}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              {/* 4 Seasons & Winter Rain Intensity Branches */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'الموسم (الطقس)' : 'Season'}</div>
                  <select
                    value={settings.seasonMode}
                    onChange={(e) =>
                      onUpdateSettings({ seasonMode: e.target.value as SeasonId | 'auto' })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
                  >
                    <option value="auto">{isAr ? 'تلقائي (4 مواسم)' : 'Auto (4 Seasons)'}</option>
                    <option value="spring">{isAr ? 'الربيع' : 'Spring'}</option>
                    <option value="summer">{isAr ? 'الصيف' : 'Summer'}</option>
                    <option value="autumn">{isAr ? 'الخريف' : 'Autumn'}</option>
                    <option value="winter">{isAr ? 'الشتاء (برد وأمطار)' : 'Winter (Cold & Rain)'}</option>
                  </select>
                </div>
                <div>
                  <div className="mb-1 text-slate-300">{isAr ? 'شدة أمطار الشتاء' : 'Winter Rain'}</div>
                  <select
                    value={settings.winterRainMode}
                    onChange={(e) =>
                      onUpdateSettings({ winterRainMode: e.target.value as RainIntensity | 'auto' })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-200"
                  >
                    <option value="auto">{isAr ? 'تلقائي' : 'Auto'}</option>
                    <option value="none">{isAr ? 'بدون مطر' : 'Dry'}</option>
                    <option value="light">{isAr ? 'مطر خفيف (-5% سرعة)' : 'Light Rain'}</option>
                    <option value="medium">{isAr ? 'مطر متوسط (-10% قوة)' : 'Medium Rain'}</option>
                    <option value="heavy">{isAr ? 'عاصفة شديدة (-20% قوة)' : 'Heavy Storm'}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Advanced 3D Audio System Settings & Stress Test */}
          <AudioSettingsPanel
            audioSettings={settings.audioSettings}
            isAr={isAr}
            onChange={(audioSettings) =>
              onUpdateSettings({
                audioSettings,
                sfxVolume: audioSettings.volumes.combat,
                musicVolume: audioSettings.volumes.music,
              })
            }
            onGetStats={onGetAudioStats}
            onRunStressTest={onRunAudioStressTest}
            onPreviewMusic={onPreviewMusic}
            onPreviewCommander={onPreviewCommander}
          />

          {/* Camera Sensitivity Slider */}
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-300">{isAr ? 'حساسية الكاميرا' : 'Camera Sensitivity'}</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {settings.cameraSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) =>
                onUpdateSettings({ cameraSensitivity: Number(e.target.value) })
              }
              className="w-full accent-amber-400"
            />
          </div>

          {/* Camera Follow King Toggle */}
          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#171f2b] px-3 py-2 text-xs cursor-pointer">
            <span className="font-semibold text-slate-200">
              {isAr ? 'متابعة الكاميرا للملك تلقائياً' : 'Camera follows King'}
            </span>
            <input
              type="checkbox"
              checked={settings.cameraFollowKing}
              onChange={(e) => onUpdateSettings({ cameraFollowKing: e.target.checked })}
              className="h-4 w-4 accent-amber-400"
            />
          </label>

          {/* Free Live Website Mode & Version Refresh */}
          <div className="rounded-xl border border-cyan-400/35 bg-[#0e1c28] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-200">
                <Globe className="h-4 w-4 text-cyan-300" />
                <span>{isAr ? 'نسخة الموقع المباشر (مجاني بدون تحميل تطبيق)' : 'Live Website Edition (Free Web)'}</span>
              </div>
              <span className="rounded bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                v{updateState.currentVersion}
              </span>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-300">
              {isAr
                ? 'تم تحويل اللعبة للعمل والنشر كموقع ويب مجاني بالكامل (روابط نسبية ./). أي تحديث ينزل على الموقع يظهر لك تلقائياً في المتصفح بدون الحاجة لتحميل أو تثبيت تطبيق.'
                : 'Runs as a pure free website with relative web paths (./). Every update goes live directly in your browser with no app install required.'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCheckUpdate}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:border-amber-400 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
                <span>{isAr ? 'فحص التحديثات' : 'Check Updates'}</span>
              </button>
              <button
                type="button"
                onClick={onForceUpdate}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{isAr ? 'تحديث الصفحة الآن' : 'Refresh Site'}</span>
              </button>
            </div>

            <div className="border-t border-cyan-400/20 pt-2.5 space-y-2">
              <div className="text-[11px] font-bold text-slate-200">
                {isAr ? 'النسخ الاحتياطي للحفظ (LocalStorage / JSON)' : 'Local Save Backup (JSON)'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportSave}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-[11px] font-bold text-slate-100 hover:border-amber-400 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-300" />
                  <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-[11px] font-bold text-slate-100 hover:border-amber-400 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-300" />
                  <span>{isAr ? 'استيراد JSON' : 'Import JSON'}</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
              {backupNotice && (
                <div
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                    backupNotice.kind === 'ok'
                      ? 'border border-emerald-500/40 bg-emerald-950/45 text-emerald-200'
                      : 'border border-red-500/40 bg-red-950/45 text-red-200'
                  }`}
                >
                  {backupNotice.text}
                </div>
              )}
            </div>

            {updateState.updateAvailable && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/50 bg-amber-950/45 px-2.5 py-2 text-[11px]">
                <span className="font-semibold text-amber-200">
                  {isAr
                    ? `يتوفر إصدار v${updateState.latestVersion} — اضغط لتحديث الموقع`
                    : `v${updateState.latestVersion} available — refresh to update`}
                </span>
                <button
                  type="button"
                  onClick={onForceUpdate}
                  className="rounded bg-amber-500 px-2.5 py-1 text-[10px] font-extrabold text-[#11151b] cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'تحديث' : 'Update'}
                </button>
              </div>
            )}
          </div>

          {/* Extreme Performance Optimization, Squads, Formations & Benchmarks */}
          <PerformancePanel
            isAr={isAr}
            activeProfile={performanceProfile ?? settings.performanceProfile ?? 'auto'}
            activeFormation={activeFormation ?? settings.activeFormation ?? 'follow'}
            showOverlay={showPerfOverlay ?? settings.showPerfOverlay ?? false}
            onSetProfile={(p) => onSetPerformanceProfile?.(p)}
            onSetFormation={(f) => onSetFormation?.(f)}
            onToggleOverlay={(show) => onTogglePerfOverlay?.(show)}
            onGetMetrics={onGetPerfMetrics}
            onRunStressTest={onRunStressTest}
            onExportReport={onExportPerfReport}
          />

          {/* Reset Current Run Only (Preserves Permanent Achievements, Gems & Settings!) */}
          <div className="border-t border-slate-800 pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? 'بدء جولة جديدة (يحفظ الإنجازات الدائمة والإعدادات)'
                    : 'Start New Run (keeps permanent achievements & settings)'}
                </span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/50 bg-red-950/50 p-2.5">
                <span className="text-xs text-red-200">
                  {isAr ? 'إعادة الجولة الحالية فقط؟' : 'Reset current campaign run only?'}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetRunOnly();
                      onClose();
                    }}
                    className="rounded-md bg-red-600 px-3 py-1 text-xs font-bold text-white cursor-pointer"
                  >
                    {isAr ? 'نعم' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md bg-slate-700 px-3 py-1 text-xs text-slate-200 cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
