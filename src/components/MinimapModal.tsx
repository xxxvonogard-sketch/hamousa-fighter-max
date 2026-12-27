import { useEffect, useRef } from 'react';
import { MapPin, X } from 'lucide-react';
import {
  DIFFICULTY_RINGS,
  EXPLORE_CELL_SIZE,
  EXPLORE_REVEAL_RADIUS,
} from '../game/data';
import type { DifficultyRingInfo, LangCode, MinimapEntity } from '../game/types';

interface MinimapModalProps {
  entities: MinimapEntity[];
  exploredCells: string[];
  exploredMaxDist: number;
  currentRing: DifficultyRingInfo;
  kingX: number;
  kingZ: number;
  mapHalfSize: number;
  perimeterWallBought: boolean;
  capturedCentersCount: number;
  lang: LangCode;
  onClose: () => void;
}

export function MinimapModal({
  entities,
  exploredCells,
  exploredMaxDist,
  currentRing,
  kingX,
  kingZ,
  mapHalfSize,
  perimeterWallBought,
  capturedCentersCount,
  lang,
  onClose,
}: MinimapModalProps) {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewHalf = Math.max(115, Math.min(4800, exploredMaxDist * 1.3 + 55));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 480;
    const height = 340;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Keep square world aspect ratio centered in canvas
    const side = Math.min(width, height) - 12;
    const ox = (width - side) / 2;
    const oy = (height - side) / 2;
    const pxPerUnit = side / (viewHalf * 2);
    const toPxX = (x: number) => ox + ((x + viewHalf) / (viewHalf * 2)) * side;
    const toPxY = (z: number) => oy + ((z + viewHalf) / (viewHalf * 2)) * side;

    // Dark unexplored outer void
    ctx.fillStyle = '#060a10';
    ctx.fillRect(0, 0, width, height);

    // Base meadow terrain inside map frame
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, side, side);
    ctx.clip();

    ctx.fillStyle = '#325a2d';
    ctx.fillRect(ox, oy, side, side);

    // River & 5 wooden bridges
    const riverY = toPxY(11.2);
    ctx.fillStyle = '#2579b2';
    ctx.fillRect(ox, riverY - Math.max(2.5, 1.8 * pxPerUnit), side, Math.max(5, 3.6 * pxPerUnit));

    ctx.fillStyle = '#8c5a32';
    for (const bx of [-72, -28, 0, 28, 72]) {
      const px = toPxX(bx);
      ctx.fillRect(px - Math.max(3, 3.1 * pxPerUnit), riverY - 5, Math.max(6, 6.2 * pxPerUnit), 10);
    }

    // Highways
    ctx.strokeStyle = 'rgba(182, 149, 102, 0.72)';
    ctx.lineWidth = Math.max(2, 4.6 * pxPerUnit);
    ctx.beginPath();
    ctx.moveTo(toPxX(0), oy);
    ctx.lineTo(toPxX(0), oy + side);
    ctx.moveTo(ox, toPxY(20));
    ctx.lineTo(ox + side, toPxY(20));
    ctx.stroke();

    // Unlocked perimeter wall outline
    if (perimeterWallBought) {
      const ph = 44;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        toPxX(-ph),
        toPxY(-ph),
        ph * 2 * pxPerUnit,
        ph * 2 * pxPerUnit
      );
    }

    // Entities strictly inside revealed areas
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

      if (e.kind === 'building') {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
      } else if (e.kind === 'palace') {
        ctx.fillStyle = e.captured ? '#1d4ed8' : '#b91c1c';
        ctx.strokeStyle = e.captured ? '#fde047' : '#fecaca';
        ctx.lineWidth = 1.6;
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.strokeRect(px - 6, py - 6, 12, 12);
        if (e.powerPercent !== undefined) {
          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(px - 15, py + 7, 30, 11);
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${e.powerPercent}%`, px, py + 15.5);
        }
      } else if (e.kind === 'coin') {
        ctx.fillStyle = '#fcd34d';
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'player') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'medic') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'giant') {
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'enemy') {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fog-of-War mask — ONLY areas King walked now or previously are visible!
    const fogCanvas = document.createElement('canvas');
    fogCanvas.width = width;
    fogCanvas.height = height;
    const fctx = fogCanvas.getContext('2d');
    if (fctx) {
      fctx.fillStyle = 'rgba(6, 10, 16, 0.96)';
      fctx.fillRect(0, 0, width, height);
      fctx.globalCompositeOperation = 'destination-out';

      const holeR = Math.max(8, EXPLORE_REVEAL_RADIUS * pxPerUnit);
      for (const key of exploredCells) {
        const comma = key.indexOf(',');
        if (comma === -1) continue;
        const gx = Number(key.slice(0, comma));
        const gz = Number(key.slice(comma + 1));
        const hx = toPxX(gx * EXPLORE_CELL_SIZE);
        const hy = toPxY(gz * EXPLORE_CELL_SIZE);
        fctx.beginPath();
        fctx.arc(hx, hy, holeR * 0.72, 0, Math.PI * 2);
        fctx.fill();
      }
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

    // Draw concentric difficulty rings ABOVE fog so player can see the difficulty tiers around them!
    const cx = toPxX(0);
    const cz = toPxY(0);
    for (const ring of DIFFICULTY_RINGS) {
      const rr = ring.outerRadius * pxPerUnit;
      if (rr < 8 || rr > side * 1.2) continue;
      ctx.save();
      ctx.strokeStyle = ring.colorHex;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cz, rr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = ring.colorHex;
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isAr ? `${ring.labelAr} (${ring.powerPercent}%)` : `${ring.labelEn} (${ring.powerPercent}%)`,
        cx,
        cz - rr + 11
      );
      ctx.restore();
    }
    if (viewHalf > 480) {
      for (let rad = 630; rad <= viewHalf * 1.2; rad += 180) {
        const rr = rad * pxPerUnit;
        ctx.save();
        ctx.strokeStyle = '#ec4899';
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(cx, cz, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // King marker above fog
    const kx = toPxX(kingX);
    const ky = toPxY(kingZ);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(kx, ky, Math.max(8, EXPLORE_REVEAL_RADIUS * pxPerUnit * 0.9), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kx, ky, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }, [entities, exploredCells, viewHalf, kingX, kingZ, perimeterWallBought, isAr]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-amber-400/35 bg-[#121821] p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-amber-300">
            <MapPin className="h-4 w-4" />
            <div>
              <h2 className="text-base font-bold leading-tight">
                {isAr ? 'خريطة الاستكشاف الكبرى وحلقات الصعوبة' : 'Fog-of-War Exploration & Rings Map'}
              </h2>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {isAr
                  ? `المراكز: ${capturedCentersCount}/8 · الحدود: ±${mapHalfSize} · المنطقة الحالية: ${currentRing.labelAr} (${currentRing.powerPercent}%)`
                  : `Centers: ${capturedCentersCount}/8 · Bounds: ±${mapHalfSize} · Ring: ${currentRing.labelEn} (${currentRing.powerPercent}%)`}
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

        <div className="mt-3 overflow-hidden rounded-xl border border-slate-700 bg-[#060a10]">
          <canvas ref={canvasRef} className="h-[340px] w-full block" />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[10px] text-slate-300">
          {DIFFICULTY_RINGS.map((r) => (
            <span
              key={r.index}
              className="flex items-center gap-1 rounded bg-slate-800/80 px-2 py-0.5 font-bold"
              style={{ color: r.colorHex }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: r.colorHex }}
              />
              {isAr ? `${r.labelAr} ${r.powerPercent}%` : `${r.labelEn} ${r.powerPercent}%`}
            </span>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400">
          <span>{isAr ? 'الضباب الأسود = مناطق لم يمشِ فيها الملك بعد' : 'Dark fog = Unexplored terrain'}</span>
          <span>·</span>
          <span>{isAr ? '🟡 الملك · 🟢 المسعف · 🔵 الأزرق · 🔴 الحمر' : '🟡 King · 🟢 Medic · 🔵 Blue · 🔴 Red'}</span>
        </div>
      </div>
    </div>
  );
}
