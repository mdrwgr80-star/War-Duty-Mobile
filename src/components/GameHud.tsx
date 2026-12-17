import { useEffect, useRef } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { getWeapon } from '../game/catalog';
import type { HudSnapshot, MatchConfig, TouchInputState } from '../game/types';
import { TouchControls } from './TouchControls';

interface GameHudProps {
  hud: HudSnapshot;
  config: MatchConfig;
  loadout: [string, string, string];
  muted: boolean;
  showTouch: boolean;
  touchInput: TouchInputState;
  onBindMinimap: (canvas: HTMLCanvasElement | null) => void;
  onPause: () => void;
  onToggleMute: () => void;
  onSwitchSlot: (slot: number) => void;
  onReload: () => void;
  onResumeLock: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  config,
  loadout,
  muted,
  showTouch,
  touchInput,
  onBindMinimap,
  onPause,
  onToggleMute,
  onSwitchSlot,
  onReload,
  onResumeLock,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onBindMinimap(minimapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap]);

  const hpPct = Math.max(0, Math.min(1, hud.health / Math.max(1, hud.maxHealth)));
  const armorPct = Math.max(0, Math.min(1, hud.armor / Math.max(1, hud.maxArmor)));
  const hpColor = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f0a830' : '#ef4444';
  const lowAmmo = hud.ammoInMag <= Math.ceil(hud.magSize * 0.25);

  const stanceLabel =
    hud.stance === 'slide'
      ? 'Slide'
      : hud.stance === 'crouch'
        ? 'Crouch'
        : hud.stance === 'sprint'
          ? 'Sprint'
          : hud.stance === 'air'
            ? 'Airborne'
            : 'Stand';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Damage edge flash vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            opacity: hud.damageFlash * 0.7,
            background: 'radial-gradient(circle, transparent 52%, rgba(220, 42, 42, 0.85) 100%)',
          }}
        />
      )}

      {/* Outside safe zone warning tint */}
      {hud.outsideZone && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, transparent 56%, rgba(59, 130, 246, 0.45) 100%)',
          }}
        />
      )}

      {/* Mobile touchscreen controls */}
      {showTouch && hud.alive && <TouchControls touchInput={touchInput} adsActive={hud.ads} />}

      {/* Top row */}
      <div className="relative z-20 flex items-start justify-between p-3 sm:p-4 gap-3">
        {/* Top-left: Minimap + pause */}
        <div className="flex items-start gap-2">
          <div className="w-[104px] h-[104px] sm:w-[128px] sm:h-[128px] bg-[#101419] border border-white/20 rounded-xs overflow-hidden relative">
            <canvas ref={minimapRef} width={160} height={160} className="w-full h-full block" />
          </div>
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause match"
              className="w-9 h-9 flex items-center justify-center bg-[#12161b]/88 hover:bg-[#1e242c] border border-white/16 rounded-xs text-white"
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="w-9 h-9 flex items-center justify-center bg-[#12161b]/88 hover:bg-[#1e242c] border border-white/16 rounded-xs text-white"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Top-center: Compact mode scoreboard strip */}
        <div className="px-4 py-1.5 bg-[#12161b]/90 border border-white/14 rounded-xs flex items-center gap-3.5 text-sm">
          {config.mode === 'br' ? (
            <>
              <span className="font-mono-num font-semibold text-white">
                Alive {hud.aliveCount}/{hud.totalCount}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-num text-[#60a5fa]">Zone {hud.zoneRadius}m</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-num text-[#f0a830]">{hud.kills} K</span>
            </>
          ) : config.mode === 'practice' ? (
            <>
              <span className="font-semibold text-[#dce2e8]">Practice</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-num text-white">{hud.kills} Eliminations</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-num text-[#f0a830]">{hud.targetsHit} Targets</span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#60a5fa] font-semibold">Alpha</span>
                <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
                  {hud.alphaScore}
                </span>
              </div>
              <span className="font-mono-num text-xs text-[#c5ced8] px-2 border-x border-white/12">
                {formatClock(hud.timeRemaining)}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
                  {hud.bravoScore}
                </span>
                <span className="text-xs text-[#f87171] font-semibold">Bravo</span>
              </div>
            </>
          )}
        </div>

        {/* Top-right: Kill feed */}
        <div className="hidden sm:flex flex-col items-end gap-1 min-w-[180px]">
          {hud.killFeed.map((item) => (
            <div
              key={item.id}
              className="px-2.5 py-1 bg-[#101419]/85 border border-white/10 rounded-xs text-[11px] flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className={item.killerTeam === 'alpha' ? 'text-[#60a5fa] font-semibold' : 'text-[#f87171] font-semibold'}>
                {item.killer}
              </span>
              <span className="text-[#8d98a5]">[{item.weaponName}]</span>
              <span className={item.victimTeam === 'alpha' ? 'text-[#60a5fa]' : 'text-[#f87171]'}>
                {item.victim}
              </span>
              {item.headshot && <span className="text-[#f0a830] font-semibold">HS</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Center crosshair, hitmarker, damage direction arc & elimination toast */}
      {hud.alive && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Directional damage indicator */}
          {hud.damageFlash > 0.08 && (
            <div
              className="absolute w-32 h-32"
              style={{
                transform: `rotate(${hud.damageAngle}rad)`,
                opacity: hud.damageFlash,
              }}
            >
              <div className="mx-auto w-8 h-1.5 bg-[#ef4444] rounded-xs" />
            </div>
          )}

          {/* Dynamic crosshair */}
          <div className="relative flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-white" />
            {!hud.ads && (
              <>
                <div
                  className="absolute w-0.5 h-2.5 bg-white/90"
                  style={{ transform: `translateY(-${hud.crosshairSpread}px)` }}
                />
                <div
                  className="absolute w-0.5 h-2.5 bg-white/90"
                  style={{ transform: `translateY(${hud.crosshairSpread}px)` }}
                />
                <div
                  className="absolute h-0.5 w-2.5 bg-white/90"
                  style={{ transform: `translateX(-${hud.crosshairSpread}px)` }}
                />
                <div
                  className="absolute h-0.5 w-2.5 bg-white/90"
                  style={{ transform: `translateX(${hud.crosshairSpread}px)` }}
                />
              </>
            )}

            {/* Hitmarker X */}
            {hud.hitmarkerAlpha > 0.04 && (
              <svg
                viewBox="0 0 28 28"
                className="absolute w-7 h-7"
                style={{ opacity: hud.hitmarkerAlpha }}
                aria-hidden="true"
              >
                <g
                  stroke={
                    hud.hitmarker === 'kill'
                      ? '#ef4444'
                      : hud.hitmarker === 'head'
                        ? '#f0a830'
                        : '#ffffff'
                  }
                  strokeWidth="2.2"
                  strokeLinecap="square"
                >
                  <line x1="4" y1="4" x2="10" y2="10" />
                  <line x1="24" y1="4" x2="18" y2="10" />
                  <line x1="4" y1="24" x2="10" y2="18" />
                  <line x1="24" y1="24" x2="18" y2="18" />
                </g>
              </svg>
            )}
          </div>

          {/* Reload progress bar under crosshair */}
          {hud.reloading && (
            <div className="absolute translate-y-10 w-24 text-center">
              <div className="h-1 bg-black/60 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#f0a830] origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.reloadProgress)})` }}
                />
              </div>
              <span className="text-[10px] text-[#e3e8ee] mt-1 inline-block">Reloading</span>
            </div>
          )}

          {/* Elimination / Target confirmation toast */}
          {hud.killToast && (
            <div className="absolute -translate-y-24 text-center">
              <div className="font-display text-xl font-bold text-white leading-none">{hud.killToast}</div>
              {hud.killToastSub && (
                <div className="text-xs font-semibold text-[#f0a830] mt-0.5">{hud.killToastSub}</div>
              )}
            </div>
          )}

          {/* Outside zone alert */}
          {hud.outsideZone && (
            <div className="absolute -translate-y-36 px-3 py-1 bg-[#12161b]/90 border border-[#3b82f6] text-xs font-semibold text-[#93c5fd] rounded-xs">
              Outside Safe Zone · Move toward center
            </div>
          )}

          {/* Subtle desktop pointer lock prompt when unlocked */}
          {!showTouch && !hud.pointerLocked && (
            <button
              type="button"
              onClick={onResumeLock}
              className="pointer-events-auto absolute translate-y-24 px-4 py-2 bg-[#12161b]/88 hover:bg-[#1d232b] border border-white/18 rounded-xs text-xs font-semibold text-[#e3e8ee]"
            >
              Click viewport to lock mouse aim · Tab Scoreboard · Esc Pause
            </button>
          )}
        </div>
      )}

      {/* Respawn countdown overlay */}
      {!hud.alive && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
          <div className="px-8 py-5 bg-[#12161b]/95 border border-white/14 rounded-xs text-center">
            <div className="font-display text-3xl font-bold text-[#f87171]">Eliminated</div>
            <div className="text-sm text-[#dce2e8] mt-1 tabular-nums">
              Redeploying in {Math.max(1, Math.ceil(hud.respawnTimer))}s
            </div>
          </div>
        </div>
      )}

      {/* Bottom status perimeter */}
      <div className="z-20 pointer-events-none absolute bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 flex items-end justify-between gap-2 sm:gap-4">
        {/* Bottom-left: Health, Armor & Stance */}
        <div className="w-32 sm:w-56 px-2.5 sm:px-3.5 py-2 sm:py-2.5 bg-[#12161b]/90 border border-white/14 rounded-xs space-y-1.5">
          {config.mode === 'br' && (
            <div className="h-1 bg-white/12 rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#3b82f6] origin-left transition-transform duration-100"
                style={{ transform: `scaleX(${armorPct})` }}
              />
            </div>
          )}
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">
              {hud.health}
              <span className="text-xs font-sans font-normal text-[#9aa4b0] ml-1">HP</span>
            </span>
            <span className="text-[11px] font-semibold text-[#c5ced8]">
              {stanceLabel}
              {hud.streak >= 2 ? ` · ${hud.streak}` : ''}
            </span>
          </div>
          <div className="h-1.5 bg-white/12 rounded-xs overflow-hidden">
            <div
              className="h-full origin-left transition-transform duration-100"
              style={{ transform: `scaleX(${hpPct})`, backgroundColor: hpColor }}
            />
          </div>
        </div>

        {/* Bottom-center: Compact clickable weapon slots (numbered on mobile, named on desktop) */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          {loadout.map((wId, idx) => {
            const w = getWeapon(wId);
            const active = idx === hud.weaponSlot;
            return (
              <button
                key={`${wId}_${idx}`}
                type="button"
                aria-label={`Equip ${w.name}`}
                onClick={() => onSwitchSlot(idx)}
                className={`px-2.5 md:px-3 py-1.5 text-xs rounded-xs border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1f262f]/95 border-[#f0a830] text-white font-semibold'
                    : 'bg-[#12161b]/82 border-white/12 text-[#a3adb8] hover:text-white'
                }`}
              >
                <span className="md:hidden font-mono-num">{idx + 1}</span>
                <span className="hidden md:inline">
                  {idx + 1}. {w.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom-right: Ammo & active weapon */}
        <button
          type="button"
          onClick={onReload}
          className="pointer-events-auto px-3 sm:px-4 py-2 sm:py-2.5 bg-[#12161b]/90 hover:bg-[#1a2027] border border-white/14 rounded-xs text-right min-w-[104px] sm:min-w-[140px]"
        >
          <div className="flex items-baseline justify-end gap-1.5 leading-none">
            <span
              className={`font-display text-3xl font-bold tabular-nums ${
                lowAmmo ? 'text-[#f87171]' : 'text-white'
              }`}
            >
              {hud.ammoInMag}
            </span>
            <span className="font-mono-num text-sm text-[#9aa4b0]">/ {hud.ammoReserve}</span>
          </div>
          <div className="text-[11px] text-[#c5ced8] mt-1 truncate max-w-[145px]">
            {hud.weaponName}
          </div>
        </button>
      </div>
    </div>
  );
}
