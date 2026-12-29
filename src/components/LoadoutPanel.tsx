import React, { useEffect, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { GLOVE_LIST, KIT_LIST, PRIMARY_WEAPONS, SECONDARY_WEAPONS, WEAPONS } from '../game/data';
import type { GloveId, KitId, PlayerProfile, WeaponId, WeaponSlot } from '../game/types';

interface LoadoutPanelProps {
  profile: PlayerProfile;
  lang?: 'ar' | 'en';
  onSelectWeapon: (slot: WeaponSlot, weaponId: WeaponId) => void;
  onUnlockWeapon: (weaponId: WeaponId) => void;
  onSelectGlove: (gloveId: GloveId) => void;
  onSelectKit: (kitId: KitId) => void;
  onPreviewGear?: (active: boolean) => void;
}

const StatBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="flex items-center gap-3 text-xs">
    <span className="w-20 text-slate-400">{label}</span>
    <div className="h-1.5 flex-1 bg-slate-800">
      <div className="h-full bg-amber-400" style={{ width: `${value}%` }} />
    </div>
    <span className="font-mono-num w-8 text-right text-slate-300">{value}</span>
  </div>
);

export const LoadoutPanel: React.FC<LoadoutPanelProps> = ({
  profile,
  lang = 'ar',
  onSelectWeapon,
  onUnlockWeapon,
  onSelectGlove,
  onSelectKit,
  onPreviewGear,
}) => {
  const [slotTab, setSlotTab] = useState<'primary' | 'secondary' | 'gear'>('primary');
  const list = slotTab === 'secondary' ? SECONDARY_WEAPONS : PRIMARY_WEAPONS;
  const equippedId = slotTab === 'secondary' ? profile.secondary : profile.primary;
  const [previewId, setPreviewId] = useState<WeaponId>(equippedId);
  const activePreview = list.includes(previewId) ? previewId : equippedId;
  const def = WEAPONS[activePreview];
  const unlocked = profile.unlockedWeapons.includes(def.id);
  const canAfford = profile.coins >= def.price;
  const ar = lang === 'ar';

  useEffect(() => {
    onPreviewGear?.(slotTab === 'gear');
    return () => onPreviewGear?.(false);
  }, [slotTab, onPreviewGear]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-[#141b24] p-1">
          <button
            onClick={() => {
              setSlotTab('primary');
              setPreviewId(profile.primary);
            }}
            className={`px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              slotTab === 'primary' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {ar ? 'سلاح رئيسي' : 'Primary'}
          </button>
          <button
            onClick={() => {
              setSlotTab('secondary');
              setPreviewId(profile.secondary);
            }}
            className={`px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              slotTab === 'secondary' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {ar ? 'سلاح ثانوي' : 'Secondary'}
          </button>
          <button
            onClick={() => setSlotTab('gear')}
            className={`px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              slotTab === 'gear' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {ar ? 'الجونتي والطقم' : 'Gloves & Kit'}
          </button>
        </div>
        <div className="text-xs text-slate-300">
          {ar ? 'عملات' : 'Coins'}{' '}
          <span className="font-mono-num font-semibold text-amber-400">{profile.coins}</span>
        </div>
      </div>

      {slotTab === 'gear' ? (
        <div className="flex flex-col gap-5" dir={ar ? 'rtl' : 'ltr'}>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">
                {ar ? 'قفازات اليد (الجونتي)' : 'Tactical Gloves'}
              </h3>
              <span className="text-[11px] text-amber-300">
                {ar ? 'معاينة ثلاثية الأبعاد مباشرة' : 'Live 3D preview on the right'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {GLOVE_LIST.map((g) => {
                const active = profile.gloveId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGlove(g.id)}
                    className={`flex items-center gap-3 border p-2.5 text-start transition-colors ${
                      active
                        ? 'border-amber-400 bg-[#1a2432] text-white'
                        : 'border-white/10 bg-[#111720] text-slate-300 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-10 w-10 shrink-0 border border-white/20"
                      style={{ background: g.swatchBg }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-base font-bold leading-tight">
                        {ar ? g.nameAr : g.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {ar ? g.styleAr : g.style}
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="mb-2 font-display text-xl font-bold text-white">
              {ar ? 'الطقم والبدلة التكتيكية' : 'Operator Kit & Sleeves'}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {KIT_LIST.map((k) => {
                const active = profile.kitId === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => onSelectKit(k.id)}
                    className={`flex items-center gap-3 border p-2.5 text-start transition-colors ${
                      active
                        ? 'border-amber-400 bg-[#1a2432] text-white'
                        : 'border-white/10 bg-[#111720] text-slate-300 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-10 w-10 shrink-0 border border-white/20"
                      style={{ background: k.swatchBg }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-base font-bold leading-tight">
                        {ar ? k.nameAr : k.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {ar ? k.styleAr : k.style}
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col gap-1.5">
            {list.map((id) => {
              const w = WEAPONS[id];
              const isOwned = profile.unlockedWeapons.includes(id);
              const isEquipped = equippedId === id;
              const isSelected = activePreview === id;
              return (
                <button
                  key={id}
                  onClick={() => setPreviewId(id)}
                  className={`flex items-center justify-between border px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-amber-400 bg-[#1a2432] text-white'
                      : 'border-white/10 bg-[#111720] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div>
                    <div className="font-display text-lg font-bold leading-tight">{w.name}</div>
                    <div className="text-[11px] text-slate-400">{w.category}</div>
                  </div>
                  <div className="text-xs">
                    {isEquipped ? (
                      <span className="flex items-center gap-1 font-medium text-emerald-400">
                        <Check className="h-3.5 w-3.5" /> {ar ? 'مجهز' : 'Equipped'}
                      </span>
                    ) : isOwned ? (
                      <span className="text-slate-400">{ar ? 'مملوك' : 'Owned'}</span>
                    ) : (
                      <span className="flex items-center gap-1 font-mono-num text-amber-400">
                        <Lock className="h-3 w-3" /> {w.price}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between border border-white/10 bg-[#111720] p-5">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-3xl font-bold text-white">{def.name}</h3>
                <span className="text-xs text-slate-400">
                  {def.category} · {ar ? 'مخزن' : 'Mag'} {def.magSize} / {def.reserveAmmo}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{def.description}</p>

              <div className="mt-5 flex flex-col gap-2.5">
                <StatBar label={ar ? 'الضرر' : 'Damage'} value={def.stats.damage} />
                <StatBar label={ar ? 'سرعة الإطلاق' : 'Fire Rate'} value={def.stats.fireRate} />
                <StatBar label={ar ? 'الدقة' : 'Accuracy'} value={def.stats.accuracy} />
                <StatBar label={ar ? 'الحركة' : 'Mobility'} value={def.stats.mobility} />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 sm:mt-6">
              <div className="text-xs text-slate-400">
                {ar ? 'السكين: طعن سريع (E) · القنابل: 3' : 'Melee: Combat Knife (E) · Throwables: 3 Frag Grenades'}
              </div>
              {unlocked ? (
                <button
                  onClick={() => onSelectWeapon(slotTab, def.id)}
                  disabled={equippedId === def.id}
                  className={`min-h-[40px] px-5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    equippedId === def.id
                      ? 'bg-emerald-900/50 text-emerald-300'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {equippedId === def.id
                    ? ar ? 'مجهز حالياً' : 'Equipped'
                    : ar ? 'تجهيز السلاح' : 'Equip Weapon'}
                </button>
              ) : (
                <button
                  onClick={() => onUnlockWeapon(def.id)}
                  disabled={!canAfford}
                  className={`min-h-[40px] px-5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    canAfford
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  {ar ? `فتح · ${def.price} عملة` : `Unlock · ${def.price} Coins`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
