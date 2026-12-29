import React from 'react';
import { Gamepad2, Volume2, VolumeX } from 'lucide-react';
import { MAPS } from '../game/data';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  touchMode: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleTouchMode: () => void;
  onToggleScoreboard: (open: boolean) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  touchMode,
  onPause,
  onToggleMute,
  onToggleTouchMode,
  onToggleScoreboard,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  const spread = hud.crosshairSpread;
  const ar = hud.lang === 'ar';
  const radarSize = touchMode ? 68 : 86;
  const radarHalf = radarSize / 2;
  const radarInnerR = radarHalf - 5;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Damage flash vignette */}
      {hud.damageFlash > 0.01 && (
        <div
          className="hit-vignette absolute inset-0"
          style={{ opacity: Math.min(1, hud.damageFlash) }}
        />
      )}

      {/* Low health persistent edge warning */}
      {hud.health > 0 && hud.health <= 30 && (
        <div className="low-hp-vignette absolute inset-0 opacity-75" />
      )}

      {/* Directional incoming damage arc around center crosshair */}
      {hud.respawnTimer <= 0 && hud.damageIndicatorAlpha > 0.02 && (
        <div
          className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2"
          style={{
            opacity: Math.min(0.95, hud.damageIndicatorAlpha),
            transform: `translate(-50%, -50%) rotate(${(hud.damageIndicatorAngle * 180) / Math.PI}deg)`,
          }}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <path
              d="M 28 14 A 42 42 0 0 1 72 14"
              fill="none"
              stroke="#ef4444"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Center dynamic hip crosshair (fades out cleanly once ADS sights align) */}
      {hud.respawnTimer <= 0 && !hud.isScoped && hud.adsBlend < 0.55 && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ opacity: Math.max(0, 1 - hud.adsBlend * 1.8) }}
        >
          <div className="relative h-0 w-0">
            <div className="absolute h-[2px] w-2.5 -translate-x-1/2 -translate-y-1/2 bg-white/90" style={{ transform: `translate(${-spread - 5}px, -1px)` }} />
            <div className="absolute h-[2px] w-2.5 -translate-x-1/2 -translate-y-1/2 bg-white/90" style={{ transform: `translate(${spread - 5}px, -1px)` }} />
            <div className="absolute h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-white/90" style={{ transform: `translate(-1px, ${-spread - 5}px)` }} />
            <div className="absolute h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-white/90" style={{ transform: `translate(-1px, ${spread - 5}px)` }} />
            <div className="absolute h-1 w-1 -translate-x-1/2 -translate-y-1/2 bg-amber-400" />
          </div>
        </div>
      )}

      {/* Center hitmarker (stays visible even during ADS and 3D scope view) */}
      {hud.respawnTimer <= 0 && hud.hitMarker !== 'none' && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-0 w-0">
            <div
              className={`absolute h-[2px] w-3 origin-center ${
                hud.hitMarker === 'kill' || hud.hitMarker === 'headshot' ? 'bg-red-500' : 'bg-white'
              }`}
              style={{ transform: 'translate(-11px, -11px) rotate(45deg)' }}
            />
            <div
              className={`absolute h-[2px] w-3 origin-center ${
                hud.hitMarker === 'kill' || hud.hitMarker === 'headshot' ? 'bg-red-500' : 'bg-white'
              }`}
              style={{ transform: 'translate(-1px, -11px) rotate(-45deg)' }}
            />
            <div
              className={`absolute h-[2px] w-3 origin-center ${
                hud.hitMarker === 'kill' || hud.hitMarker === 'headshot' ? 'bg-red-500' : 'bg-white'
              }`}
              style={{ transform: 'translate(-11px, 9px) rotate(-45deg)' }}
            />
            <div
              className={`absolute h-[2px] w-3 origin-center ${
                hud.hitMarker === 'kill' || hud.hitMarker === 'headshot' ? 'bg-red-500' : 'bg-white'
              }`}
              style={{ transform: 'translate(-1px, 9px) rotate(45deg)' }}
            />
          </div>
        </div>
      )}

      {/* Scope magnification & hold-breath telemetry bar (unobtrusive bottom-center) */}
      {hud.respawnTimer <= 0 && hud.scopeZoomLabel && hud.isAds && (
        <div
          className={`absolute left-1/2 flex -translate-x-1/2 items-center gap-2.5 border border-white/15 bg-[#0b0f14]/88 px-3 py-1 text-[11px] font-medium text-slate-200 ${
            touchMode ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <span className="font-mono-num font-bold text-amber-400">{hud.scopeZoomLabel}</span>
          {!touchMode && (
            <>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">{ar ? 'V / العجلة تقريب' : 'V / Wheel Zoom'}</span>
              <span className="text-slate-500">·</span>
              <span className={hud.holdBreath ? 'font-semibold text-sky-400' : 'text-slate-300'}>
                {hud.holdBreath ? (ar ? 'تثبيت التصويب' : 'STEADY AIM') : (ar ? 'Shift حبس النفس' : 'Shift Hold Breath')}
              </span>
            </>
          )}
        </div>
      )}

      {/* Top-center match strip (anchors top-right on narrow <sm screens to clear utility buttons) */}
      <button
        type="button"
        onClick={touchMode ? () => onToggleScoreboard(!hud.showScoreboard) : undefined}
        className={`absolute flex items-center border border-white/15 bg-[#0b0f14]/88 right-2.5 gap-2.5 px-2.5 py-1.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:gap-5 sm:px-5 sm:py-2 ${
          touchMode ? 'pointer-events-auto' : ''
        }`}
        style={{ top: 'max(10px, env(safe-area-inset-top))' }}
      >
        {hud.mode === 'deathmatch' ? (
          <>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'أنت' : 'You'}</span>
              <span className="font-display font-mono-num text-xl font-bold leading-none text-amber-400 sm:text-2xl">
                {hud.playerKills}
              </span>
            </div>
            <div className="h-6 w-px bg-white/15 sm:h-7" />
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">
                <span className="sm:hidden">/{hud.targetKills}</span>
                <span className="hidden sm:inline">{ar ? `الهدف ${hud.targetKills}` : `Target ${hud.targetKills}`}</span>
              </span>
              <span className="font-mono-num text-sm font-semibold leading-none text-slate-100 sm:text-lg">
                {formatClock(hud.timeRemaining)}
              </span>
            </div>
            <div className="h-6 w-px bg-white/15 sm:h-7" />
            <div className="flex flex-col items-center">
              <span className="max-w-[68px] truncate text-[10px] font-medium text-slate-400 sm:max-w-none sm:text-[11px]">
                <span className="sm:hidden">{hud.leaderName}</span>
                <span className="hidden sm:inline">{ar ? `الأول · ${hud.leaderName}` : `Lead · ${hud.leaderName}`}</span>
              </span>
              <span className="font-display font-mono-num text-xl font-bold leading-none text-slate-200 sm:text-2xl">
                {hud.leaderKills}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'موجة' : 'Wave'}</span>
              <span className="font-display font-mono-num text-xl font-bold leading-none text-amber-400 sm:text-2xl">
                {hud.wave}
              </span>
            </div>
            <div className="h-6 w-px bg-white/15 sm:h-7" />
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'متبقي' : 'Left'}</span>
              <span className="font-display font-mono-num text-xl font-bold leading-none text-red-400 sm:text-2xl">
                {hud.zombiesRemaining}
              </span>
            </div>
            <div className="h-6 w-px bg-white/15 sm:h-7" />
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'القتلى' : 'Kills'}</span>
              <span className="font-display font-mono-num text-xl font-bold leading-none text-slate-100 sm:text-2xl">
                {hud.playerKills}
              </span>
            </div>
          </>
        )}
      </button>

      {/* Top-left quick utility buttons */}
      <div
        className="pointer-events-auto absolute z-30 flex items-center gap-1.5 sm:gap-2"
        style={{
          top: 'max(10px, env(safe-area-inset-top))',
          left: 'max(10px, env(safe-area-inset-left))',
        }}
      >
        <button
          onClick={onPause}
          className="h-9 border border-white/15 bg-[#0b0f14]/88 px-3 text-xs font-medium text-slate-200 hover:bg-[#1a222d] active:bg-[#243040] whitespace-nowrap sm:h-[30px]"
        >
          {ar ? 'إيقاف' : 'Pause'}
        </button>
        <button
          onClick={onToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0b0f14]/88 text-slate-200 hover:bg-[#1a222d] active:bg-[#243040] sm:h-[30px] sm:w-[30px]"
        >
          {hud.muted ? <VolumeX className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
        </button>
        <button
          onClick={onToggleTouchMode}
          aria-label={touchMode ? 'Hide touch controls' : 'Show touch controls'}
          title={touchMode ? 'Touch controls ON' : 'Touch controls OFF'}
          className={`flex h-9 w-9 items-center justify-center border transition-colors sm:h-[30px] sm:w-[30px] ${
            touchMode
              ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
              : 'border-white/15 bg-[#0b0f14]/88 text-slate-300 hover:bg-[#1a222d]'
          }`}
        >
          <Gamepad2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
        </button>
        <span className="hidden text-xs text-slate-300/90 lg:inline drop-shadow">
          {MAPS[hud.mapId].name}
        </span>
      </div>

      {/* Compact Tactical Radar Minimap */}
      <div
        className="absolute overflow-hidden rounded-full border border-white/20 bg-[#0b0f14]/86"
        style={{
          width: `${radarSize}px`,
          height: `${radarSize}px`,
          top: 'calc(max(10px, env(safe-area-inset-top)) + 44px)',
          left: touchMode
            ? 'calc(max(10px, env(safe-area-inset-left)) + 150px)'
            : 'max(10px, env(safe-area-inset-left))',
        }}
      >
        <svg width={radarSize} height={radarSize} viewBox={`0 0 ${radarSize} ${radarSize}`}>
          {/* Radar sweep grid & forward view cone */}
          <line x1={radarHalf} y1={3} x2={radarHalf} y2={radarSize - 3} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          <line x1={3} y1={radarHalf} x2={radarSize - 3} y2={radarHalf} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          <circle cx={radarHalf} cy={radarHalf} r={radarInnerR * 0.52} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <polygon
            points={`${radarHalf},${radarHalf} ${radarHalf - radarInnerR * 0.52},${radarHalf - radarInnerR * 0.85} ${radarHalf + radarInnerR * 0.52},${radarHalf - radarInnerR * 0.85}`}
            fill="rgba(245, 158, 11, 0.14)"
          />

          {/* Dynamic enemy & supply pickup blips */}
          {hud.radarBlips.map((b, idx) => {
            const cx = radarHalf + b.x * radarInnerR;
            const cy = radarHalf + b.z * radarInnerR;
            if (b.kind === 'enemy') {
              return (
                <circle
                  key={`e-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={2.8}
                  fill="#ef4444"
                  opacity={0.95}
                />
              );
            }
            const color = b.kind === 'medkit' ? '#22c55e' : b.kind === 'armor' ? '#38bdf8' : '#f59e0b';
            return (
              <rect
                key={`p-${idx}`}
                x={cx - 2}
                y={cy - 2}
                width={4}
                height={4}
                fill={color}
                opacity={0.92}
              />
            );
          })}

          {/* Center player chevron */}
          <polygon
            points={`${radarHalf},${radarHalf - 4} ${radarHalf - 3},${radarHalf + 3.5} ${radarHalf + 3},${radarHalf + 3.5}`}
            fill="#ffffff"
          />
        </svg>
      </div>

      {/* Top-right kill feed (clears top-right strip on <sm screens) */}
      <div
        className={`absolute flex flex-col items-end gap-1 ${
          touchMode
            ? 'top-[calc(max(10px,env(safe-area-inset-top))+104px)] right-[max(10px,env(safe-area-inset-right))] w-44 sm:top-[calc(max(10px,env(safe-area-inset-top))+64px)] sm:w-56'
            : 'top-[calc(max(10px,env(safe-area-inset-top))+58px)] right-[max(12px,env(safe-area-inset-right))] w-44 sm:top-[max(12px,env(safe-area-inset-top))] sm:w-64'
        }`}
      >
        {hud.killFeed.slice(0, touchMode ? 3 : 5).map((entry) => (
          <div
            key={entry.id}
            className="flex max-w-full items-center gap-1 border border-white/10 bg-[#0b0f14]/82 px-2 py-0.5 text-[11px] sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-xs"
          >
            <span className={`truncate ${entry.killerIsPlayer ? 'font-semibold text-amber-400' : 'text-slate-200'}`}>
              {entry.killer}
            </span>
            <span className="text-slate-500">·</span>
            {entry.headshot && <span className="font-semibold text-red-400">HS</span>}
            {!touchMode && <span className="text-slate-400">{entry.weapon}</span>}
            {!touchMode && <span className="text-slate-500">·</span>}
            <span className={`truncate ${entry.victimIsPlayer ? 'font-semibold text-red-400' : 'text-slate-200'}`}>
              {entry.victim}
            </span>
          </div>
        ))}
      </div>

      {/* Wave / notice banner */}
      {(hud.waveBanner || hud.notice) && (
        <div
          className={`absolute left-1/2 w-max max-w-[90vw] -translate-x-1/2 px-3 text-center ${
            touchMode ? 'top-[128px] sm:top-24' : 'top-[132px] sm:top-24'
          }`}
        >
          <div className="font-display text-xl font-bold tracking-wide text-amber-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-4xl">
            {hud.waveBanner || hud.notice}
          </div>
        </div>
      )}

      {/* Respawn countdown */}
      {hud.respawnTimer > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
          <div className="border border-white/20 bg-[#0b0f14]/92 px-6 py-4 text-center sm:px-8 sm:py-5">
            <div className="text-xs font-medium text-red-400">{ar ? 'تم القضاء عليك' : 'Eliminated'}</div>
            <div className="font-display font-mono-num mt-1 text-2xl font-bold text-white sm:text-4xl">
              {ar ? `العودة خلال ${hud.respawnTimer.toFixed(1)}ث` : `Respawning in ${hud.respawnTimer.toFixed(1)}s`}
            </div>
          </div>
        </div>
      )}

      {/* Health, armor, stamina */}
      {touchMode ? (
        <div
          className="absolute w-36 border border-white/15 bg-[#0b0f14]/84 p-2 sm:w-44"
          style={{
            top: 'calc(max(10px, env(safe-area-inset-top)) + 44px)',
            left: 'max(10px, env(safe-area-inset-left))',
          }}
        >
          <div className="flex items-baseline justify-between">
            <span className={`font-display font-mono-num text-xl font-bold leading-none ${hud.health <= 30 ? 'text-red-400' : 'text-slate-50'}`}>
              {hud.health}
            </span>
            <span className="font-display font-mono-num text-sm font-semibold leading-none text-sky-400">
              {hud.armor}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-slate-800">
            <div
              className={`h-full origin-left transition-transform duration-100 ${hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-500'}`}
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
          </div>
          <div className="mt-1 h-1 w-full bg-slate-800">
            <div
              className="h-full origin-left bg-sky-400 transition-transform duration-100"
              style={{ transform: `scaleX(${armorPct / 100})` }}
            />
          </div>
          <div className="mt-1 h-1 w-full bg-slate-800">
            <div
              className="h-full origin-left bg-amber-400/85"
              style={{ transform: `scaleX(${hud.stamina / 100})` }}
            />
          </div>
        </div>
      ) : (
        <div className="absolute bottom-3 left-3 w-40 border border-white/15 bg-[#0b0f14]/88 p-2.5 sm:bottom-5 sm:left-5 sm:w-60 sm:p-3.5">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'الصحة' : 'Health'}</div>
              <div className={`font-display font-mono-num text-2xl font-bold leading-none sm:text-3xl ${hud.health <= 30 ? 'text-red-400' : 'text-slate-50'}`}>
                {hud.health}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-medium text-slate-400 sm:text-[11px]">{ar ? 'الدرع' : 'Armor'}</div>
              <div className="font-display font-mono-num text-lg font-semibold leading-none text-sky-400 sm:text-xl">
                {hud.armor}
              </div>
            </div>
          </div>
          <div className="mt-2.5 h-2 w-full bg-slate-800">
            <div
              className={`h-full origin-left transition-transform duration-100 ${hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-500'}`}
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-slate-800">
            <div
              className="h-full origin-left bg-sky-400 transition-transform duration-100"
              style={{ transform: `scaleX(${armorPct / 100})` }}
            />
          </div>
          <div className="mt-1.5 h-1 w-full bg-slate-800">
            <div
              className="h-full origin-left bg-amber-400/85"
              style={{ transform: `scaleX(${hud.stamina / 100})` }}
            />
          </div>
          {(hud.movementPose === 'crouch' || hud.movementPose === 'crouch_walk' || hud.movementPose === 'slide') && (
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-amber-400">
              <span>{hud.movementPose === 'slide' ? (ar ? 'انزلاق' : 'SLIDE') : (ar ? 'انحناء' : 'CROUCH')}</span>
            </div>
          )}
        </div>
      )}

      {/* Weapon & ammo */}
      {touchMode ? (
        <div
          className="absolute right-[max(10px,env(safe-area-inset-right))] top-[calc(max(10px,env(safe-area-inset-top))+44px)] w-36 border border-white/15 bg-[#0b0f14]/84 p-2 text-right sm:top-[max(10px,env(safe-area-inset-top))] sm:w-44"
        >
          <div className="flex items-center justify-end gap-1.5">
            {hud.fireModes.length > 1 && (
              <span className="border border-amber-400/40 bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                {hud.fireMode}
              </span>
            )}
            <div className="truncate font-display text-sm font-bold leading-none text-slate-100">
              {hud.weaponName}
            </div>
          </div>
          {hud.weaponSlot === 'melee' ? (
            <div className="font-mono-num mt-1 text-xs font-semibold text-slate-400">{ar ? 'جاهز' : 'Ready'}</div>
          ) : (
            <div className="mt-0.5 flex items-baseline justify-end gap-1">
              <span className={`font-display font-mono-num text-xl font-bold leading-none ${hud.lowAmmo ? 'text-red-400' : 'text-amber-400'}`}>
                {hud.ammoMag}
              </span>
              <span className="font-mono-num text-xs text-slate-400">/ {hud.ammoReserve}</span>
            </div>
          )}
          {hud.isReloading && (
            <div className="mt-1 h-1 w-full bg-slate-800">
              <div
                className="h-full origin-left bg-amber-400"
                style={{ transform: `scaleX(${hud.reloadProgress})` }}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="absolute bottom-3 right-3 w-40 border border-white/15 bg-[#0b0f14]/88 p-2.5 text-right sm:bottom-5 sm:right-5 sm:w-60 sm:p-3.5">
          {hud.lowAmmo && !hud.isReloading && hud.weaponSlot !== 'melee' && (
            <div className="mb-1 text-[10px] font-bold text-red-400 sm:text-[11px]">
              {ar ? 'R · إعادة تعمير' : 'R · Reload'}
            </div>
          )}
          <div className="flex items-center justify-between text-[11px] text-slate-400 sm:text-xs">
            <span>{ar ? 'قنابل' : 'Grenades'} · G: <strong className="font-mono-num text-amber-400">{hud.grenades}</strong></span>
            <span>{hud.weaponSlot === 'primary' ? '1' : hud.weaponSlot === 'secondary' ? '2' : '3'}</span>
          </div>
          <div className="mt-1 flex items-center justify-end gap-1.5 sm:gap-2">
            {hud.fireModes.length > 1 && (
              <span className="border border-amber-400/40 bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300 sm:px-1.5 sm:text-[10px]">
                {hud.fireMode} · B
              </span>
            )}
            <div className="truncate font-display text-lg font-bold leading-none text-slate-100 sm:text-2xl">
              {hud.weaponName}
            </div>
          </div>
          {hud.weaponSlot === 'melee' ? (
            <div className="font-mono-num mt-1 text-base font-semibold text-slate-400 sm:mt-1.5 sm:text-lg">{ar ? 'جاهز' : 'Ready'}</div>
          ) : (
            <div className="mt-1 flex items-baseline justify-end gap-1 sm:gap-1.5">
              <span className={`font-display font-mono-num text-2xl font-bold leading-none sm:text-4xl ${hud.lowAmmo ? 'text-red-400' : 'text-amber-400'}`}>
                {hud.ammoMag}
              </span>
              <span className="font-mono-num text-xs text-slate-400 sm:text-base">/ {hud.ammoReserve}</span>
            </div>
          )}
          {hud.isReloading && (
            <div className="mt-2 h-1.5 w-full bg-slate-800">
              <div
                className="h-full origin-left bg-amber-400"
                style={{ transform: `scaleX(${hud.reloadProgress})` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Bottom-center quiet keybind hint (desktop only) */}
      {!touchMode && (
        <div className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap text-[11px] text-slate-300/80 md:block drop-shadow">
          {ar
            ? 'WASD حركة · كليك إطلاق · كليك يمين تصويب · E طعن سريع · R تعمير · C انحناء/انزلاق · G قنبلة · 1-3 أسلحة · Tab النتائج'
            : 'WASD move · Click fire · RMB ADS · E quick melee · R reload · B fire mode · C crouch/slide · 1-3 weapons · G grenade · Tab scoreboard'}
        </div>
      )}

      {/* Tab / tap scoreboard overlay */}
      {hud.showScoreboard && (
        <div
          className="pointer-events-auto absolute left-1/2 top-1/2 z-40 w-[min(560px,92vw)] max-h-[82vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-white/20 bg-[#0b0f14]/94 p-4 sm:p-5"
          onClick={touchMode ? () => onToggleScoreboard(false) : undefined}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 className="font-display text-xl font-bold text-slate-100 sm:text-2xl">
              {hud.mode === 'deathmatch'
                ? ar ? 'لوحة نتائج القتال' : 'DeathMatch Scoreboard'
                : ar ? 'حالة البقاء' : 'Survival Status'}
            </h2>
            <span className="text-xs text-slate-400">{MAPS[hud.mapId].name}</span>
          </div>
          <table className="mt-3 w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400">
                <th className="py-1.5 font-medium">{ar ? 'المقاتل' : 'Operator'}</th>
                <th className="py-1.5 text-right font-medium">{ar ? 'قتل' : 'Kills'}</th>
                <th className="py-1.5 text-right font-medium">{ar ? 'موت' : 'Deaths'}</th>
                <th className="py-1.5 text-right font-medium">HS</th>
                <th className="py-1.5 text-right font-medium">{ar ? 'النقاط' : 'Score'}</th>
              </tr>
            </thead>
            <tbody>
              {hud.scoreboard.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-white/5 ${row.isPlayer ? 'font-semibold text-amber-400' : 'text-slate-200'}`}
                >
                  <td className="py-1.5">{row.name}</td>
                  <td className="font-mono-num py-1.5 text-right">{row.kills}</td>
                  <td className="font-mono-num py-1.5 text-right">{row.deaths}</td>
                  <td className="font-mono-num py-1.5 text-right">{row.headshots}</td>
                  <td className="font-mono-num py-1.5 text-right">{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
