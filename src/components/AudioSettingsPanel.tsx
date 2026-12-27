import { useState } from 'react';
import { Activity, Music, Shield, Volume2 } from 'lucide-react';
import type {
  AudioBusId,
  AudioProfilerStats,
  AudioQualityTier,
  AudioSettingsState,
  AudioStressTestReport,
  CommanderRole,
  MusicState,
} from '../game/audio/types';

interface AudioSettingsPanelProps {
  audioSettings: AudioSettingsState;
  isAr: boolean;
  onChange: (next: AudioSettingsState) => void;
  onGetStats?: () => AudioProfilerStats | null;
  onRunStressTest?: (soldiers: number, scenario: string) => AudioStressTestReport | null;
  onPreviewMusic?: (state: MusicState) => void;
  onPreviewCommander?: (role: CommanderRole) => void;
}

const BUS_SLIDERS: { id: AudioBusId; ar: string; en: string }[] = [
  { id: 'master', ar: 'الصوت الرئيسي (Master)', en: 'Master Volume' },
  { id: 'music', ar: 'الموسيقى (Music)', en: 'Music Volume' },
  { id: 'combat', ar: 'القتال والحصار (Combat)', en: 'Combat Volume' },
  { id: 'soldiers', ar: 'الجنود والخطوات (Soldiers)', en: 'Soldier Volume' },
  { id: 'environment', ar: 'البيئة والطقس (Environment)', en: 'Environment Volume' },
  { id: 'ui', ar: 'واجهة المستخدم (UI)', en: 'UI Volume' },
  { id: 'notifications', ar: 'الإشعارات والقادة (Notifications)', en: 'Notification Volume' },
];

const MUSIC_STATES: { id: MusicState; ar: string; en: string }[] = [
  { id: 'kingdom_building', ar: 'بناء', en: 'Build' },
  { id: 'exploration', ar: 'استكشاف', en: 'Explore' },
  { id: 'espionage', ar: 'تجسس', en: 'Spy' },
  { id: 'siege', ar: 'حصار', en: 'Siege' },
  { id: 'combat', ar: 'قتال', en: 'Combat' },
  { id: 'royal_palace', ar: 'القصر', en: 'Palace' },
  { id: 'night_ambience', ar: 'الليل', en: 'Night' },
  { id: 'victory', ar: 'نصر', en: 'Victory' },
  { id: 'defeat', ar: 'هزيمة', en: 'Defeat' },
];

const COMMANDERS: { id: CommanderRole; ar: string; en: string }[] = [
  { id: 'king', ar: 'الملك', en: 'King' },
  { id: 'army_commander', ar: 'الجيش', en: 'Army' },
  { id: 'infantry_commander', ar: 'المشاة', en: 'Infantry' },
  { id: 'cavalry_commander', ar: 'الفرسان', en: 'Cavalry' },
  { id: 'archer_commander', ar: 'الرماة', en: 'Archers' },
];

