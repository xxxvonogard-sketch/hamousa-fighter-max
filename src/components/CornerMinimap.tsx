import { useEffect, useRef, useState } from 'react';
import { Circle, Maximize2, Square } from 'lucide-react';
import {
  DIFFICULTY_RINGS,
  EXPLORE_CELL_SIZE,
  EXPLORE_REVEAL_RADIUS,
} from '../game/data';
import type {
  DifficultyRingInfo,
  LangCode,
  MinimapEntity,
  MinimapShape,
} from '../game/types';

interface CornerMinimapProps {
  entities: MinimapEntity[];
  exploredCells: string[];
  exploredMaxDist: number;
  currentRing: DifficultyRingInfo;
  kingX: number;
  kingZ: number;
  shape: MinimapShape;
  lang: LangCode;
  onToggleShape: (shape: MinimapShape) => void;
  onOpenFull: () => void;
}

export function CornerMinimap({
  entities,
  exploredCells,
  exploredMaxDist,
  currentRing,
  kingX,
  kingZ,
  shape,
  lang,
  onToggleShape,
  onOpenFull,
}: CornerMinimapProps) {
  const isAr = lang === 'ar';
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const onResize = () => setIsCompact(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const size = isCompact ? 96 : 132;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isCircle = shape === 'circle';

  // Map view expands dynamically as the King explores farther out toward the giant world!
  const viewHalf = Math.max(95, Math.min(4800, exploredMaxDist * 1.28 + 48));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const toPxX = (x: number) => ((x + viewHalf) / (viewHalf * 2)) * size;
    const toPxY = (z: number) => ((z + viewHalf) / (viewHalf * 2)) * size;
    const pxPerUnit = size / (viewHalf * 2);

    // 1. Base revealed terrain layer
    ctx.fillStyle = '#2d5129';
    ctx.fillRect(0, 0, size, size);

    // River line & roads
    const riverY = toPxY(11.2);
    ctx.fillStyle = '#2579b2';
    ctx.fillRect(0, riverY - Math.max(1.5, 1.8 * pxPerUnit), size, Math.max(3, 3.6 * pxPerUnit));

    ctx.strokeStyle = 'rgba(182, 149, 102, 0.72)';
    ctx.lineWidth = Math.max(1.5, 4 * pxPerUnit);
    ctx.beginPath();
    ctx.moveTo(toPxX(0), 0);
    ctx.lineTo(toPxX(0), size);
    ctx.moveTo(0, toPxY(20));
    ctx.lineTo(size, toPxY(20));
    ctx.stroke();

    // 2. Concentric difficulty rings (Easy -> Medium -> Hard -> Very Hard -> Extreme -> Endless)
    const cx = toPxX(0);
    const cz = toPxY(0);
    for (const ring of DIFFICULTY_RINGS) {
      const rr = ring.outerRadius * pxPerUnit;
      if (rr < 4 || rr > size * 1.4) continue;
      ctx.save();
      ctx.strokeStyle = ring.colorHex;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(cx, cz, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (viewHalf > 480) {
      for (let rad = 630; rad <= viewHalf * 1.2; rad += 180) {
        const rr = rad * pxPerUnit;
        ctx.save();
        ctx.strokeStyle = '#ec4899';
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(cx, cz, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Draw explored-area entities ONLY (build fast lookup set)
    const exploredSet = new Set(exploredCells);
    const isRevealed = (x: number, z: number) => {
      if (Math.hypot(x - kingX, z - kingZ) <= EXPLORE_REVEAL_RADIUS) return true;
      const gx = Math.round(x / EXPLORE_CELL_SIZE);
      const gz = Math.round(z / EXPLORE_CELL_SIZE);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (exploredSet.has(`${gx + dx},${gz + dz}`)) return true;
        }
      }
      return false;
    };

    for (const e of entities) {
      if (e.kind !== 'king' && !isRevealed(e.x, e.z)) continue;
      const px = toPxX(e.x);
      const py = toPxY(e.z);
      if (px < -4 || px > size + 4 || py < -4 || py > size + 4) continue;

      if (e.kind === 'building') {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      } else if (e.kind === 'palace') {
        ctx.fillStyle = e.captured ? '#3b82f6' : '#ef4444';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.strokeRect(px - 3, py - 3, 6, 6);
      } else if (e.kind === 'player') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, py, 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'medic') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'giant') {
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'enemy') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(px, py, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. True Fog-of-War overlay punched out ONLY where King walked before or stands now!
    const fogCanvas = document.createElement('canvas');
    fogCanvas.width = size;
    fogCanvas.height = size;
    const fctx = fogCanvas.getContext('2d');
    if (fctx) {
      fctx.fillStyle = '#070b11';
      fctx.fillRect(0, 0, size, size);
      fctx.globalCompositeOperation = 'destination-out';

      const holeR = Math.max(4.5, EXPLORE_REVEAL_RADIUS * pxPerUnit);
      for (const key of exploredCells) {
        const comma = key.indexOf(',');
        if (comma === -1) continue;
        const gx = Number(key.slice(0, comma));
        const gz = Number(key.slice(comma + 1));
        const hx = toPxX(gx * EXPLORE_CELL_SIZE);
        const hy = toPxY(gz * EXPLORE_CELL_SIZE);
        if (hx < -holeR || hx > size + holeR || hy < -holeR || hy > size + holeR) continue;
        fctx.beginPath();
        fctx.arc(hx, hy, holeR * 0.72, 0, Math.PI * 2);
        fctx.fill();
      }

      // Bright live sight hole right around the King
      const kx = toPxX(kingX);
      const ky = toPxY(kingZ);
      const grad = fctx.createRadialGradient(kx, ky, holeR * 0.4, kx, ky, holeR * 1.15);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = grad;
      fctx.beginPath();
      fctx.arc(kx, ky, holeR * 1.15, 0, Math.PI * 2);
      fctx.fill();

      ctx.drawImage(fogCanvas, 0, 0);
    }

    // 5. Crisp King marker & vision ring drawn above the fog
    const kx = toPxX(kingX);
    const ky = toPxY(kingZ);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(kx, ky, Math.max(5, EXPLORE_REVEAL_RADIUS * pxPerUnit * 0.9), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(kx, ky, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [entities, exploredCells, viewHalf, kingX, kingZ, size]);

  return (
    <div className="pointer-events-auto fixed left-2 top-14 z-20 flex flex-col items-start gap-1 sm:left-3 sm:top-[7.8rem]">
      <div
        className={`relative overflow-hidden border-2 border-amber-400/55 bg-[#070b11] shadow-xl transition-all ${
          isCircle ? 'rounded-full' : 'rounded-xl'
        }`}
        style={{ width: size, height: size }}
      >
        <canvas
          ref={canvasRef}
          onClick={onOpenFull}
          className="h-full w-full cursor-pointer"
        />
      </div>

      {/* Ring Difficulty Badge */}
      <div
        className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0d131c]/95 px-2 py-0.5 text-[10px] font-bold shadow"
        style={{ color: currentRing.colorHex }}
      >
        <span>
          {isAr
            ? `حلقة ${currentRing.index}: ${currentRing.labelAr} (${currentRing.powerPercent}%)`
            : `Ring ${currentRing.index}: ${currentRing.labelEn} (${currentRing.powerPercent}%)`}
        </span>
      </div>

      {/* Circle / Square toggle + Expand controls */}
      <div className="flex items-center gap-1 rounded-lg border border-amber-400/25 bg-[#111720]/94 px-1.5 py-0.5 shadow-md">
        <button
          type="button"
          onClick={() => onToggleShape('circle')}
          title={isAr ? 'خريطة دائرية' : 'Circle Map'}
          className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
            isCircle
              ? 'bg-amber-500 text-[#11151b]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Circle className="h-2.5 w-2.5" />
          <span>{isAr ? 'دائرية' : 'Circle'}</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleShape('square')}
          title={isAr ? 'خريطة مربعة' : 'Square Map'}
          className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
            !isCircle
              ? 'bg-amber-500 text-[#11151b]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Square className="h-2.5 w-2.5" />
          <span>{isAr ? 'مربعة' : 'Square'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenFull}
          aria-label={isAr ? 'تكبير الخريطة' : 'Expand Map'}
          className="rounded p-0.5 text-slate-300 hover:bg-slate-800 hover:text-amber-300 cursor-pointer"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
