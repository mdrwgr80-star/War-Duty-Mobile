import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Crosshair, RotateCw } from 'lucide-react';
import type { TouchInputState } from '../game/types';

interface TouchControlsProps {
  touchInput: TouchInputState;
  adsActive: boolean;
}

export function TouchControls({ touchInput, adsActive }: TouchControlsProps) {
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const leftFirePointerId = useRef<number | null>(null);

  const [thumb, setThumb] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [firing, setFiring] = useState(false);

  useEffect(() => {
    return () => {
      touchInput.moveX = 0;
      touchInput.moveY = 0;
      touchInput.sprint = false;
      touchInput.fire = false;
      touchInput.adsToggle = false;
    };
  }, [touchInput]);

  const maxRadius = 46;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setThumb({ x: dx, y: dy });
    touchInput.moveX = dx / maxRadius;
    touchInput.moveY = -dy / maxRadius;
    touchInput.sprint = -dy / maxRadius > 0.86;
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setThumb({ x: 0, y: 0 });
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    touchInput.sprint = false;
  };

  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    touchInput.lookDeltaX += dx;
    touchInput.lookDeltaY += dy;
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  const onFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    firePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    fireLast.current = { x: e.clientX, y: e.clientY };
    touchInput.fire = true;
    setFiring(true);
  };

  const onFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    // Allow drag-aiming while holding the mobile fire button
    if (e.pointerId !== firePointerId.current) return;
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    touchInput.lookDeltaX += dx * 0.9;
    touchInput.lookDeltaY += dy * 0.9;
  };

  const onFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    firePointerId.current = null;
    const stillFiring = leftFirePointerId.current !== null;
    touchInput.fire = stillFiring;
    setFiring(stillFiring);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none touch-none-zone">
      {/* Right-half invisible look surface */}
      <div
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        className="pointer-events-auto absolute right-0 top-16 bottom-0 w-1/2 touch-none-zone"
      />

      {/* Left thumb virtual joystick */}
      <div className="pointer-events-auto absolute left-5 bottom-24 sm:left-8 sm:bottom-24 flex flex-col items-center gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            leftFirePointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            touchInput.fire = true;
            setFiring(true);
          }}
          onPointerUp={(e) => {
            if (e.pointerId !== leftFirePointerId.current) return;
            leftFirePointerId.current = null;
            const stillFiring = firePointerId.current !== null;
            touchInput.fire = stillFiring;
            setFiring(stillFiring);
          }}
          onPointerCancel={(e) => {
            if (e.pointerId !== leftFirePointerId.current) return;
            leftFirePointerId.current = null;
            const stillFiring = firePointerId.current !== null;
            touchInput.fire = stillFiring;
            setFiring(stillFiring);
          }}
          aria-label="Left fire button"
          className="w-12 h-12 rounded-full bg-[#12161b]/80 border border-white/25 text-white flex items-center justify-center active:bg-[#f0a830] active:text-[#111418]"
        >
          <Crosshair className="w-5 h-5" />
        </button>

        <div
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyUp}
          onPointerCancel={onJoyUp}
          className="w-28 h-28 rounded-full bg-[#12161b]/65 border-2 border-white/25 flex items-center justify-center relative touch-none-zone"
        >
          <div
            className="w-12 h-12 rounded-full bg-white/80 border-2 border-[#f0a830]"
            style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
          />
        </div>
      </div>

      {/* Right thumb combat action cluster */}
      <div className="pointer-events-auto absolute right-5 bottom-24 sm:right-8 sm:bottom-24 flex items-end gap-3 touch-none-zone">
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              touchInput.adsToggle = !touchInput.adsToggle;
            }}
            aria-label="Toggle aim down sights"
            className={`w-13 h-13 rounded-full border text-xs font-semibold flex items-center justify-center ${
              adsActive
                ? 'bg-[#f0a830] border-[#f0a830] text-[#111418]'
                : 'bg-[#12161b]/80 border-white/25 text-white'
            }`}
          >
            ADS
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              touchInput.crouchQueued = true;
            }}
            aria-label="Crouch or slide"
            className="w-13 h-13 rounded-full bg-[#12161b]/80 border border-white/25 text-white text-[11px] font-semibold flex items-center justify-center active:bg-white/20"
          >
            Slide
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              touchInput.reloadQueued = true;
            }}
            aria-label="Reload weapon"
            className="w-13 h-13 rounded-full bg-[#12161b]/80 border border-white/25 text-white flex items-center justify-center active:bg-white/20"
          >
            <RotateCw className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              touchInput.jumpQueued = true;
            }}
            aria-label="Jump"
            className="w-14 h-14 rounded-full bg-[#12161b]/80 border border-white/25 text-white flex items-center justify-center active:bg-white/20"
          >
            <ArrowUp className="w-6 h-6" />
          </button>

          <button
            type="button"
            onPointerDown={onFireDown}
            onPointerMove={onFireMove}
            onPointerUp={onFireUp}
            onPointerCancel={onFireUp}
            aria-label="Fire weapon"
            className={`w-20 h-20 rounded-full border-2 font-display font-bold text-lg tracking-wider flex items-center justify-center transition-colors ${
              firing
                ? 'bg-[#dc3545] border-white text-white'
                : 'bg-[#f0a830]/90 border-white/60 text-[#111418]'
            }`}
          >
            FIRE
          </button>
        </div>
      </div>
    </div>
  );
}
