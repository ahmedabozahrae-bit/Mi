import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { BOT_DIFFICULTY, MAP_LIST, WEAPONS, xpForNextLevel } from '../game/data';
import type {
  Difficulty,
  GameMode,
  GameSettings,
  GloveId,
  KitId,
  MapId,
  MatchConfig,
  PlayerProfile,
  WeaponId,
  WeaponSlot,
} from '../game/types';
import { LoadoutPanel } from './LoadoutPanel';

interface MainMenuProps {
  profile: PlayerProfile;
  settings: GameSettings;
  selectedMap: MapId;
  onSelectMap: (mapId: MapId) => void;
  onSelectWeapon: (slot: WeaponSlot, id: WeaponId) => void;
  onUnlockWeapon: (id: WeaponId) => void;
  onSelectGlove: (gloveId: GloveId) => void;
  onSelectKit: (kitId: KitId) => void;
  onPreviewGear: (active: boolean) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onStartMatch: (config: MatchConfig) => void;
}

type MenuTab = 'play' | 'loadout' | 'story' | 'settings';

export const MainMenu: React.FC<MainMenuProps> = ({
  profile,
  settings,
  selectedMap,
  onSelectMap,
  onSelectWeapon,
  onUnlockWeapon,
  onSelectGlove,
  onSelectKit,
  onPreviewGear,
  onUpdateSettings,
  onStartMatch,
}) => {
  const [tab, setTab] = useState<MenuTab>('play');
  const [mode, setMode] = useState<GameMode>('deathmatch');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [botCount, setBotCount] = useState<number>(6);
  const [targetKills, setTargetKills] = useState<number>(25);

  const nextXp = xpForNextLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / nextXp) * 100));
  const ar = settings.lang === 'ar';

  const launch = () => {
    onStartMatch({
      mode,
      mapId: selectedMap,
      difficulty,
      botCount,
      targetKills,
      primary: profile.primary,
      secondary: profile.secondary,
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tab !== 'play') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        launch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const tabLabels: Record<MenuTab, string> = {
    play: ar ? 'اللعب' : 'Play',
    loadout: ar ? 'الأسلحة والطقم' : 'Loadout & Gear',
    story: ar ? 'القصة' : 'Story',
    settings: ar ? 'الإعدادات' : 'Settings',
  };

  const diffLabels: Record<Difficulty, string> = {
    easy: ar ? 'سهل' : BOT_DIFFICULTY.easy.label,
    normal: ar ? 'متوسط' : BOT_DIFFICULTY.normal.label,
    hard: ar ? 'صعب' : BOT_DIFFICULTY.hard.label,
    veteran: ar ? 'محترف' : BOT_DIFFICULTY.veteran.label,
  };

  return (
    <div className="menu-scroll-area safe-area-pad fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#0b0f14]/92 via-[#0b0f14]/70 to-[#0b0f14]/35 sm:p-6 md:p-10">
      {/* Top bar — 3 zones */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 sm:gap-8 sm:pb-4">
        <div className="font-display text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0 sm:text-2xl">
          Local Warfare Re: Portable
        </div>
        <nav className="flex items-center gap-4 sm:gap-6">
          {(['play', 'loadout', 'story', 'settings'] as MenuTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`border-b-2 pb-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                tab === t
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-300 hover:text-white'
              }`}
            >
              {tabLabels[t]}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2.5 text-xs text-slate-300 whitespace-nowrap shrink-0 sm:gap-3">
          <span>
            {ar ? 'مستوى' : 'Lv'} <strong className="font-mono-num text-white">{profile.level}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {ar ? 'عملات' : 'Coins'} <strong className="font-mono-num text-amber-400">{profile.coins}</strong>
          </span>
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, lang: ar ? 'en' : 'ar' })}
            className="border border-white/20 bg-[#141b24] px-2 py-1 text-[11px] font-bold text-amber-300 hover:border-amber-400"
          >
            {ar ? 'EN' : 'AR'}
          </button>
        </div>
      </header>

      {/* Main content area */}
      <div className={`my-auto w-full py-4 sm:py-6 ${tab === 'loadout' ? 'max-w-2xl' : 'max-w-3xl'}`}>
        {tab === 'play' && (
          <div className="flex flex-col gap-4 sm:gap-6">
            <div>
              <h1 className="font-display text-3xl font-bold leading-[0.98] text-white sm:text-5xl md:text-6xl" style={{ textWrap: 'balance' }}>
                {mode === 'deathmatch'
                  ? ar ? 'قتال الموت' : 'DeathMatch'
                  : ar ? 'البقاء ضد الزومبي' : 'Zombie Survival'}
              </h1>
              <p className="mt-1.5 max-w-xl text-xs text-slate-300 sm:mt-2 sm:text-sm">
                {mode === 'deathmatch'
                  ? ar
                    ? 'معركة تكتيكية حرة مع بوتات ذكية وركض تلقائي وحقائب إسعاف ودروع داخل الساحة.'
                    : 'Free-for-all tactical firefight against autonomous bots. First operator to reach the elimination target wins.'
                  : ar
                    ? 'قاوم موجات الزومبي المتصاعدة مع صناديق الذخيرة والإسعاف والدروع داخل الساحة.'
                    : 'Hold the arena against escalating waves of walkers, runners, and armored brutes with inter-wave resupply.'}
              </p>
            </div>

            {/* Mode selector */}
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="mb-1.5 text-xs text-slate-400">{ar ? 'وضع اللعب' : 'Game Mode'}</div>
                <div className="flex items-center gap-1 bg-[#141b24] p-1">
                  <button
                    onClick={() => setMode('deathmatch')}
                    className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'deathmatch' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {ar ? 'قتال الموت' : 'DeathMatch'}
                  </button>
                  <button
                    onClick={() => setMode('zombie')}
                    className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'zombie' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {ar ? 'بقاء الزومبي' : 'Zombie Survival'}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs text-slate-400">{ar ? 'الصعوبة' : 'Difficulty'}</div>
                <div className="flex items-center gap-1 bg-[#141b24] p-1">
                  {(['easy', 'normal', 'hard', 'veteran'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        difficulty === d ? 'bg-slate-200 text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {diffLabels[d]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Arena selector (live-updates 3D scene behind menu!) */}
            <div>
              <div className="mb-1.5 text-xs text-slate-400">{ar ? 'الساحة' : 'Arena'}</div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {MAP_LIST.map((m) => {
                  const active = selectedMap === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectMap(m.id)}
                      className={`border px-4 py-3 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-[#17212e]/95 text-white'
                          : 'border-white/15 bg-[#0e141c]/88 text-slate-300 hover:border-white/35 hover:text-white'
                      }`}
                    >
                      <div className="font-display text-xl font-bold leading-tight">{m.name}</div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {m.subtitle} · {m.setting}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DeathMatch options */}
            {mode === 'deathmatch' && (
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <div className="mb-1.5 text-xs text-slate-400">{ar ? 'عدد البوتات' : 'Bots'}</div>
                  <div className="flex items-center gap-1 bg-[#141b24] p-1">
                    {[3, 5, 6, 8].map((n) => (
                      <button
                        key={n}
                        onClick={() => setBotCount(n)}
                        className={`font-mono-num px-3 py-1.5 text-xs font-semibold ${
                          botCount === n ? 'bg-slate-200 text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-xs text-slate-400">{ar ? 'هدف القتل' : 'Elimination Target'}</div>
                  <div className="flex items-center gap-1 bg-[#141b24] p-1">
                    {[15, 25, 40].map((t) => (
                      <button
                        key={t}
                        onClick={() => setTargetKills(t)}
                        className={`font-mono-num px-3 py-1.5 text-xs font-semibold ${
                          targetKills === t ? 'bg-slate-200 text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Launch action & equipped summary */}
            <div className="flex flex-wrap items-center gap-3 pt-1 sm:gap-5">
              <button
                data-start="true"
                onClick={launch}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2.5 bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap sm:flex-initial sm:px-8 sm:py-3.5"
              >
                <Play className="h-4 w-4 fill-current" />
                {ar ? 'ابدأ المعركة' : 'Play Match'}
              </button>
              <button
                onClick={() => setTab('loadout')}
                className="min-h-[48px] flex-1 border border-white/20 bg-[#0e141c]/88 px-4 py-3 text-xs font-medium text-slate-200 hover:border-white/40 whitespace-nowrap sm:flex-initial sm:px-5 sm:py-3.5"
              >
                {ar ? 'العتاد' : 'Loadout'} · {WEAPONS[profile.primary].name} / {WEAPONS[profile.secondary].name}
              </button>
            </div>
          </div>
        )}

        {tab === 'loadout' && (
          <div className="border border-white/15 bg-[#0b0f14]/92 p-4 sm:p-6">
            <LoadoutPanel
              profile={profile}
              lang={settings.lang}
              onSelectWeapon={onSelectWeapon}
              onUnlockWeapon={onUnlockWeapon}
              onSelectGlove={onSelectGlove}
              onSelectKit={onSelectKit}
              onPreviewGear={onPreviewGear}
            />
          </div>
        )}

        {tab === 'story' && (
          <div className="max-w-2xl border border-white/15 bg-[#0b0f14]/94 p-4 sm:p-6" dir={ar ? 'rtl' : 'ltr'}>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {ar ? 'ملف العملية · سري 2039' : 'Operation Dossier · Classified 2039'}
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              {ar ? 'مشروع الصمت الأسود' : 'Project Black Silence'}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
              {ar
                ? 'في عام 2039، انهار قمر اتصالات عسكري فوق حوض صناعي صحراوي مطلقاً مادة نانوية تجريبية تُدعى (HELIX-9). خلال 48 ساعة، تحوّلت وحدات الحراسة الآلية في مجمع التدريب إلى أنظمة معادية بلا تحكم، بينما أصابت السلالة البيولوجية العاملين داخل المصانع الليلية وحولتهم إلى مخلوقات عدوانية.'
                : 'In 2039, a military relay satellite fell over an arid industrial corridor, rupturing a containment canister filled with an experimental neural aerosol codenamed HELIX-9. Within 48 hours, automated tactical rigs lost command locks while infected workers overran the night foundry.'}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
              <div className="border border-white/10 bg-[#111822] p-3">
                <div className="font-display text-base font-bold text-amber-300">Killhouse</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {ar
                    ? 'ساحة التدريب المعزولة: حيث انقطعت الإشارة أولاً وبدأت الاشتباكات مع الفرق المنفصلة.'
                    : 'Isolated CQB yard where the command link dropped and rogue squad units locked down the perimeter.'}
                </p>
              </div>
              <div className="border border-white/10 bg-[#111822] p-3">
                <div className="font-display text-base font-bold text-amber-300">Dust Outpost</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {ar
                    ? 'المخفر الصحراوي المتقدم: آخر نقطة اتصال قادرة على إرسال شيفرة الإغلاق قبل توسّع التفشي.'
                    : 'Desert relay compound holding the final uplink beacon capable of transmitting the lockdown key.'}
                </p>
              </div>
              <div className="border border-white/10 bg-[#111822] p-3">
                <div className="font-display text-base font-bold text-amber-300">Night Foundry</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {ar
                    ? 'المصنع الليلي: بؤرة التسرب الرئيسية حيث تتحرك الموجات المصابة والمدرعة تحت الأمطار.'
                    : 'Rain-slicked heavy foundry at ground zero where waves of infected runners and armored brutes surge.'}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-300">
              <span>
                {ar
                  ? 'المهمة: تأمين القطاعات الثلاثة واستعادة جهاز الإشارة قبل شروق الشمس.'
                  : 'Directive: Secure all three sectors and purge the breach before dawn.'}
              </span>
              <button
                type="button"
                onClick={() => setTab('play')}
                className="bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 shrink-0"
              >
                {ar ? 'العودة للعب' : 'Deploy'}
              </button>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="max-w-lg border border-white/15 bg-[#0b0f14]/94 p-4 sm:p-6">
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {ar ? 'الإعدادات' : 'Settings'}
            </h2>
            <div className="mt-4 flex flex-col gap-5 sm:mt-5">
              <div>
                <div className="mb-2 flex justify-between text-xs text-slate-300">
                  <span>{ar ? 'حساسية التصويب' : 'Aim Sensitivity (Mouse & Touch)'}</span>
                  <span className="font-mono-num text-amber-400">{settings.sensitivity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.4}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => onUpdateSettings({ ...settings, sensitivity: Number(e.target.value) })}
                  className="tactical-range w-full"
                />
              </div>

              <div>
                <div className="mb-2 flex justify-between text-xs text-slate-300">
                  <span>{ar ? 'مستوى الصوت' : 'Master Volume'}</span>
                  <span className="font-mono-num text-amber-400">{Math.round(settings.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) => onUpdateSettings({ ...settings, volume: Number(e.target.value) })}
                  className="tactical-range w-full"
                />
              </div>

              <div>
                <div className="mb-2 flex justify-between text-xs text-slate-300">
                  <span>{ar ? 'مجال الرؤية FOV' : 'Field of View'}</span>
                  <span className="font-mono-num text-amber-400">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={95}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => onUpdateSettings({ ...settings, fov: Number(e.target.value) })}
                  className="tactical-range w-full"
                />
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 text-xs text-slate-300">{ar ? 'جودة الرسوميات' : 'Graphics Quality'}</div>
                <div className="grid grid-cols-3 gap-1 bg-[#141b24] p-1">
                  {(['low', 'medium', 'high'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, quality: q })}
                      className={`min-h-[38px] text-xs font-semibold capitalize transition-colors ${
                        settings.quality === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {ar ? (q === 'low' ? 'منخفض' : q === 'medium' ? 'متوسط' : 'عالي') : q}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between border-t border-white/10 pt-4 text-sm text-slate-200">
                <span>{ar ? 'الركض التلقائي للأمام (Auto-Sprint)' : 'Auto-Sprint When Moving Forward'}</span>
                <input
                  type="checkbox"
                  checked={settings.autoSprint}
                  onChange={(e) => onUpdateSettings({ ...settings, autoSprint: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between border-t border-white/10 pt-4 text-sm text-slate-200">
                <span>{ar ? 'عكس النظر العمودي' : 'Invert Vertical Look'}</span>
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => onUpdateSettings({ ...settings, invertY: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Footer record summary */}
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span>{ar ? 'القتل' : 'Eliminations'} <strong className="font-mono-num text-slate-200">{profile.totalKills}</strong></span>
          <span aria-hidden="true">·</span>
          <span>{ar ? 'أفضل موجة' : 'Best Wave'} <strong className="font-mono-num text-slate-200">{profile.bestWave}</strong></span>
          <span aria-hidden="true">·</span>
          <span>{ar ? 'المباريات' : 'Matches'} <strong className="font-mono-num text-slate-200">{profile.totalMatches}</strong></span>
        </div>
        <div className="flex items-center gap-2.5">
          <span>XP {profile.xp} / {nextXp}</span>
          <div className="h-1.5 w-24 bg-slate-800">
            <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
          </div>
        </div>
      </footer>
    </div>
  );
};
