import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { FEATURED_BUNDLE, getWeapon, SHOP_ITEMS } from '../game/catalog';
import type { OperatorId, OperatorSkinId, PlayerProfile, ShopItem, WeaponSkinId } from '../game/types';
import { WeaponSilhouette } from './BrandMark';

interface ShopModalProps {
  profile: PlayerProfile;
  onBuyItem: (item: ShopItem) => void;
  onBuyBundle: () => void;
  onEquipFromShop: (item: ShopItem) => void;
  onClose: () => void;
}

type FilterKind = 'all' | ShopItem['kind'];

export function ShopModal({
  profile,
  onBuyItem,
  onBuyBundle,
  onEquipFromShop,
  onClose,
}: ShopModalProps) {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [bannerFailed, setBannerFailed] = useState(false);

  const isOwned = (item: ShopItem): boolean => {
    if (item.kind === 'weapon') return profile.ownedWeapons.includes(item.refId);
    if (item.kind === 'weaponSkin') return profile.ownedWeaponSkins.includes(item.refId as WeaponSkinId);
    if (item.kind === 'operator') return profile.ownedOperators.includes(item.refId as OperatorId);
    return profile.ownedOperatorSkins.includes(item.refId as OperatorSkinId);
  };

  const bundleOwned =
    profile.ownedWeaponSkins.includes('carbon_gold') &&
    profile.ownedOperatorSkins.includes('obsidian') &&
    profile.ownedWeapons.includes('kestrel_m9');

  const canAfford = (currency: 'credits' | 'gold', price: number) =>
    currency === 'gold' ? profile.gold >= price : profile.credits >= price;

  const filtered = filter === 'all' ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.kind === filter);

  const tabs: { id: FilterKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'weapon', label: 'Weapons' },
    { id: 'weaponSkin', label: 'Weapon Skins' },
    { id: 'operator', label: 'Operators' },
    { id: 'operatorSkin', label: 'Outfits' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4 sm:p-6">
      <div className="w-full max-w-5xl max-h-[88dvh] bg-[#12161b] border border-white/12 rounded-sm flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-baseline gap-4 min-w-0">
            <h2 className="font-display text-3xl font-bold leading-none text-white">Armory Shop</h2>
            <div className="text-sm tabular-nums text-[#a8b2bd] whitespace-nowrap">
              <span>{profile.credits.toLocaleString()} Credits</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="text-[#f0a830] font-semibold">{profile.gold.toLocaleString()} Gold</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vz-scroll p-6 space-y-6">
          {/* Featured hero bundle */}
          <div className="relative overflow-hidden rounded-xs border border-white/12 bg-gradient-to-r from-[#2c251c] via-[#1c2128] to-[#12161b] min-h-[210px] flex items-end">
            {!bannerFailed && (
              <img
                src={FEATURED_BUNDLE.imageUrl}
                alt="Gilded Vanguard tactical rifle and ballistic helmet bundle"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-80"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d1014] via-[#0d1014]/55 to-transparent" />
            <div className="relative z-10 w-full p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#f0a830] mb-1">Featured Bundle · Save 200 Gold</p>
                <h3 className="font-display text-3xl sm:text-4xl font-bold text-white leading-none">
                  {FEATURED_BUNDLE.title}
                </h3>
                <p className="text-sm text-[#cfd6de] mt-2">{FEATURED_BUNDLE.subtitle}</p>
              </div>
              <div className="shrink-0">
                {bundleOwned ? (
                  <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 text-[#dce2e8] text-sm font-semibold rounded-xs">
                    <Check className="w-4 h-4 text-[#f0a830]" />
                    Owned
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford('gold', FEATURED_BUNDLE.priceGold)}
                    onClick={onBuyBundle}
                    className="px-6 py-2.5 bg-[#f0a830] hover:bg-[#f6b84c] disabled:bg-white/15 disabled:text-[#86919e] disabled:cursor-not-allowed text-[#111418] text-sm font-semibold rounded-xs transition-colors whitespace-nowrap"
                  >
                    Buy · {FEATURED_BUNDLE.priceGold} Gold
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Filter controls */}
          <div className="flex items-center gap-1 p-1 bg-[#0d1014] border border-white/10 rounded-xs overflow-x-auto vz-scroll w-fit max-w-full">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xs transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id ? 'bg-white/15 text-white' : 'text-[#9aa4b0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Catalog grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const owned = isOwned(item);
              const affordable = canAfford(item.currency, item.price);
              const weaponDef = item.kind === 'weapon' ? getWeapon(item.refId) : null;
              return (
                <div
                  key={item.id}
                  className="bg-[#171c22] border border-white/10 rounded-xs p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div
                      className="h-24 rounded-xs border border-white/10 mb-3.5 flex items-center justify-center relative overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${item.swatchPrimary} 0%, ${item.swatchSecondary} 70%)`,
                      }}
                    >
                      {weaponDef ? (
                        <WeaponSilhouette
                          category={weaponDef.category}
                          primary="#eef2f6"
                          accent={item.swatchAccent}
                          className="w-36 h-12"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <span
                            className="w-8 h-8 rounded-xs border border-white/25"
                            style={{ backgroundColor: item.swatchPrimary }}
                          />
                          <span
                            className="w-8 h-8 rounded-xs border border-white/25"
                            style={{ backgroundColor: item.swatchSecondary }}
                          />
                          <span
                            className="w-8 h-8 rounded-xs border border-white/25"
                            style={{ backgroundColor: item.swatchAccent }}
                          />
                        </div>
                      )}
                    </div>
                    <h4 className="text-base font-semibold text-white">{item.title}</h4>
                    <p className="text-xs text-[#9aa4b0] mt-0.5">
                      {item.subtitle} · {item.rarity}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/8">
                    <span
                      className={`text-sm font-mono-num font-semibold ${
                        item.currency === 'gold' ? 'text-[#f0a830]' : 'text-[#dce2e8]'
                      }`}
                    >
                      {owned ? 'Owned' : `${item.price.toLocaleString()} ${item.currency === 'gold' ? 'Gold' : 'Cr'}`}
                    </span>
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onEquipFromShop(item)}
                        className="px-4 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/18 text-white rounded-xs transition-colors whitespace-nowrap"
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => onBuyItem(item)}
                        className="px-4 py-1.5 text-xs font-semibold bg-[#f0a830] hover:bg-[#f6b84c] disabled:bg-white/10 disabled:text-[#7c8794] disabled:cursor-not-allowed text-[#111418] rounded-xs transition-colors whitespace-nowrap"
                      >
                        Buy
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