export function AudioSettingsPanel({
  audioSettings,
  isAr,
  onChange,
  onGetStats,
  onRunStressTest,
  onPreviewMusic,
  onPreviewCommander,
}: AudioSettingsPanelProps) {
  const [stats, setStats] = useState<AudioProfilerStats | null>(null);
  const [report, setReport] = useState<AudioStressTestReport | null>(null);

  const setVolume = (id: AudioBusId, val: number) => {
    onChange({
      ...audioSettings,
      volumes: { ...audioSettings.volumes, [id]: val },
    });
  };

  const setLimit = <K extends keyof AudioSettingsState['limits']>(key: K, val: number) => {
    onChange({
      ...audioSettings,
      limits: { ...audioSettings.limits, [key]: val },
    });
  };

  const triggerTest = (count: number, scenario: string) => {
    const res = onRunStressTest?.(count, scenario) ?? null;
    setReport(res);
    setStats(onGetStats?.() ?? null);
  };

  return (
    <div className="rounded-xl border border-cyan-400/30 bg-[#101824] p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
          <Volume2 className="h-4 w-4" />
          <span>
            {isAr
              ? 'نظام الصوت ثلاثي الأبعاد المتقدم (7 ناقلات)'
              : 'Advanced 3D Spatial Audio System (7 Buses)'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setStats(onGetStats?.() ?? null)}
          className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-cyan-400 cursor-pointer"
        >
          {isAr ? 'قياس الأداء' : 'Sample Stats'}
        </button>
      </div>

      {/* 7 Bus Volumes */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {BUS_SLIDERS.map((b) => (
          <div key={b.id}>
            <div className="mb-0.5 flex justify-between text-[10px]">
              <span className="text-slate-300">{isAr ? b.ar : b.en}</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {Math.round(audioSettings.volumes[b.id] * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioSettings.volumes[b.id]}
              onChange={(e) => setVolume(b.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        ))}
      </div>

      {/* Spatial & Quality Toggles */}
      <div className="grid grid-cols-1 gap-1.5 border-t border-slate-800 pt-2.5 text-[11px] sm:grid-cols-2">
        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 cursor-pointer">
          <span className="text-slate-200">{isAr ? 'الصوت المكاني 3D' : 'Spatial Audio 3D'}</span>
          <input
            type="checkbox"
            checked={audioSettings.spatialAudioEnabled}
            onChange={(e) => onChange({ ...audioSettings, spatialAudioEnabled: e.target.checked })}
            className="h-3.5 w-3.5 accent-cyan-400"
          />
        </label>

        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 cursor-pointer">
          <span className="text-slate-200">{isAr ? 'أصوات البيئة والطقس' : 'Ambient Audio'}</span>
          <input
            type="checkbox"
            checked={audioSettings.ambientAudioEnabled}
            onChange={(e) => onChange({ ...audioSettings, ambientAudioEnabled: e.target.checked })}
            className="h-3.5 w-3.5 accent-cyan-400"
          />
        </label>

        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 cursor-pointer">
          <span className="text-slate-200">
            {isAr ? 'تقليل أصوات الخلفية' : 'Reduce Background'}
          </span>
          <input
            type="checkbox"
            checked={audioSettings.reduceBackgroundSounds}
            onChange={(e) =>
              onChange({ ...audioSettings, reduceBackgroundSounds: e.target.checked })
            }
            className="h-3.5 w-3.5 accent-cyan-400"
          />
        </label>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1">
          <span className="text-slate-200">{isAr ? 'جودة الصوت' : 'Audio Quality'}</span>
          <select
            value={audioSettings.audioQuality}
            onChange={(e) =>
              onChange({ ...audioSettings, audioQuality: e.target.value as AudioQualityTier })
            }
            className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200"
          >
            <option value="low">{isAr ? 'خفيفة' : 'Low'}</option>
            <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
            <option value="high">{isAr ? 'عالية (HRTF)' : 'High (HRTF)'}</option>
          </select>
        </div>
      </div>

      {/* Configurable Performance Limits */}
      <div className="border-t border-slate-800 pt-2.5">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold text-amber-300">
          <Shield className="h-3 w-3" />
          <span>{isAr ? 'حدود الأداء وتجميع الأصوات (Audio Pool)' : 'Configurable Voice Pool Limits'}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[10px] tabular-nums sm:grid-cols-3">
          <label className="rounded border border-slate-800 bg-slate-900/60 px-2 py-1">
            <span className="text-slate-400">MAX_GLOBAL</span>
            <input
              type="number"
              min={8}
              max={64}
              value={audioSettings.limits.MAX_GLOBAL_AUDIO_VOICES}
              onChange={(e) => setLimit('MAX_GLOBAL_AUDIO_VOICES', Number(e.target.value) || 28)}
              className="mt-0.5 w-full rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-100"
            />
          </label>
          <label className="rounded border border-slate-800 bg-slate-900/60 px-2 py-1">
            <span className="text-slate-400">MAX_COMBAT</span>
            <input
              type="number"
              min={4}
              max={32}
              value={audioSettings.limits.MAX_COMBAT_AUDIO_VOICES}
              onChange={(e) => setLimit('MAX_COMBAT_AUDIO_VOICES', Number(e.target.value) || 12)}
              className="mt-0.5 w-full rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-100"
            />
          </label>
          <label className="rounded border border-slate-800 bg-slate-900/60 px-2 py-1">
            <span className="text-slate-400">DISTANCE_LIMIT</span>
            <input
              type="number"
              min={24}
              max={180}
              value={audioSettings.limits.AUDIO_DISTANCE_LIMIT}
              onChange={(e) => setLimit('AUDIO_DISTANCE_LIMIT', Number(e.target.value) || 72)}
              className="mt-0.5 w-full rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-100"
            />
          </label>
        </div>
      </div>

      {/* Music & Commander Quick Preview */}
      {onPreviewMusic && (
        <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
            <Music className="h-3 w-3 text-cyan-300" />
            <span>{isAr ? 'معاينة حالات الموسيقى الديناميكية:' : 'Preview Music States:'}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {MUSIC_STATES.map((ms) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => onPreviewMusic(ms.id)}
                className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-cyan-400 cursor-pointer"
              >
                {isAr ? ms.ar : ms.en}
              </button>
            ))}
          </div>
        </div>
      )}

      {onPreviewCommander && (
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-slate-300">
            {isAr ? 'معاينة نداءات الملك والقادة (أولوية عالية):' : 'Preview Commander Calls:'}
          </div>
          <div className="flex flex-wrap gap-1">
            {COMMANDERS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onPreviewCommander(c.id)}
                className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                {isAr ? c.ar : c.en}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stress Tests & Profiler */}
      {onRunStressTest && (
        <div className="border-t border-slate-800 pt-2.5 space-y-2">
          <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-300">
            <Activity className="h-3.5 w-3.5" />
            <span>
              {isAr ? 'اختبار الضغط الحي (1 / 100 / 500 / 1000 جندي)' : 'Live Stress Test Benchmark'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
            {[
              { n: 1, s: 'single', ar: '1 جندي', en: '1' },
              { n: 100, s: 'army100', ar: '100', en: '100' },
              { n: 500, s: 'army500', ar: '500', en: '500' },
              { n: 1000, s: 'army1000', ar: '1000', en: '1000' },
              { n: 180, s: 'siege', ar: 'حصار', en: 'Siege' },
              { n: 80, s: 'rain', ar: 'مطر غزير', en: 'Rain' },
            ].map((tc) => (
              <button
                key={tc.s}
                type="button"
                onClick={() => triggerTest(tc.n, tc.s)}
                className="rounded border border-emerald-400/40 bg-emerald-500/10 px-1.5 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                {isAr ? tc.ar : tc.en}
              </button>
            ))}
          </div>

          {report && (
            <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-2 text-[10px] tabular-nums space-y-0.5">
              <div className="flex justify-between font-bold">
                <span className={report.passed ? 'text-emerald-300' : 'text-rose-300'}>
                  {isAr
                    ? `نتيجة اختبار (${report.soldiersSimulated} جندي): ${report.passed ? 'ناجح ✓' : 'تجاوز الحد'}`
                    : `Result (${report.soldiersSimulated}): ${report.passed ? 'PASS ✓' : 'LIMIT'}`}
                </span>
                <span className="text-amber-300">CPU: {report.cpuMs}ms</span>
              </div>
              <div className="text-slate-300">
                {isAr
                  ? `الأصوات النشطة: ${report.voicesActive} · الذروة: ${report.voicesPeak} · المصفاة: ${report.voicesCulled} · الكمون: ${report.latencyMs}ms · كبح التشويه: ${report.clippingDb}dB`
                  : `Active: ${report.voicesActive} · Peak: ${report.voicesPeak} · Culled: ${report.voicesCulled} · Latency: ${report.latencyMs}ms · Limiter: ${report.clippingDb}dB`}
              </div>
            </div>
          )}

          {stats && !report && (
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-[10px] text-slate-300 tabular-nums">
              {isAr
                ? `الحالة: ${stats.contextState} · الأصوات النشطة: ${stats.activeVoices} · الكمون: ${stats.estimatedLatencyMs}ms · الموسيقى: ${stats.currentMusicState} · المنطقة: ${stats.currentZone}`
                : `State: ${stats.contextState} · Active: ${stats.activeVoices} · Latency: ${stats.estimatedLatencyMs}ms · Music: ${stats.currentMusicState} · Zone: ${stats.currentZone}`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
