import { Check, Lock, X } from 'lucide-react';
import { getWeapon, getWeaponSkin, WEAPON_SKINS, WEAPONS } from '../game/catalog';
import type { PlayerProfile, WeaponSkinId } from '../game/types';
import { WeaponSilhouette } from './BrandMark';

interface LoadoutDrawerProps {
  profile: PlayerProfile;
  selectedSlot: number;
  onSelectSlot: (slot: number) => void;
  onEquipWeapon: (slot: number, weaponId: string) => void;
  onEquipWeaponSkin: (weaponId: string, skinId: WeaponSkinId) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

const SLOT_LABELS = ['Primary', 'Secondary', 'Tactical'];

export function LoadoutDrawer({
  profile,
  selectedSlot,
  onSelectSlot,
  onEquipWeapon,
  onEquipWeaponSkin,
  onOpenShop,
  onClose,
}: LoadoutDrawerProps) {
  const activeWeaponId = profile.loadout[selectedSlot] ?? profile.loadout[0];
  const weapon = getWeapon(activeWeaponId);
  const activeSkinId = (profile.equippedWeaponSkins[weapon.id] ?? 'matte') as WeaponSkinId;
  const activeSkin = getWeaponSkin(activeSkinId);

  const statRows: { label: string; value: number }[] = [
    { label: 'Damage', value: weapon.stats.damage },
    { label: 'Fire Rate', value: weapon.stats.fireRate },
    { label: 'Accuracy', value: weapon.stats.accuracy },
    { label: 'Mobility', value: weapon.stats.mobility },
    { label: 'Range', value: weapon.stats.range },
  ];

  return (
    <aside className="fixed z-30 right-0 top-16 bottom-0 w-full sm:w-[410px] bg-[#12161b]/95 border-t sm:border-l border-white/12 flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-2xl font-bold leading-none text-white">Loadout</h2>
          <p className="text-xs text-[#9aa4b0] mt-1">
            {weapon.name} · {activeSkin.name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close loadout panel"
          className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Slot selector tabs */}
      <div className="grid grid-cols-3 gap-1 p-2 bg-[#0e1216] border-b border-white/10">
        {SLOT_LABELS.map((label, idx) => {
          const active = idx === selectedSlot;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelectSlot(idx)}
              className={`py-2 text-xs font-semibold rounded-xs transition-colors whitespace-nowrap ${
                active ? 'bg-[#f0a830] text-[#111418]' : 'text-[#b6c0cb] hover:bg-white/8'
              }`}
            >
              {idx + 1}. {label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto vz-scroll p-5 space-y-6">
        {/* Selected weapon stats */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-base font-semibold text-white">{weapon.name}</h3>
              <p className="text-xs text-[#9aa4b0]">
                {weapon.category.charAt(0).toUpperCase() + weapon.category.slice(1)} · {weapon.magSize} / {weapon.reserveAmmo} rounds · {weapon.fireRateRpm} RPM
              </p>
            </div>
            <WeaponSilhouette
              category={weapon.category}
              primary={activeSkin.primaryHex}
              accent={activeSkin.accentHex}
              className="w-24 h-9"
            />
          </div>
          <p className="text-xs text-[#b0b9c4] leading-relaxed mb-3.5">{weapon.description}</p>
          <div className="space-y-2">
            {statRows.map((row) => (
              <div key={row.label} className="flex items-center gap-3 text-xs">
                <span className="w-16 text-[#9aa4b0]">{row.label}</span>
                <div className="flex-1 h-1.5 bg-white/10 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#f0a830] origin-left transition-transform duration-200"
                    style={{ transform: `scaleX(${row.value / 100})` }}
                  />
                </div>
                <span className="w-7 text-right font-mono-num text-[#e3e8ee]">{row.value}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Weapons list */}
        <section className="pt-4 border-t border-white/10">
          <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Armory</h3>
          <div className="space-y-2">
            {WEAPONS.map((w) => {
              const owned = profile.ownedWeapons.includes(w.id);
              const equippedHere = activeWeaponId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => (owned ? onEquipWeapon(selectedSlot, w.id) : onOpenShop())}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xs border transition-colors ${
                    equippedHere
                      ? 'bg-[#1f262f] border-[#f0a830]'
                      : 'bg-[#171c22] hover:bg-[#1e242c] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <WeaponSilhouette category={w.category} primary="#8b96a3" accent="#c5ced8" className="w-16 h-7 shrink-0" />
                    <div className="text-left min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{w.name}</div>
                      <div className="text-xs text-[#9aa4b0]">
                        {w.category === 'smg' ? 'SMG' : w.category === 'shotgun' ? 'Shotgun' : 'Assault Rifle'}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 pl-2">
                    {equippedHere ? (
                      <Check className="w-4 h-4 text-[#f0a830]" />
                    ) : owned ? (
                      <span className="text-xs text-[#c5ced8]">Select</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-[#9aa4b0]">
                        <Lock className="w-3 h-3" />
                        {w.price?.amount.toLocaleString()} {w.price?.currency === 'gold' ? 'Gold' : 'Cr'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Weapon skins */}
        <section className="pt-4 border-t border-white/10">
          <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Weapon Finish</h3>
          <div className="grid grid-cols-2 gap-2">
            {WEAPON_SKINS.map((skin) => {
              const owned = profile.ownedWeaponSkins.includes(skin.id);
              const equipped = activeSkinId === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  onClick={() => (owned ? onEquipWeaponSkin(weapon.id, skin.id) : onOpenShop())}
                  className={`p-3 text-left rounded-xs border transition-colors ${
                    equipped
                      ? 'bg-[#1f262f] border-[#f0a830]'
                      : 'bg-[#171c22] hover:bg-[#1e242c] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex overflow-hidden rounded-xs border border-white/15">
                      <span className="w-4 h-4" style={{ backgroundColor: skin.primaryHex }} />
                      <span className="w-3 h-4" style={{ backgroundColor: skin.secondaryHex }} />
                      <span className="w-2 h-4" style={{ backgroundColor: skin.accentHex }} />
                    </div>
                    {equipped ? (
                      <Check className="w-3.5 h-3.5 text-[#f0a830]" />
                    ) : !owned ? (
                      <Lock className="w-3 h-3 text-[#8a95a1]" />
                    ) : null}
                  </div>
                  <div className="text-xs font-semibold text-white">{skin.name}</div>
                  <div className="text-[11px] text-[#9aa4b0] mt-0.5">
                    {owned
                      ? skin.rarity
                      : `${skin.price?.amount.toLocaleString()} ${skin.price?.currency === 'gold' ? 'Gold' : 'Cr'}`}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="p-4 border-t border-white/10 flex items-center justify-between text-xs text-[#9aa4b0]">
        <span>Applied live on operator & in match</span>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] font-semibold rounded-xs transition-colors whitespace-nowrap"
        >
          Done
        </button>
      </div>
    </aside>
  );
}
