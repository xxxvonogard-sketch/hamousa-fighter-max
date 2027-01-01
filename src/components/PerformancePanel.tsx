import { useEffect, useState } from 'react';
import { Activity, Cpu, Download, Gauge, Play, Shield, Zap } from 'lucide-react';
import type { FullPerformanceExport } from '../game/graphics/PerformanceAnalyzer';
import {
  FORMATION_META,
  type BenchmarkResult,
  type BenchmarkScenarioId,
  type FormationType,
  type PerformanceMetrics,
  type PerformanceProfileId,
} from '../game/performance/types';

interface PerformancePanelProps {
  isAr: boolean;
  activeProfile: PerformanceProfileId;
  activeFormation: FormationType;
  showOverlay: boolean;
  onSetProfile: (p: PerformanceProfileId) => void;
  onSetFormation: (f: FormationType) => void;
  onToggleOverlay: (show: boolean) => void;
  onGetMetrics?: () => PerformanceMetrics | null;
  onRunStressTest?: (scenario: BenchmarkScenarioId) => Promise<BenchmarkResult | null>;
  onExportReport?: () => FullPerformanceExport | null;
}

const BENCH_SCENARIOS: { id: BenchmarkScenarioId; ar: string; en: string }[] = [
  { id: 'king_only', ar: 'الملك فقط', en: 'King' },
  { id: 'king_20', ar: '+20 جندي', en: '+20' },
  { id: 'king_50', ar: '+50 جندي', en: '+50' },
  { id: 'king_100', ar: '+100 جندي', en: '+100' },
  { id: 'king_200', ar: '+200 جندي', en: '+200' },
  { id: 'king_500', ar: '+500 جندي', en: '+500' },
  { id: 'army_battle', ar: 'معركة 120×80', en: '120v80' },
];

