import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { MatchResults, PauseMenu } from './components/MatchOverlays';
import { TouchControls } from './components/TouchControls';
import {
  WEAPONS,
  loadProfile,
  loadSettings,
  saveProfile,
  saveSettings,
  xpForNextLevel,
} from './game/data';
import { LwrpEngine } from './game/engine';
import type {
  GameSettings,
  GloveId,
  HudSnapshot,
  KitId,
  MapId,
  MatchConfig,
  MatchResult,
  PlayerProfile,
  WeaponId,
  WeaponSlot,
} from './game/types';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 900
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LwrpEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [selectedMap, setSelectedMap] = useState<MapId>('killhouse');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [touchMode, setTouchMode] = useState<boolean>(() => detectTouchDevice());

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const touchModeRef = useRef(touchMode);
  touchModeRef.current = touchMode;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new LwrpEngine(el, loadSettings(), {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (res) => {
        const cur = profileRef.current;
        let xp = cur.xp + res.xpEarned;
        let level = cur.level;
        let leveledUp = false;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          leveledUp = true;
        }
        const nextProfile: PlayerProfile = {
          ...cur,
          xp,
          level,
          coins: cur.coins + res.coinsEarned,
          totalKills: cur.totalKills + res.kills,
          totalMatches: cur.totalMatches + 1,
          bestWave: Math.max(cur.bestWave, res.waveReached),
        };
        setProfile(nextProfile);
        saveProfile(nextProfile);
        setResult({ ...res, newLevel: level, leveledUp });
      },
      onContextLost: () => setContextLost(true),
    });
    const curInit = profileRef.current;
    engine.setGear(curInit.gloveId, curInit.kitId, curInit.primary);
    engine.setTouchMode(touchModeRef.current);
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const cur = profileRef.current;
      engine.startMatch({
        mode: 'deathmatch',
        mapId: 'killhouse',
        difficulty: 'normal',
        botCount: 6,
        targetKills: 25,
        primary: cur.primary,
        secondary: cur.secondary,
      });
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine synced whenever touch mode is toggled
  useEffect(() => {
    engineRef.current?.setTouchMode(touchMode);
  }, [touchMode]);

  // Switch automatically into touch mode if the user touches the screen on a hybrid device
  useEffect(() => {
    const onFirstTouch = () => {
      setTouchMode(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  const phase = hud?.phase ?? 'menu';

  // Expose top-level state for deterministic verification & accessibility
  useEffect(() => {
    document.body.dataset.state =
      phase === 'menu'
        ? 'title'
        : phase === 'results'
          ? 'gameover'
          : phase === 'paused'
            ? 'paused'
            : 'playing';
  }, [phase]);

  const handleSelectMap = useCallback((mapId: MapId) => {
    setSelectedMap(mapId);
    engineRef.current?.previewMap(mapId);
  }, []);

  const handleSelectWeapon = useCallback((slot: WeaponSlot, weaponId: WeaponId) => {
    if (slot === 'melee') return;
    setProfile((prev) => {
      const next: PlayerProfile = {
        ...prev,
        primary: slot === 'primary' ? weaponId : prev.primary,
        secondary: slot === 'secondary' ? weaponId : prev.secondary,
      };
      saveProfile(next);
      if (slot === 'primary') {
        engineRef.current?.setGear(next.gloveId, next.kitId, next.primary);
      }
      return next;
    });
  }, []);

  const handleSelectGlove = useCallback((gloveId: GloveId) => {
    setProfile((prev) => {
      const next: PlayerProfile = { ...prev, gloveId };
      saveProfile(next);
      engineRef.current?.setGear(next.gloveId, next.kitId, next.primary);
      return next;
    });
  }, []);

  const handleSelectKit = useCallback((kitId: KitId) => {
    setProfile((prev) => {
      const next: PlayerProfile = { ...prev, kitId };
      saveProfile(next);
      engineRef.current?.setGear(next.gloveId, next.kitId, next.primary);
      return next;
    });
  }, []);

  const handlePreviewGear = useCallback((active: boolean) => {
    engineRef.current?.setGearPreview(active, profileRef.current.primary);
  }, []);

  const handleUnlockWeapon = useCallback((weaponId: WeaponId) => {
    const def = WEAPONS[weaponId];
    setProfile((prev) => {
      if (prev.unlockedWeapons.includes(weaponId) || prev.coins < def.price) return prev;
      const next: PlayerProfile = {
        ...prev,
        coins: prev.coins - def.price,
        unlockedWeapons: [...prev.unlockedWeapons, weaponId],
        primary: def.slot === 'primary' ? weaponId : prev.primary,
        secondary: def.slot === 'secondary' ? weaponId : prev.secondary,
      };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleStartMatch = useCallback((config: MatchConfig) => {
    setResult(null);
    engineRef.current?.setTouchMode(touchModeRef.current);
    engineRef.current?.startMatch(config);
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchLook = useCallback((dx: number, dy: number) => {
    engineRef.current?.applyTouchLook(dx, dy);
  }, []);

  const handleTouchFire = useCallback((down: boolean) => {
    engineRef.current?.setTouchFire(down);
  }, []);

  const handleToggleAds = useCallback(() => {
    engineRef.current?.toggleAds();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.jump();
  }, []);

  const handleToggleCrouch = useCallback(() => {
    engineRef.current?.toggleCrouch();
  }, []);

  const handleReload = useCallback(() => {
    engineRef.current?.reload();
  }, []);

  const handleCycleFireMode = useCallback(() => {
    engineRef.current?.cycleFireMode();
  }, []);

  const handleCycleScopeZoom = useCallback(() => {
    engineRef.current?.cycleScopeZoom();
  }, []);

  const handleThrowGrenade = useCallback(() => {
    engineRef.current?.throwGrenade();
  }, []);

  const handleQuickMelee = useCallback(() => {
    engineRef.current?.quickMelee();
  }, []);

  const handleSwitchSlot = useCallback((slot: WeaponSlot) => {
    engineRef.current?.switchSlot(slot);
  }, []);

  const handleToggleTouchMode = useCallback(() => {
    setTouchMode((prev) => !prev);
  }, []);

  const handleToggleScoreboard = useCallback((open: boolean) => {
    engineRef.current?.setScoreboard(open);
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0b0f14]">
      {/* Dedicated WebGL canvas container isolated from React HUD re-renders */}
      <div
        ref={mountRef}
        className={`absolute inset-0 ${phase === 'playing' ? 'touch-game-area' : ''}`}
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f14]/95 p-6 text-center">
          <div className="max-w-sm border border-white/20 bg-[#141b24] p-6">
            <h2 className="font-display text-2xl font-bold text-white">
              {settings.lang === 'ar' ? 'انقطع سياق الرسوميات' : 'Graphics Context Lost'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {settings.lang === 'ar'
                ? 'أعاد المتصفح تشغيل محرك العرض ثلاثي الأبعاد. أعد تحميل الصفحة للمتابعة.'
                : 'Your browser reset the 3D renderer. Reload the page to resume playing.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950"
            >
              {settings.lang === 'ar' ? 'إعادة التحميل' : 'Reload'}
            </button>
          </div>
        </div>
      )}

      {phase === 'menu' && (
        <MainMenu
          profile={profile}
          settings={settings}
          selectedMap={selectedMap}
          onSelectMap={handleSelectMap}
          onSelectWeapon={handleSelectWeapon}
          onUnlockWeapon={handleUnlockWeapon}
          onSelectGlove={handleSelectGlove}
          onSelectKit={handleSelectKit}
          onPreviewGear={handlePreviewGear}
          onUpdateSettings={handleUpdateSettings}
          onStartMatch={handleStartMatch}
        />
      )}

      {hud && (phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          touchMode={touchMode}
          onPause={() => engineRef.current?.pause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleTouchMode={handleToggleTouchMode}
          onToggleScoreboard={handleToggleScoreboard}
        />
      )}

      {hud && phase === 'playing' && touchMode && (
        <TouchControls
          hud={hud}
          onMove={handleTouchMove}
          onLook={handleTouchLook}
          onFire={handleTouchFire}
          onToggleAds={handleToggleAds}
          onJump={handleJump}
          onToggleCrouch={handleToggleCrouch}
          onReload={handleReload}
          onCycleFireMode={handleCycleFireMode}
          onCycleScopeZoom={handleCycleScopeZoom}
          onThrowGrenade={handleThrowGrenade}
          onQuickMelee={handleQuickMelee}
          onSwitchSlot={handleSwitchSlot}
        />
      )}

      {phase === 'paused' && (
        <PauseMenu
          touchMode={touchMode}
          lang={settings.lang}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => {
            setResult(null);
            engineRef.current?.restartMatch();
          }}
          onQuitToMenu={() => {
            setResult(null);
            engineRef.current?.returnToMenu();
          }}
        />
      )}

      {phase === 'results' && result && (
        <MatchResults
          result={result}
          lang={settings.lang}
          onPlayAgain={() => {
            setResult(null);
            engineRef.current?.restartMatch();
          }}
          onReturnToMenu={() => {
            setResult(null);
            engineRef.current?.returnToMenu();
          }}
        />
      )}
    </div>
  );
}
