import { useRef, useState } from 'react';
import {
  Check,
  Move,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LangCode, TouchControlPositions } from '../game/types';

interface AndroidTouchControlsProps {
  layout: TouchControlPositions;
  editing: boolean;
  lang: LangCode;
  onFinishEdit: () => void;
  onChangeLayout: (next: TouchControlPositions) => void;
  onJoystick: (dx: number, dy: number) => void;
  onRotate: (deltaRad: number) => void;
  onZoom: (delta: number) => void;
}

export function AndroidTouchControls({
  layout,
  editing,
  lang,
  onFinishEdit,
  onChangeLayout,
  onJoystick,
  onRotate,
  onZoom,
}: AndroidTouchControlsProps) {
  const isAr = lang === 'ar';
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });

  const camPointerId = useRef<number | null>(null);
  const camLastX = useRef(0);

  const dragRef = useRef<{
    target: 'joy' | 'cam';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const startLayoutDrag = (
    target: 'joy' | 'cam',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!editing) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      origX: target === 'joy' ? layout.joystickX : layout.cameraPadX,
      origY: target === 'joy' ? layout.joystickY : layout.cameraPadY,
    };
  };

  const moveLayoutDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const dxPct = ((e.clientX - d.startX) / vw) * 100;
    const dyPct = ((e.clientY - d.startY) / vh) * 100;
    if (d.target === 'joy') {
      onChangeLayout({
        ...layout,
        joystickX: Math.min(55, Math.max(1, d.origX + dxPct)),
        joystickY: Math.min(68, Math.max(8, d.origY - dyPct)),
      });
    } else {
      onChangeLayout({
        ...layout,
        cameraPadX: Math.min(55, Math.max(1, d.origX - dxPct)),
        cameraPadY: Math.min(68, Math.max(8, d.origY - dyPct)),
      });
    }
  };

  const endLayoutDrag = () => {
    dragRef.current = null;
  };

  // Virtual Analog Joystick Handlers (Bottom-Left)
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing) return;
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 42;
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    onJoystick(kx / maxR, ky / maxR);
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing || joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  // Camera Orbit Touch Pad Handlers (Bottom-Right)
  const onCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing || camPointerId.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    camPointerId.current = e.pointerId;
    camLastX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing || camPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - camLastX.current;
    camLastX.current = e.clientX;
    onRotate(-dx * 0.012);
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current === e.pointerId) {
      e.stopPropagation();
      camPointerId.current = null;
    }
  };

  return (
    <>
      {editing && (
        <div className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-400 bg-[#121821] px-4 py-2 text-xs shadow-xl">
          <Move className="h-4 w-4 text-amber-400" />
          <span className="font-semibold text-white whitespace-nowrap">
            {isAr ? 'اسحب العصا ولوحة الكاميرا' : 'Drag joystick & camera pad'}
          </span>
          <label className="flex items-center gap-2 text-slate-300 whitespace-nowrap">
            <span>{isAr ? 'الحجم' : 'Scale'}</span>
            <input
              type="range"
              min={0.75}
              max={1.3}
              step={0.05}
              value={layout.scale}
              onChange={(e) => onChangeLayout({ ...layout, scale: Number(e.target.value) })}
              className="w-20 accent-amber-400"
            />
          </label>
          <button
            type="button"
            onClick={onFinishEdit}
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 font-bold text-[#11151b] cursor-pointer whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isAr ? 'حفظ' : 'Save'}</span>
          </button>
        </div>
      )}

      {/* Bottom-Left Analog Virtual Joystick for Direct King Control */}
      <div
        onPointerDown={(e) => (editing ? startLayoutDrag('joy', e) : onJoyDown(e))}
        onPointerMove={(e) => (editing ? moveLayoutDrag(e) : onJoyMove(e))}
        onPointerUp={(e) => (editing ? endLayoutDrag() : onJoyUp(e))}
        onPointerCancel={(e) => (editing ? endLayoutDrag() : onJoyUp(e))}
        onLostPointerCapture={(e) => (editing ? endLayoutDrag() : onJoyUp(e))}
        style={{
          left: `${layout.joystickX}%`,
          bottom: `${layout.joystickY}%`,
          transform: `scale(${layout.scale})`,
          transformOrigin: 'bottom left',
          touchAction: 'none',
        }}
        className={`fixed z-20 flex h-28 w-28 items-center justify-center rounded-full border-2 bg-[#111720]/70 shadow-xl ${
          editing ? 'border-dashed border-amber-400' : 'border-amber-400/45'
        }`}
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-200 bg-amber-500/85 shadow-md"
        >
          <div className="h-3 w-3 rounded-full bg-[#111720]" />
        </div>
      </div>

      {/* Bottom-Right Camera Touch Pad & Zoom Controls */}
      <div
        onPointerDown={(e) => startLayoutDrag('cam', e)}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        onPointerCancel={endLayoutDrag}
        style={{
          right: `${layout.cameraPadX}%`,
          bottom: `${layout.cameraPadY}%`,
          transform: `scale(${layout.scale})`,
          transformOrigin: 'bottom right',
          touchAction: 'none',
        }}
        className={`fixed z-20 flex flex-col items-center gap-1.5 rounded-2xl p-1.5 ${
          editing ? 'border-2 border-dashed border-amber-400 bg-amber-500/10' : ''
        }`}
      >
        <div className="flex gap-1.5">
          <button
            type="button"
            aria-label="Zoom In"
            onClick={(e) => {
              e.stopPropagation();
              if (!editing) onZoom(-4);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-[#111720]/85 text-slate-100 cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom Out"
            onClick={(e) => {
              e.stopPropagation();
              if (!editing) onZoom(4);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-[#111720]/85 text-slate-100 cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
        </div>

        <div
          onPointerDown={onCamDown}
          onPointerMove={onCamMove}
          onPointerUp={onCamUp}
          onPointerCancel={onCamUp}
          onLostPointerCapture={onCamUp}
          className="flex h-14 w-24 items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-[#111720]/75 text-amber-300"
        >
          <RotateCcw className="h-4 w-4" />
          <span className="text-[11px] font-bold">{isAr ? 'كاميرا' : 'Cam'}</span>
          <RotateCw className="h-4 w-4" />
        </div>
      </div>
    </>
  );
}
