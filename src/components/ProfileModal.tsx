import { useState } from 'react';
import { X } from 'lucide-react';
import { getLevelInfo, getMapDef, getModeDef } from '../game/catalog';
import { sanitizeUsername } from '../game/storage';
import type { PlayerProfile } from '../game/types';
import { OperatorAvatar } from './BrandMark';

interface ProfileModalProps {
  profile: PlayerProfile;
  onUpdateIdentity: (username: string, avatarId: number) => void;
  onClose: () => void;
}

export function ProfileModal({ profile, onUpdateIdentity, onClose }: ProfileModalProps) {
  const [nameDraft, setNameDraft] = useState(profile.username);
  const [avatarDraft, setAvatarDraft] = useState(profile.avatarId);
  const [savedNotice, setSavedNotice] = useState(false);

  const level = getLevelInfo(profile.xp);
  const kd =
    profile.stats.deaths > 0
      ? (profile.stats.kills / profile.stats.deaths).toFixed(2)
      : profile.stats.kills.toFixed(2);
  const accuracy =
    profile.stats.shotsFired > 0
      ? `${Math.round((profile.stats.shotsHit / profile.stats.shotsFired) * 100)}%`
      : '0%';

  const handleSave = () => {
    const clean = sanitizeUsername(nameDraft);
    setNameDraft(clean);
    onUpdateIdentity(clean, avatarDraft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const statItems = [
    { label: 'Matches', value: profile.stats.matches.toString() },
    { label: 'Victories', value: profile.stats.wins.toString() },
    { label: 'Eliminations', value: profile.stats.kills.toString() },
    { label: 'K/D Ratio', value: kd },
    { label: 'Headshots', value: profile.stats.headshots.toString() },
    { label: 'Accuracy', value: accuracy },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4 sm:p-6">
      <div className="w-full max-w-2xl max-h-[86dvh] bg-[#12161b] border border-white/12 rounded-sm flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-3xl font-bold leading-none text-white">Player Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vz-scroll p-6 space-y-6">
          {/* Identity & avatar editor */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <OperatorAvatar avatarId={avatarDraft} size={72} />
            <div className="flex-1 space-y-3">
              <div>
                <label htmlFor="vz-callsign" className="block text-xs text-[#9aa4b0] mb-1">
                  Callsign (2–16 characters)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="vz-callsign"
                    type="text"
                    maxLength={16}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 h-10 px-3 bg-[#0d1014] border border-white/14 rounded-xs text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSave}
                    className="h-10 px-5 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] text-xs font-semibold rounded-xs transition-colors whitespace-nowrap"
                  >
                    Save
                  </button>
                </div>
                {savedNotice && <p className="text-xs text-[#22c55e] mt-1">Profile updated.</p>}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-[#9aa4b0] mb-1 tabular-nums">
                  <span>Level {level.level}</span>
                  <span>
                    {level.currentXp} / {level.neededXp} XP
                  </span>
                </div>
                <div className="h-1.5 bg-white/10 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#f0a830] origin-left"
                    style={{ transform: `scaleX(${Math.max(0.02, level.progress)})` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Avatar picker */}
          <div>
            <h3 className="text-xs font-semibold text-[#9aa4b0] mb-2.5">Profile Emblem</h3>
            <div className="flex items-center gap-2.5 flex-wrap">
              {[0, 1, 2, 3, 4, 5].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAvatarDraft(id)}
                  className={`p-1 rounded-xs border transition-colors ${
                    avatarDraft === id ? 'border-[#f0a830] bg-white/10' : 'border-transparent hover:border-white/25'
                  }`}
                >
                  <OperatorAvatar avatarId={id} size={44} />
                </button>
              ))}
            </div>
          </div>

          {/* Career stats */}
          <div className="pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Combat Record</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {statItems.map((st) => (
                <div key={st.label} className="p-3.5 bg-[#171c22] border border-white/10 rounded-xs">
                  <div className="text-xs text-[#9aa4b0]">{st.label}</div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">{st.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent match history */}
          <div className="pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Recent Matches</h3>
            {profile.history.length === 0 ? (
              <p className="text-xs text-[#8a95a1]">No completed matches yet. Deploy into a match to record your stats.</p>
            ) : (
              <div className="divide-y divide-white/8 border-t border-b border-white/8">
                {profile.history.slice(0, 6).map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <span
                        className={`font-semibold mr-2 ${
                          h.outcome === 'Victory'
                            ? 'text-[#22c55e]'
                            : h.outcome === 'Defeat'
                              ? 'text-[#e04f47]'
                              : 'text-[#f0a830]'
                        }`}
                      >
                        {h.outcome}
                      </span>
                      <span className="text-[#dce2e8]">{getModeDef(h.mode).shortName}</span>
                      <span className="text-[#8a95a1] mx-1.5" aria-hidden="true">·</span>
                      <span className="text-[#9aa4b0]">{getMapDef(h.mapId).name}</span>
                    </div>
                    <div className="font-mono-num text-[#c5ced8] whitespace-nowrap">
                      {h.kills}K / {h.deaths}D · {h.score} pts
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
