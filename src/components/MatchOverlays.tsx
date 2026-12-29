import React from 'react';
import { MAPS } from '../game/data';
import type { MatchResult } from '../game/types';

interface PauseMenuProps {
  touchMode?: boolean;
  lang?: 'ar' | 'en';
  onResume: () => void;
  onRestart: () => void;
  onQuitToMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  touchMode = false,
  lang = 'ar',
  onResume,
  onRestart,
  onQuitToMenu,
}) => {
  const ar = lang === 'ar';
  return (
    <div className="menu-scroll-area fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/58 p-4">
      <div className="w-[min(360px,92vw)] border border-white/20 bg-[#0b0f14]/96 p-5 sm:p-7">
        <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
          {ar ? 'إيقاف مؤقت' : 'Paused'}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {touchMode
            ? ar
              ? 'عصا اليسار للحركة والركض · اسحب اليمين للتصويب · زر الطعن السريع للهجوم القريب'
              : 'Left joystick move (push up to sprint) · Drag right side to aim · Quick melee button for close strike'
            : ar
              ? 'WASD حركة · كليك إطلاق · كليك يمين تصويب · E طعن سريع · R تعمير · G قنبلة'
              : 'WASD move · Click fire · Right-click ADS · E quick melee · R reload · G grenade'}
        </p>
        <div className="mt-5 flex flex-col gap-2.5 sm:mt-6">
          <button
            onClick={onResume}
            className="min-h-[44px] w-full bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {ar ? 'متابعة اللعب' : 'Resume Match'}
          </button>
          <button
            onClick={onRestart}
            className="min-h-[44px] w-full border border-white/15 bg-[#141b24] py-2.5 text-sm font-medium text-slate-100 hover:bg-[#1e2835]"
          >
            {ar ? 'إعادة الجولة' : 'Restart Match'}
          </button>
          <button
            onClick={onQuitToMenu}
            className="min-h-[44px] w-full border border-white/10 py-2.5 text-sm font-medium text-slate-400 hover:text-white"
          >
            {ar ? 'القائمة الرئيسية' : 'Return to Menu'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface MatchResultsProps {
  result: MatchResult;
  lang?: 'ar' | 'en';
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
}

export const MatchResults: React.FC<MatchResultsProps> = ({
  result,
  lang = 'ar',
  onPlayAgain,
  onReturnToMenu,
}) => {
  const accuracy = result.shotsFired > 0 ? Math.round((result.shotsHit / result.shotsFired) * 100) : 0;
  const kd = result.deaths > 0 ? (result.kills / result.deaths).toFixed(2) : result.kills.toFixed(2);
  const ar = lang === 'ar';

  return (
    <div className="menu-scroll-area fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/68 p-4">
      <div className="my-auto w-[min(600px,95vw)] border border-white/20 bg-[#0b0f14]/96 p-5 sm:p-7">
        <div className="flex items-baseline justify-between border-b border-white/10 pb-3">
          <div>
            <div className={`text-xs font-semibold ${result.victory ? 'text-emerald-400' : 'text-red-400'}`}>
              {result.mode === 'zombie'
                ? ar ? 'انتهى البقاء' : 'Survival Ended'
                : result.victory
                  ? ar ? 'انتصار' : 'Victory'
                  : ar ? 'هزيمة' : 'Defeat'}
            </div>
            <h2 className="font-display text-4xl font-bold text-white">
              {result.mode === 'zombie'
                ? ar ? `وصلت للموجة ${result.waveReached}` : `Wave ${result.waveReached} Reached`
                : MAPS[result.mapId].name}
            </h2>
          </div>
          <div className="text-right text-xs text-slate-400">
            <div>+{result.xpEarned} XP</div>
            <div className="font-mono-num text-sm font-semibold text-amber-400">
              +{result.coinsEarned} {ar ? 'عملة' : 'Coins'}
            </div>
            {result.leveledUp && (
              <div className="mt-0.5 font-semibold text-emerald-400">
                {ar ? `وصلت للمستوى ${result.newLevel}` : `Level ${result.newLevel} Reached`}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="border border-white/10 bg-[#121923] p-3">
            <div className="text-[11px] text-slate-400">{ar ? 'القتل' : 'Eliminations'}</div>
            <div className="font-display font-mono-num text-3xl font-bold text-white">{result.kills}</div>
          </div>
          <div className="border border-white/10 bg-[#121923] p-3">
            <div className="text-[11px] text-slate-400">{ar ? 'نسبة K/D' : 'K/D Ratio'}</div>
            <div className="font-display font-mono-num text-3xl font-bold text-white">{kd}</div>
          </div>
          <div className="border border-white/10 bg-[#121923] p-3">
            <div className="text-[11px] text-slate-400">{ar ? 'إصابة الرأس' : 'Headshots'}</div>
            <div className="font-display font-mono-num text-3xl font-bold text-amber-400">{result.headshots}</div>
          </div>
          <div className="border border-white/10 bg-[#121923] p-3">
            <div className="text-[11px] text-slate-400">{ar ? 'الدقة' : 'Accuracy'}</div>
            <div className="font-display font-mono-num text-3xl font-bold text-white">{accuracy}%</div>
          </div>
        </div>

        {result.scoreboard.length > 1 && (
          <div className="mt-5 max-h-44 overflow-y-auto border-t border-white/10 pt-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400">
                  <th className="py-1 font-medium">{ar ? 'المقاتل' : 'Operator'}</th>
                  <th className="py-1 text-right font-medium">{ar ? 'قتل' : 'Kills'}</th>
                  <th className="py-1 text-right font-medium">{ar ? 'موت' : 'Deaths'}</th>
                  <th className="py-1 text-right font-medium">HS</th>
                </tr>
              </thead>
              <tbody>
                {result.scoreboard.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-t border-white/5 ${row.isPlayer ? 'font-semibold text-amber-400' : 'text-slate-200'}`}
                  >
                    <td className="py-1.5">{row.name}</td>
                    <td className="font-mono-num py-1.5 text-right">{row.kills}</td>
                    <td className="font-mono-num py-1.5 text-right">{row.deaths}</td>
                    <td className="font-mono-num py-1.5 text-right">{row.headshots}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {ar ? 'العب مجدداً' : 'Play Again'}
          </button>
          <button
            onClick={onReturnToMenu}
            className="flex-1 border border-white/15 bg-[#141b24] py-2.5 text-sm font-medium text-slate-100 hover:bg-[#1e2835]"
          >
            {ar ? 'القائمة الرئيسية' : 'Main Menu'}
          </button>
        </div>
      </div>
    </div>
  );
};
