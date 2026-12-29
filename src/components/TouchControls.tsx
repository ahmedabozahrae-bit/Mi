import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bomb, ChevronUp, Crosshair, RotateCw, Swords } from 'lucide-react';
import type { HudSnapshot, WeaponSlot } from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (down: boolean) => void;
  onToggleAds: () => void;
  onJump: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onCycleFireMode: () => void;
  onCycleScopeZoom: () => void;
  onThrowGrenade: () => void;
  onQuickMelee: () => void;
  onSwitchSlot: (slot: WeaponSlot) => void;
}

const JOY_RADIUS = 50;
const JOY_DEADZONE = 0.1;

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  onMove,
  onLook,
  onFire,
  onToggleAds,
  onJump,
  onToggleCrouch,
  onReload,
  onCycleFireMode,
  onCycleScopeZoom,
  onThrowGrenade,
  onQuickMelee,
  onSwitchSlot,
}) => {
  // Joystick visual state
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const [firing, setFiring] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef({ x: 0, y: 0 });

  // Clean up any active inputs on unmount
  useEffect(() => {
    return () => {
      onMove(0, 0);
      onFire(false);
    };
  }, [onMove, onFire]);

  // --- Joystick handlers ---
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setJoyActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyOrigin.current.x;
    let dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    setKnob({ x: dx, y: dy });

    let nx = dx / JOY_RADIUS;
    let ny = dy / JOY_RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < JOY_DEADZONE) {
      nx = 0;
      ny = 0;
    }
    setSprinting(ny < -0.82);
    onMove(nx, ny);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    joyPointerId.current = null;
    setJoyActive(false);
    setSprinting(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  // --- Aim / Look pad handlers ---
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.preventDefault();
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.preventDefault();
    lookPointerId.current = null;
  };

  // --- Fire button handlers (supports drag-to-aim while firing!) ---
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    setFiring(true);
    onFire(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    e.preventDefault();
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
      onLook(dx, dy);
    }
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    firePointerId.current = null;
    setFiring(false);
    onFire(false);
  };

  const stopProp = (fn: () => void) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  const slots: { slot: WeaponSlot; label: string }[] = [
    { slot: 'primary', label: '1' },
    { slot: 'secondary', label: '2' },
    { slot: 'melee', label: '3' },
  ];

  const isDead = hud.respawnTimer > 0;

  return (
    <div className="touch-game-area pointer-events-none fixed inset-0 z-20 select-none overflow-hidden">
      {/* Right-side invisible drag-to-aim surface */}
      <div
        className="pointer-events-auto absolute bottom-0 right-0 top-14 w-[62%] touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Left-bottom virtual thumb joystick */}
      <div
        className={`pointer-events-auto absolute flex h-[136px] w-[136px] touch-none items-center justify-center rounded-full border-2 transition-colors ${
          joyActive
            ? sprinting
              ? 'border-amber-400/90 bg-[#0b0f14]/45'
              : 'border-white/45 bg-[#0b0f14]/40'
            : 'border-white/22 bg-[#0b0f14]/28'
        }`}
        style={{
          bottom: 'max(18px, env(safe-area-inset-bottom))',
          left: 'max(18px, env(safe-area-inset-left))',
        }}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
      >
        {/* Cross guidelines */}
        <div className="pointer-events-none absolute inset-4 rounded-full border border-white/10" />
        <ChevronUp
          className={`pointer-events-none absolute top-1.5 h-4 w-4 transition-colors ${
            sprinting ? 'text-amber-400' : 'text-white/35'
          }`}
        />
        {/* Thumb knob */}
        <div
          className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 transition-colors ${
            joyActive
              ? sprinting
                ? 'border-amber-300 bg-amber-500/75'
                : 'border-white/85 bg-white/35'
              : 'border-white/45 bg-white/18'
          }`}
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        >
          <div className="h-2.5 w-2.5 rounded-full bg-white/80" />
        </div>
      </div>

      {/* Bottom-center compact weapon slot switcher + tactical fire-mode / zoom chips */}
      <div
        className="pointer-events-auto absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5"
        style={{ bottom: 'max(14px, env(safe-area-inset-bottom))' }}
      >
        {slots.map(({ slot, label }) => {
          const active = hud.weaponSlot === slot;
          return (
            <button
              key={slot}
              type="button"
              tabIndex={-1}
              onPointerDown={stopProp(() => onSwitchSlot(slot))}
              aria-label={`Switch to ${slot}`}
              className={`flex h-10 min-w-[44px] items-center justify-center gap-1 border px-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-amber-400 bg-amber-500/90 text-slate-950'
                  : 'border-white/20 bg-[#0b0f14]/65 text-slate-200 active:bg-white/20'
              }`}
            >
              {slot === 'melee' ? (
                <Swords className="h-3.5 w-3.5" />
              ) : (
                <span className="font-mono-num">{label}</span>
              )}
            </button>
          );
        })}

        {hud.fireModes.length > 1 && (
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={stopProp(onCycleFireMode)}
            aria-label="Cycle fire mode"
            className="flex h-10 items-center justify-center border border-amber-400/50 bg-[#0b0f14]/75 px-2.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 active:bg-amber-500/30"
          >
            {hud.fireMode}
          </button>
        )}

        {hud.isAds && hud.scopeZoomLabel && (
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={stopProp(onCycleScopeZoom)}
            aria-label="Cycle scope zoom"
            className="flex h-10 items-center justify-center border border-sky-400/60 bg-[#0b0f14]/75 px-2.5 font-mono-num text-xs font-bold text-sky-300 active:bg-sky-500/30"
          >
            {hud.scopeZoomLabel}
          </button>
        )}
      </div>

      {/* Right-thumb ergonomic action cluster */}
      {!isDead && (
        <div
          className="pointer-events-none fixed"
          style={{
            bottom: 'max(16px, env(safe-area-inset-bottom))',
            right: 'max(16px, env(safe-area-inset-right))',
            width: '194px',
            height: '200px',
          }}
        >
          {/* Main Fire Button (supports drag-to-track while shooting) */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fire"
            onPointerDown={handleFireDown}
            onPointerMove={handleFireMove}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            className={`pointer-events-auto absolute bottom-2 right-2 flex h-[78px] w-[78px] touch-none flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold tracking-wider transition-colors ${
              firing
                ? 'border-amber-200 bg-amber-500/90 text-slate-950'
                : 'border-amber-400/80 bg-amber-500/50 text-white active:bg-amber-500/85'
            }`}
          >
            <Crosshair className="h-6 w-6" />
            <span className="mt-0.5 text-[10px]">FIRE</span>
          </button>

          {/* Quick Melee Slash */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Quick Melee"
            onPointerDown={stopProp(onQuickMelee)}
            className="pointer-events-auto absolute bottom-[150px] right-3 flex h-[44px] w-[44px] items-center justify-center rounded-full border-2 border-red-400/60 bg-[#0b0f14]/65 text-red-300 active:bg-red-500/65"
          >
            <Swords className="h-4 w-4" />
          </button>

          {/* ADS / Scope toggle */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Aim Down Sights"
            onPointerDown={stopProp(onToggleAds)}
            className={`pointer-events-auto absolute bottom-[92px] right-3 flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
              hud.isAds
                ? 'border-amber-300 bg-amber-500/85 text-slate-950'
                : 'border-white/30 bg-[#0b0f14]/60 text-slate-100 active:bg-white/25'
            }`}
          >
            <span>ADS</span>
          </button>

          {/* Jump */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            onPointerDown={stopProp(onJump)}
            className="pointer-events-auto absolute bottom-[92px] right-[72px] flex h-[48px] w-[48px] items-center justify-center rounded-full border-2 border-white/30 bg-[#0b0f14]/60 text-slate-100 active:bg-white/25"
          >
            <ArrowUp className="h-5 w-5" />
          </button>

          {/* Reload */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Reload"
            onPointerDown={stopProp(onReload)}
            className={`pointer-events-auto absolute bottom-3 right-[94px] flex h-[50px] w-[50px] items-center justify-center rounded-full border-2 transition-colors ${
              hud.isReloading
                ? 'border-amber-300 bg-amber-500/65 text-slate-950'
                : hud.lowAmmo
                  ? 'border-red-400 bg-red-500/45 text-white'
                  : 'border-white/30 bg-[#0b0f14]/60 text-slate-100 active:bg-white/25'
            }`}
          >
            <RotateCw className={`h-5 w-5 ${hud.isReloading ? 'animate-spin' : ''}`} />
          </button>

          {/* Frag Grenade */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Throw Grenade"
            disabled={hud.grenades <= 0}
            onPointerDown={stopProp(onThrowGrenade)}
            className={`pointer-events-auto absolute bottom-[126px] right-[122px] flex h-[46px] w-[46px] flex-col items-center justify-center rounded-full border-2 transition-colors ${
              hud.grenades > 0
                ? 'border-white/30 bg-[#0b0f14]/60 text-slate-100 active:bg-amber-500/70'
                : 'border-white/15 bg-[#0b0f14]/35 text-slate-500'
            }`}
          >
            <Bomb className="h-4 w-4" />
            <span className="font-mono-num text-[9px] font-bold leading-none text-amber-400">
              {hud.grenades}
            </span>
          </button>

          {/* Crouch / Tactical Slide */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Crouch or Slide"
            onPointerDown={stopProp(onToggleCrouch)}
            className={`pointer-events-auto absolute bottom-[62px] right-[138px] flex h-[44px] w-[44px] items-center justify-center rounded-full border-2 transition-colors ${
              hud.movementPose === 'crouch' || hud.movementPose === 'crouch_walk' || hud.movementPose === 'slide'
                ? 'border-amber-300 bg-amber-500/80 text-slate-950'
                : 'border-white/30 bg-[#0b0f14]/60 text-slate-100 active:bg-white/25'
            }`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
