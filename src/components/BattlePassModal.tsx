import { Check, Lock, X } from 'lucide-react';
import {
  BATTLE_PASS_PREMIUM_COST,
  BATTLE_PASS_TIERS,
  getBattlePassTier,
} from '../game/catalog';
import type { PlayerProfile } from '../game/types';

interface BattlePassModalProps {
  profile: PlayerProfile;
  onUnlockPremium: () => void;
  onClaimReward: (tier: number, track: 'free' | 'premium') => void;
  onClose: () => void;
}

export function BattlePassModal({
  profile,
  onUnlockPremium,
  onClaimReward,
  onClose,
}: BattlePassModalProps) {
  const bp = getBattlePassTier(profile.battlePassXp);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4 sm:p-6">
      <div className="w-full max-w-5xl max-h-[86dvh] bg-[#12161b] border border-white/12 rounded-sm flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-3xl font-bold leading-none text-white">
              Season 1 Battle Pass
            </h2>
            <p className="text-xs text-[#9aa4b0] mt-1 tabular-nums">
              Tier {bp.tier} of {BATTLE_PASS_TIERS.length} · {bp.currentXp} / {bp.neededXp} XP to next tier
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!profile.battlePassPremium ? (
              <button
                type="button"
                disabled={profile.gold < BATTLE_PASS_PREMIUM_COST}
                onClick={onUnlockPremium}
                className="px-4 py-2 bg-[#f0a830] hover:bg-[#f6b84c] disabled:bg-white/12 disabled:text-[#7e8996] disabled:cursor-not-allowed text-[#111418] text-xs font-semibold rounded-xs transition-colors whitespace-nowrap"
              >
                Unlock Premium · {BATTLE_PASS_PREMIUM_COST} Gold
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#f0a830] whitespace-nowrap">
                Premium Active
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close battle pass"
              className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tier XP bar */}
        <div className="px-6 py-3 bg-[#0e1216] border-b border-white/10 flex items-center gap-4">
          <div className="flex-1 h-2 bg-white/10 rounded-xs overflow-hidden">
            <div
              className="h-full bg-[#f0a830] origin-left transition-transform duration-200"
              style={{ transform: `scaleX(${Math.max(0.02, bp.progress)})` }}
            />
          </div>
          <span className="text-xs text-[#9aa4b0] whitespace-nowrap">
            Earn Battle Pass XP in any match or Practice Range
          </span>
        </div>

        {/* Reward track */}
        <div className="flex-1 overflow-auto vz-scroll p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BATTLE_PASS_TIERS.map((entry) => {
              const unlocked = bp.tier >= entry.tier;
              const freeClaimed = profile.claimedFreeTiers.includes(entry.tier);
              const premClaimed = profile.claimedPremiumTiers.includes(entry.tier);
              const canClaimFree = unlocked && !freeClaimed;
              const canClaimPrem = unlocked && profile.battlePassPremium && !premClaimed;

              return (
                <div
                  key={entry.tier}
                  className={`p-4 rounded-xs border space-y-3 ${
                    unlocked ? 'bg-[#171c22] border-white/14' : 'bg-[#13171c] border-white/8 opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display text-lg font-bold text-white leading-none tabular-nums">
                      Tier {entry.tier}
                    </span>
                    <span className={unlocked ? 'text-[#f0a830] font-semibold' : 'text-[#86919e]'}>
                      {unlocked ? 'Unlocked' : `${entry.xpRequired.toLocaleString()} XP`}
                    </span>
                  </div>

                  {/* Free track row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-xs border border-white/15 shrink-0"
                        style={{ backgroundColor: entry.free.swatch }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{entry.free.label}</div>
                        <div className="text-[11px] text-[#8d98a5]">Free track</div>
                      </div>
                    </div>
                    {freeClaimed ? (
                      <Check className="w-4 h-4 text-[#22c55e] shrink-0" />
                    ) : canClaimFree ? (
                      <button
                        type="button"
                        onClick={() => onClaimReward(entry.tier, 'free')}
                        className="px-3 py-1 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold rounded-xs whitespace-nowrap"
                      >
                        Claim
                      </button>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#707b88] shrink-0" />
                    )}
                  </div>

                  {/* Premium track row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-xs border border-[#f0a830]/40 shrink-0"
                        style={{ backgroundColor: entry.premium.swatch }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f8deb0] truncate">{entry.premium.label}</div>
                        <div className="text-[11px] text-[#c79a4c]">Premium track</div>
                      </div>
                    </div>
                    {premClaimed ? (
                      <Check className="w-4 h-4 text-[#f0a830] shrink-0" />
                    ) : canClaimPrem ? (
                      <button
                        type="button"
                        onClick={() => onClaimReward(entry.tier, 'premium')}
                        className="px-3 py-1 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] text-xs font-semibold rounded-xs whitespace-nowrap"
                      >
                        Claim
                      </button>
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#707b88] shrink-0" />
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
