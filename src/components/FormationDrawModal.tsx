import { useEffect, useRef, useState } from 'react';
import { Circle, Crown, Eraser, Pencil, Square, Triangle, X } from 'lucide-react';
import type { FormationPoint, LangCode } from '../game/types';

interface FormationDrawModalProps {
  initialPoints: FormationPoint[];
  lang: LangCode;
  onSave: (points: FormationPoint[]) => void;
  onClose: () => void;
}

export function FormationDrawModal({
  initialPoints,
  lang,
  onSave,
  onClose,
}: FormationDrawModalProps) {
  const isAr = lang === 'ar';
  const size = 280;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [points, setPoints] = useState<FormationPoint[]>(initialPoints);

  const normalizePreset = (pts: FormationPoint[]) => setPoints(pts);

  const applyCircle = () => {
    const pts: FormationPoint[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * 0.9, z: Math.sin(a) * 0.9 });
    }
    normalizePreset(pts);
  };

  const applyRect = () => {
    const pts: FormationPoint[] = [];
    const s = 0.95;
    for (let i = -2; i <= 2; i++) pts.push({ x: i * 0.42, z: -s });
    for (let i = -2; i <= 2; i++) pts.push({ x: i * 0.42, z: s });
    for (let i = -1; i <= 1; i++) pts.push({ x: -s, z: i * 0.45 });
    for (let i = -1; i <= 1; i++) pts.push({ x: s, z: i * 0.45 });
    normalizePreset(pts);
  };

  const applyV = () => {
    const pts: FormationPoint[] = [];
    for (let i = -5; i <= 5; i++) {
      pts.push({ x: i * 0.22, z: Math.abs(i) * 0.22 - 0.55 });
    }
    normalizePreset(pts);
  };

  const applyArc = () => {
    const pts: FormationPoint[] = [];
    for (let i = 0; i < 14; i++) {
      const a = Math.PI * 0.12 + (i / 13) * Math.PI * 0.76;
      pts.push({ x: Math.cos(a) * 1.0, z: -Math.sin(a) * 0.95 });
    }
    normalizePreset(pts);
  };

  const toNorm = (clientX: number, clientY: number): FormationPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const z = ((clientY - rect.top) / rect.height) * 2 - 1;
    return {
      x: Math.max(-1.4, Math.min(1.4, x * 1.25)),
      z: Math.max(-1.4, Math.min(1.4, z * 1.25)),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0c131d';
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric guide rings around King
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    for (const r of [42, 82, 118]) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw line & soldier nodes
    if (points.length > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((p, idx) => {
        const px = size / 2 + (p.x / 1.25) * (size / 2);
        const py = size / 2 + (p.z / 1.25) * (size / 2);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      for (const p of points) {
        const px = size / 2 + (p.x / 1.25) * (size / 2);
        const py = size / 2 + (p.z / 1.25) * (size / 2);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // King gold emblem right in center
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#11151b';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♛', size / 2, size / 2 + 0.5);
  }, [points]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const np = toNorm(e.clientX, e.clientY);
    if (np) setPoints([np]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const np = toNorm(e.clientX, e.clientY);
    if (!np) return;
    setPoints((prev) => {
      if (prev.length >= 40) return prev;
      const last = prev[prev.length - 1];
      if (last && Math.hypot(np.x - last.x, np.z - last.z) < 0.19) return prev;
      return [...prev, np];
    });
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#121821] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-amber-300">
            <Pencil className="h-4 w-4" />
            <div>
              <h2 className="text-base font-bold leading-tight">
                {isAr ? 'ارسم خطة حماية الملك' : 'Draw Protection Formation'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'ارسم أي شكل حول التاج ليتمركز جيشك عليه!' : 'Draw any shape around the King!'}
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

        <div className="mt-3 flex justify-center">
          <canvas
            ref={canvasRef}
            width={size}
            height={size}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="rounded-xl border-2 border-amber-400/45 touch-none cursor-crosshair shadow-inner"
            style={{ width: size, height: size }}
          />
        </div>

        {/* Preset Shape Buttons */}
        <div className="mt-3 grid grid-cols-5 gap-1 text-[10px] font-bold">
          <button
            type="button"
            onClick={applyCircle}
            className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700 bg-[#1a222e] py-1.5 text-sky-300 hover:border-amber-400 cursor-pointer"
          >
            <Circle className="h-3.5 w-3.5" />
            <span>{isAr ? 'دائرة' : 'Circle'}</span>
          </button>
          <button
            type="button"
            onClick={applyRect}
            className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700 bg-[#1a222e] py-1.5 text-amber-300 hover:border-amber-400 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5" />
            <span>{isAr ? 'مستطيل' : 'Rect'}</span>
          </button>
          <button
            type="button"
            onClick={applyV}
            className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700 bg-[#1a222e] py-1.5 text-emerald-300 hover:border-amber-400 cursor-pointer"
          >
            <Triangle className="h-3.5 w-3.5" />
            <span>{isAr ? 'سهم' : 'Wedge'}</span>
          </button>
          <button
            type="button"
            onClick={applyArc}
            className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700 bg-[#1a222e] py-1.5 text-indigo-300 hover:border-amber-400 cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5" />
            <span>{isAr ? 'درع' : 'Arc'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPoints([])}
            className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700 bg-[#1a222e] py-1.5 text-rose-300 hover:border-rose-400 cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>{isAr ? 'مسح' : 'Clear'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onSave(points);
            onClose();
          }}
          className="mt-3 w-full rounded-xl bg-amber-500 py-2 text-xs font-extrabold text-[#11151b] hover:bg-amber-400 cursor-pointer"
        >
          {isAr
            ? `تطبيق التشكيل (${points.length} نقاط)`
            : `Apply Formation (${points.length} points)`}
        </button>
      </div>
    </div>
  );
}
