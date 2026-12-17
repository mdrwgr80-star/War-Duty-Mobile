import { Check, Lock, X } from 'lucide-react';
import { getOperator, OPERATOR_SKINS, OPERATORS } from '../game/catalog';
import type { OperatorId, OperatorSkinId, PlayerProfile } from '../game/types';

interface OperatorsDrawerProps {
  profile: PlayerProfile;
  onEquipOperator: (id: OperatorId) => void;
  onEquipSkin: (id: OperatorSkinId) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export function OperatorsDrawer({
  profile,
  onEquipOperator,
  onEquipSkin,
  onOpenShop,
  onClose,
}: OperatorsDrawerProps) {
  const current = getOperator(profile.equippedOperator);

  return (
    <aside className="fixed z-30 right-0 top-16 bottom-0 w-full sm:w-[390px] bg-[#12161b]/95 border-t sm:border-l border-white/12 flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-2xl font-bold leading-none text-white">Operators</h2>
          <p className="text-xs text-[#9aa4b0] mt-1">
            {current.name} · {current.role}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close operators panel"
          className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto vz-scroll p-5 space-y-6">
        <section>
          <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Roster</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {OPERATORS.map((op) => {
              const owned = profile.ownedOperators.includes(op.id);
              const equipped = profile.equippedOperator === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => (owned ? onEquipOperator(op.id) : onOpenShop())}
                  className={`p-3.5 text-left rounded-xs border transition-colors ${
                    equipped
                      ? 'bg-[#1f262f] border-[#f0a830]'
                      : 'bg-[#171c22] hover:bg-[#1e242c] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="w-5 h-5 rounded-xs border border-white/15"
                      style={{ backgroundColor: op.defaultPalette.accent }}
                    />
                    {equipped ? (
                      <Check className="w-4 h-4 text-[#f0a830]" />
                    ) : !owned ? (
                      <Lock className="w-3.5 h-3.5 text-[#8a95a1]" />
                    ) : null}
                  </div>
                  <div className="text-sm font-semibold text-white">{op.name}</div>
                  <div className="text-xs text-[#9aa4b0] mt-0.5">
                    {op.role}
                    {!owned && op.price
                      ? ` · ${op.price.amount.toLocaleString()} ${op.price.currency === 'gold' ? 'Gold' : 'Cr'}`
                      : ''}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#b0b9c4] leading-relaxed mt-3">{current.bio}</p>
        </section>

        <section className="pt-4 border-t border-white/10">
          <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Outfit Skins</h3>
          <div className="space-y-2">
            {OPERATOR_SKINS.map((skin) => {
              const owned = profile.ownedOperatorSkins.includes(skin.id);
              const equipped = profile.equippedOperatorSkin === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  onClick={() => (owned ? onEquipSkin(skin.id) : onOpenShop())}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xs border transition-colors ${
                    equipped
                      ? 'bg-[#1f262f] border-[#f0a830]'
                      : 'bg-[#171c22] hover:bg-[#1e242c] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex overflow-hidden rounded-xs border border-white/15">
                      <span className="w-4 h-6" style={{ backgroundColor: skin.palette.cloth }} />
                      <span className="w-4 h-6" style={{ backgroundColor: skin.palette.armor }} />
                      <span className="w-2 h-6" style={{ backgroundColor: skin.palette.accent }} />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-semibold text-white">{skin.name}</div>
                      <div className="text-xs text-[#9aa4b0]">{skin.rarity}</div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold whitespace-nowrap">
                    {equipped ? (
                      <span className="text-[#f0a830]">Equipped</span>
                    ) : owned ? (
                      <span className="text-[#c5ced8]">Equip</span>
                    ) : skin.price ? (
                      <span className="text-[#9aa4b0]">
                        {skin.price.amount.toLocaleString()} {skin.price.currency === 'gold' ? 'Gold' : 'Cr'}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="p-4 border-t border-white/10 flex items-center justify-between text-xs text-[#9aa4b0]">
        <span>Drag left viewport to inspect 360°</span>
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