export function PerformancePanel({
  isAr,
  activeProfile,
  activeFormation,
  showOverlay,
  onSetProfile,
  onSetFormation,
  onToggleOverlay,
  onGetMetrics,
  onRunStressTest,
  onExportReport,
}: PerformancePanelProps) {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [testingId, setTestingId] = useState<BenchmarkScenarioId | null>(null);
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [exportedReport, setExportedReport] = useState<FullPerformanceExport | null>(null);

  useEffect(() => {
    if (!onGetMetrics) return;
    const poll = () => {
      const m = onGetMetrics();
      if (m) setMetrics(m);
    };
    poll();
    const iv = window.setInterval(poll, 500);
    return () => window.clearInterval(iv);
  }, [onGetMetrics]);

  const handleRunTest = async (id: BenchmarkScenarioId) => {
    if (!onRunStressTest || testingId) return;
    setTestingId(id);
    try {
      const res = await onRunStressTest(id);
      if (res) {
        setResults((prev) => [res, ...prev.filter((r) => r.id !== res.id)].slice(0, 7));
      }
    } finally {
      setTestingId(null);
    }
  };

  const profiles: { id: PerformanceProfileId; ar: string; en: string }[] = [
    { id: 'auto', ar: 'تلقائي', en: 'Auto' },
    { id: 'low', ar: 'خفيف 30fps', en: 'Low' },
    { id: 'medium', ar: 'متوازن 60fps', en: 'Medium' },
    { id: 'high', ar: 'عالي 60+', en: 'High' },
  ];

  const totalLod = metrics
    ? Math.max(1, metrics.lodCounts.reduce((a, b) => a + b, 0))
    : 1;

  return (
    <div className="rounded-xl border border-cyan-500/35 bg-[#0c151f] p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-300">
          <Gauge className="h-4 w-4 shrink-0" />
          <span>
            {isAr ? 'تحسين الأداء الفائق والفرق والتشكيلات' : 'Performance, Squads & Formations'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onToggleOverlay(!showOverlay)}
          className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
            showOverlay
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-cyan-400/50'
          }`}
        >
          {showOverlay
            ? isAr ? 'إخفاء العداد الحي' : 'Hide Live HUD'
            : isAr ? 'إظهار العداد الحي' : 'Show Live HUD'}
        </button>
      </div>

      {/* Hardware Profile Selector */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-300">
          <span className="flex items-center gap-1">
            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
            {isAr ? 'ملف الأداء والجودة' : 'Quality Profile'}
          </span>
          {metrics && (
            <span className="text-[10px] font-normal text-cyan-200/80">
              {metrics.hardwareSummary}
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSetProfile(p.id)}
              className={`rounded-lg border px-2 py-1.5 text-[10px] font-extrabold cursor-pointer ${
                activeProfile === p.id
                  ? 'border-cyan-300 bg-cyan-500/25 text-white'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              {isAr ? p.ar : p.en}
            </button>
          ))}
        </div>
      </div>

      {/* Army Formation Controller */}
      <div>
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-slate-300">
          <Shield className="h-3.5 w-3.5 text-amber-300" />
          <span>{isAr ? 'تشكيل حركة الجيش والفرق' : 'Army Squad Formation'}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {FORMATION_META.map((fm) => (
            <button
              key={fm.id}
              type="button"
              onClick={() => onSetFormation(fm.id)}
              className={`rounded-lg border px-2 py-1.5 text-[10px] font-extrabold cursor-pointer ${
                activeFormation === fm.id
                  ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              {isAr ? fm.labelAr : fm.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Live Real Diagnostics */}
      {metrics && (
        <div className="rounded-lg border border-slate-800 bg-black/30 p-2.5 space-y-2 text-[10px]">
          <div className="grid grid-cols-3 gap-1.5 tabular-nums">
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">FPS / P95</div>
              <div className="font-extrabold text-emerald-300">
                {metrics.avgFps} ({metrics.p95FrameMs}ms)
              </div>
            </div>
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">{isAr ? 'الجنود (مرئي)' : 'Units (Vis)'}</div>
              <div className="font-extrabold text-amber-300">
                {metrics.activeUnits} ({metrics.visibleSoldiers})
              </div>
            </div>
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">{isAr ? 'الفرق' : 'Squads'}</div>
              <div className="font-extrabold text-sky-300">{metrics.squadCount}</div>
            </div>
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">CPU / AI</div>
              <div className="font-extrabold text-white">
                {metrics.cpuStepMs} / {metrics.aiStepMs}ms
              </div>
            </div>
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">{isAr ? 'توفير الفحص' : 'Spatial Saved'}</div>
              <div className="font-extrabold text-emerald-300">
                {metrics.spatialChecksSavedPct}%
              </div>
            </div>
            <div className="rounded bg-slate-900/80 p-1.5">
              <div className="text-slate-400">{isAr ? 'كاش الملاحة' : 'Nav Cache'}</div>
              <div className="font-extrabold text-cyan-300">
                {metrics.navCacheHitRate}% ({metrics.navRequestsPerSec}/s)
              </div>
            </div>
          </div>

          {/* Real 5-tier AI LOD distribution bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[9px] text-slate-400 tabular-nums">
              <span>AI LOD: L0:{metrics.lodCounts[0]} L1:{metrics.lodCounts[1]} L2:{metrics.lodCounts[2]} L3:{metrics.lodCounts[3]} L4:{metrics.lodCounts[4]}</span>
              <span>
                {metrics.drawCalls} DC · {metrics.memoryUsedMb !== null ? `${metrics.memoryUsedMb}MB` : 'RAM N/A'}
              </span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="bg-emerald-400" style={{ width: `${(metrics.lodCounts[0] / totalLod) * 100}%` }} />
              <div className="bg-sky-400" style={{ width: `${(metrics.lodCounts[1] / totalLod) * 100}%` }} />
              <div className="bg-amber-400" style={{ width: `${(metrics.lodCounts[2] / totalLod) * 100}%` }} />
              <div className="bg-orange-500" style={{ width: `${(metrics.lodCounts[3] / totalLod) * 100}%` }} />
              <div className="bg-slate-500" style={{ width: `${(metrics.lodCounts[4] / totalLod) * 100}%` }} />
            </div>
            <div className="text-[9px] text-slate-400 tabular-nums">
              {isAr
                ? `إعادة استخدام المجمع: مقذوفات ${metrics.pooledProjectilesReused} · جسيمات ${metrics.pooledParticlesReused} · أصوات ${metrics.audioActiveVoices}`
                : `Pool reused: proj ${metrics.pooledProjectilesReused} · fx ${metrics.pooledParticlesReused} · voices ${metrics.audioActiveVoices}`}
            </div>
          </div>
        </div>
      )}

      {/* Real Stress Test Benchmarks */}
      {onRunStressTest && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-300">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {isAr ? 'اختبار ضغط الجيش الحقيقي على جهازك' : 'Live Device Stress Test'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {BENCH_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                disabled={testingId !== null}
                onClick={() => void handleRunTest(sc.id)}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  testingId === sc.id
                    ? 'border-amber-400 bg-amber-500/30 text-white'
                    : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-amber-400/60'
                }`}
              >
                <Play className="h-2.5 w-2.5" />
                <span>{isAr ? sc.ar : sc.en}</span>
              </button>
            ))}
          </div>

          {results.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-800 bg-black/35 p-1.5 game-scroll">
              <table className="w-full text-[9px] tabular-nums">
                <thead className="text-slate-400">
                  <tr>
                    <th className="text-start pb-1">{isAr ? 'الاختبار' : 'Test'}</th>
                    <th className="pb-1">FPS</th>
                    <th className="pb-1">Min</th>
                    <th className="pb-1">P95</th>
                    <th className="pb-1">AI ms</th>
                    <th className="pb-1">{isAr ? 'توفير' : 'Saved'}</th>
                  </tr>
                </thead>
                <tbody className="text-slate-200">
                  {results.map((r) => (
                    <tr key={r.id} className="border-t border-slate-800/70">
                      <td className="py-1 font-bold">{isAr ? r.labelAr : r.labelEn}</td>
                      <td className="text-center text-emerald-300 font-bold">{r.avgFps}</td>
                      <td className="text-center">{r.minFps}</td>
                      <td className="text-center">{r.p95FrameMs}</td>
                      <td className="text-center">{r.aiStepMs}</td>
                      <td className="text-center text-cyan-300">{r.spatialChecksSavedPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {onExportReport && (
        <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
          <button
            type="button"
            onClick={() => {
              const rep = onExportReport();
              if (rep) setExportedReport(rep);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isAr ? 'تصدير تقرير الأداء (performance.json)' : 'Export Report (performance.json)'}
            </span>
          </button>
          {exportedReport && (
            <div className="rounded-lg border border-slate-800 bg-black/35 px-2.5 py-1.5 text-[10px] text-slate-300 tabular-nums">
              {exportedReport.performance.sample_count ? (
                <div>
                  {isAr
                    ? `تم التصدير: متوسط ${exportedReport.performance.average_fps} FPS · ${exportedReport.performance.sample_count} عيّنة`
                    : `Exported: avg ${exportedReport.performance.average_fps} FPS · ${exportedReport.performance.sample_count} samples`}
                </div>
              ) : (
                <div>{isAr ? 'لا توجد عيّنات كافية بعد.' : 'No samples yet.'}</div>
              )}
              {exportedReport.issues.length > 0 && (
                <div className="mt-1 text-amber-300">
                  {exportedReport.issues.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Compact live floating FPS / Formation / LOD HUD chip when enabled by the player.
 */
export function LivePerfHudOverlay({
  isAr,
  getMetrics,
}: {
  isAr: boolean;
  getMetrics: () => PerformanceMetrics | null;
}) {
  const [m, setM] = useState<PerformanceMetrics | null>(null);
  useEffect(() => {
    const iv = window.setInterval(() => setM(getMetrics()), 450);
    return () => window.clearInterval(iv);
  }, [getMetrics]);

  if (!m) return null;
  return (
    <div className="pointer-events-none fixed left-2 bottom-20 z-30 rounded-lg border border-cyan-400/40 bg-[#0b131d]/88 px-2.5 py-1 text-[10px] font-bold text-cyan-200 shadow-lg tabular-nums">
      <div className="flex items-center gap-2">
        <Activity className="h-3 w-3 text-emerald-400" />
        <span className="text-emerald-300">{m.avgFps} FPS</span>
        <span className="text-slate-400">|</span>
        <span>{m.frameTimeMs}ms</span>
        <span className="text-slate-400">|</span>
        <span>{isAr ? `${m.activeUnits} وحدة` : `${m.activeUnits} units`}</span>
        <span className="text-slate-400">|</span>
        <span className="text-amber-300">{m.activeFormation}</span>
      </div>
    </div>
  );
}
