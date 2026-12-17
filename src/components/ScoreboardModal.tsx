import { getMapDef, getModeDef } from '../game/catalog';
import type { GameMode, MapId, MatchResult, ScoreboardRow } from '../game/types';
import { OperatorAvatar } from './BrandMark';

interface ScoreboardModalProps {
  mode: GameMode;
  mapId: MapId;
  rows: ScoreboardRow[];
  alphaScore: number;
  bravoScore: number;
  result?: MatchResult | null;
  onPlayAgain?: () => void;
  onReturnLobby?: () => void;
}

export function ScoreboardModal({
  mode,
  mapId,
  rows,
  alphaScore,
  bravoScore,
  result,
  onPlayAgain,
  onReturnLobby,
}: ScoreboardModalProps) {
  const modeDef = getModeDef(mode);
  const mapDef = getMapDef(mapId);

  const outcomeColor =
    result?.outcome === 'Victory'
      ? 'text-[#22c55e]'
      : result?.outcome === 'Defeat'
        ? 'text-[#f87171]'
        : 'text-[#f0a830]';

  const accuracy =
    result && result.shotsFired > 0 ? `${Math.round((result.shotsHit / result.shotsFired) * 100)}%` : '0%';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/74 p-4 sm:p-6">
      <div className="w-full max-w-3xl max-h-[86dvh] bg-[#12161b] border border-white/14 rounded-sm flex flex-col overflow-hidden">
        <div className="px-6 py-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            {result ? (
              <h2 className={`font-display text-4xl font-bold leading-none ${outcomeColor}`}>
                {result.outcome}
                {result.placement ? ` · #${result.placement}/${result.totalPlayers}` : ''}
              </h2>
            ) : (
              <h2 className="font-display text-3xl font-bold leading-none text-white">Scoreboard</h2>
            )}
            <p className="text-xs text-[#9aa4b0] mt-1">
              {modeDef.name} · {mapDef.name}
            </p>
          </div>

          {(mode === 'tdm' || mode === 'multiplayer') && (
            <div className="flex items-center gap-4 text-center">
              <div>
                <div className="text-[11px] font-semibold text-[#60a5fa]">Alpha</div>
                <div className="font-display text-3xl font-bold text-white leading-none tabular-nums">
                  {alphaScore}
                </div>
              </div>
              <span className="text-white/25 font-display text-2xl">–</span>
              <div>
                <div className="text-[11px] font-semibold text-[#f87171]">Bravo</div>
                <div className="font-display text-3xl font-bold text-white leading-none tabular-nums">
                  {bravoScore}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Post-match rewards & summary */}
        {result && (
          <div className="px-6 py-3.5 bg-[#0e1216] border-b border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-5 tabular-nums text-[#dce2e8]">
              <span>
                <strong className="text-white">{result.kills}</strong> Eliminations
              </span>
              <span>
                <strong className="text-white">{result.deaths}</strong> Deaths
              </span>
              <span>
                <strong className="text-white">{result.headshots}</strong> Headshots
              </span>
              <span>
                <strong className="text-white">{accuracy}</strong> Accuracy
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono-num font-semibold">
              <span className="text-[#dce2e8]">+{result.xpEarned} XP</span>
              <span className="text-[#93c5fd]">+{result.creditsEarned} Cr</span>
              {result.goldEarned > 0 && <span className="text-[#f0a830]">+{result.goldEarned} Gold</span>}
            </div>
          </div>
        )}

        {/* Roster table */}
        <div className="flex-1 overflow-y-auto vz-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#161b21] text-[#9aa4b0] border-b border-white/10">
                <th className="py-2.5 px-5 font-semibold">Player</th>
                <th className="py-2.5 px-3 font-semibold">Squad</th>
                <th className="py-2.5 px-3 font-semibold text-right">K</th>
                <th className="py-2.5 px-3 font-semibold text-right">D</th>
                <th className="py-2.5 px-5 font-semibold text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className={row.isLocal ? 'bg-white/10 text-white' : 'text-[#d0d7de]'}
                >
                  <td className="py-2.5 px-5">
                    <div className="flex items-center gap-2.5">
                      <OperatorAvatar avatarId={row.avatarId} size={24} />
                      <span className="font-semibold">
                        {row.name}
                        {row.isLocal ? ' (You)' : ''}
                      </span>
                      {row.isBot && <span className="text-[11px] text-[#838e9b]">Bot</span>}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={row.team === 'alpha' ? 'text-[#60a5fa]' : 'text-[#f87171]'}>
                      {mode === 'br' ? (row.alive ? 'Alive' : 'Out') : row.team === 'alpha' ? 'Alpha' : 'Bravo'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{row.kills}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{row.deaths}</td>
                  <td className="py-2.5 px-5 text-right font-mono-num font-semibold text-white">{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {result && (
          <div className="px-6 py-4 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onReturnLobby}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/18 text-white text-xs font-semibold rounded-xs transition-colors"
            >
              Return to Lobby
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-6 py-2.5 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] text-xs font-semibold rounded-xs transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
