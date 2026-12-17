import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { GAME_MODES, getMapDef, MAPS } from '../game/catalog';
import type {
  GameMode,
  MapId,
  MatchConfig,
  NetStatus,
  RoomState,
  RoomSummary,
  TeamId,
  WeatherType,
} from '../game/types';
import { OperatorAvatar } from './BrandMark';

interface MatchmakingModalProps {
  config: MatchConfig;
  netStatus: NetStatus;
  localNetId: string | null;
  rooms: RoomSummary[];
  activeRoom: RoomState | null;
  netError: string | null;
  onChangeConfig: (next: MatchConfig) => void;
  onRefreshRooms: () => void;
  onQuickMatch: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSelectRoomTeam: (team: TeamId) => void;
  onStartRoom: () => void;
  onDeploy: () => void;
  onClose: () => void;
}

export function MatchmakingModal({
  config,
  netStatus,
  localNetId,
  rooms,
  activeRoom,
  netError,
  onChangeConfig,
  onRefreshRooms,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSelectRoomTeam,
  onStartRoom,
  onDeploy,
  onClose,
}: MatchmakingModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [failedMaps, setFailedMaps] = useState<Record<string, boolean>>({});

  const isHost = activeRoom ? activeRoom.hostId === localNetId : false;

  const setMode = (mode: GameMode) => {
    const nextMap: MapId = mode === 'br' ? 'quarry' : config.mapId;
    onChangeConfig({ ...config, mode, mapId: nextMap });
  };

  const setMap = (mapId: MapId) => {
    const def = getMapDef(mapId);
    onChangeConfig({ ...config, mapId, weather: def.defaultWeather });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4 sm:p-6">
      <div className="w-full max-w-5xl max-h-[88dvh] bg-[#12161b] border border-white/12 rounded-sm flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-3xl font-bold leading-none text-white">
              Match Setup & Multiplayer
            </h2>
            <p className="text-xs text-[#9aa4b0] mt-1">
              Select mode, map, weather, or join a live server room
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match setup"
            className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vz-scroll p-6 space-y-6">
          {/* Game Modes */}
          <section>
            <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Game Mode</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {GAME_MODES.map((m) => {
                const active = config.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`p-4 text-left rounded-xs border transition-colors ${
                      active
                        ? 'bg-[#1f262f] border-[#f0a830]'
                        : 'bg-[#171c22] hover:bg-[#1e242c] border-white/10'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">{m.name}</div>
                    <div className="text-xs text-[#f0a830] mt-0.5">{m.playersLabel}</div>
                    <p className="text-xs text-[#9aa4b0] mt-2 leading-relaxed">{m.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Maps */}
          <section className="pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-[#9aa4b0] mb-3">Arena Map</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {MAPS.map((map) => {
                const active = (activeRoom ? activeRoom.mapId : config.mapId) === map.id;
                return (
                  <button
                    key={map.id}
                    type="button"
                    disabled={Boolean(activeRoom && !isHost)}
                    onClick={() => setMap(map.id)}
                    className={`group text-left rounded-xs border overflow-hidden transition-colors disabled:opacity-70 ${
                      active ? 'border-[#f0a830] bg-[#1f262f]' : 'border-white/10 bg-[#171c22] hover:border-white/25'
                    }`}
                  >
                    <div className={`h-28 relative bg-gradient-to-br ${map.accentGradient} overflow-hidden`}>
                      {!failedMaps[map.id] && (
                        <img
                          src={map.imageUrl}
                          alt={`${map.name} tactical 3D map preview`}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedMaps((prev) => ({ ...prev, [map.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#12161b]/85 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-3 right-3 text-xs text-[#d6dce2]">
                        {map.environment} · {map.sizeLabel}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-sm font-semibold text-white">{map.name}</div>
                      <p className="text-xs text-[#9aa4b0] mt-1 line-clamp-2">{map.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Weather & Team options */}
          <section className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-6">
            <div>
              <h3 className="text-xs font-semibold text-[#9aa4b0] mb-2">Weather</h3>
              <div className="inline-flex p-0.5 bg-[#0d1014] border border-white/12 rounded-xs">
                {(['clear', 'overcast', 'storm'] as WeatherType[]).map((w) => {
                  const active = (activeRoom ? activeRoom.weather : config.weather) === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      disabled={Boolean(activeRoom && !isHost)}
                      onClick={() => onChangeConfig({ ...config, weather: w })}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-xs transition-colors whitespace-nowrap ${
                        active ? 'bg-white/18 text-white' : 'text-[#9aa4b0] hover:text-white'
                      }`}
                    >
                      {w === 'clear' ? 'Clear' : w === 'overcast' ? 'Overcast' : 'Storm'}
                    </button>
                  );
                })}
              </div>
            </div>

            {config.mode !== 'br' && (
              <div>
                <h3 className="text-xs font-semibold text-[#9aa4b0] mb-2">Team</h3>
                <div className="inline-flex p-0.5 bg-[#0d1014] border border-white/12 rounded-xs">
                  {(['alpha', 'bravo'] as TeamId[]).map((tm) => {
                    const currentTeam = activeRoom
                      ? activeRoom.players.find((p) => p.id === localNetId)?.team ?? config.team
                      : config.team;
                    const active = currentTeam === tm;
                    return (
                      <button
                        key={tm}
                        type="button"
                        onClick={() => {
                          onChangeConfig({ ...config, team: tm });
                          if (activeRoom) onSelectRoomTeam(tm);
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold rounded-xs transition-colors whitespace-nowrap ${
                          active
                            ? tm === 'alpha'
                              ? 'bg-[#3b82f6] text-white'
                              : 'bg-[#dc3545] text-white'
                            : 'text-[#9aa4b0] hover:text-white'
                        }`}
                      >
                        {tm === 'alpha' ? 'Alpha (Blue)' : 'Bravo (Red)'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {config.mode === 'multiplayer' && (
              <div>
                <h3 className="text-xs font-semibold text-[#9aa4b0] mb-2">AI Bot Backfill</h3>
                <button
                  type="button"
                  disabled={Boolean(activeRoom && !isHost)}
                  onClick={() => onChangeConfig({ ...config, fillBots: !config.fillBots })}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-xs border transition-colors ${
                    (activeRoom ? activeRoom.fillBots : config.fillBots)
                      ? 'bg-[#f0a830] border-[#f0a830] text-[#111418]'
                      : 'bg-[#171c22] border-white/14 text-[#c5ced8]'
                  }`}
                >
                  {(activeRoom ? activeRoom.fillBots : config.fillBots) ? 'Fill Empty Slots' : 'Players Only'}
                </button>
              </div>
            )}
          </section>

          {/* Live Online Multiplayer Rooms */}
          {config.mode === 'multiplayer' && (
            <section className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#9aa4b0]">
                    Live Server Rooms ·{' '}
                    <span className={netStatus === 'connected' ? 'text-[#22c55e]' : 'text-[#f0a830]'}>
                      {netStatus === 'connected'
                        ? 'Connected'
                        : netStatus === 'connecting'
                          ? 'Connecting'
                          : 'Reconnecting'}
                    </span>
                  </h3>
                </div>
                {!activeRoom && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="h-9 px-3 inline-flex items-center gap-1.5 bg-white/8 hover:bg-white/14 text-xs text-white rounded-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={onQuickMatch}
                      disabled={netStatus !== 'connected'}
                      className="h-9 px-4 bg-white/14 hover:bg-white/22 disabled:opacity-50 text-xs font-semibold text-white rounded-xs"
                    >
                      Quick Match
                    </button>
                    <button
                      type="button"
                      onClick={onCreateRoom}
                      disabled={netStatus !== 'connected'}
                      className="h-9 px-4 bg-[#f0a830] hover:bg-[#f6b84c] disabled:opacity-50 text-xs font-semibold text-[#111418] rounded-xs"
                    >
                      Create Room
                    </button>
                  </div>
                )}
              </div>

              {netError && <p className="text-xs text-[#ff7b72]">{netError}</p>}

              {activeRoom ? (
                <div className="p-4 bg-[#171c22] border border-white/12 rounded-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-2xl font-bold text-white leading-none">
                        Room {activeRoom.code}
                      </div>
                      <div className="text-xs text-[#9aa4b0] mt-1">
                        Share this code with friends to join · {activeRoom.players.length} / 10 connected ·{' '}
                        {activeRoom.fillBots ? 'AI bots fill remaining slots' : 'Players only'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/18 text-white rounded-xs"
                    >
                      Leave Room
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(['alpha', 'bravo'] as TeamId[]).map((tm) => {
                      const squad = activeRoom.players.filter((p) => p.team === tm);
                      return (
                        <div key={tm} className="p-3 bg-[#11151a] border border-white/10 rounded-xs space-y-2">
                          <div
                            className={`text-xs font-semibold ${
                              tm === 'alpha' ? 'text-[#60a5fa]' : 'text-[#f87171]'
                            }`}
                          >
                            {tm === 'alpha' ? 'Alpha Squad' : 'Bravo Squad'} ({squad.length})
                          </div>
                          {squad.length === 0 ? (
                            <p className="text-xs text-[#7c8794]">
                              {activeRoom.fillBots ? 'Open slots filled by AI bots' : 'No players assigned'}
                            </p>
                          ) : (
                            squad.map((p) => (
                              <div key={p.id} className="flex items-center justify-between text-xs py-1">
                                <div className="flex items-center gap-2">
                                  <OperatorAvatar avatarId={p.avatarId} size={24} />
                                  <span className="text-white font-semibold">
                                    {p.name}
                                    {p.id === localNetId ? ' (You)' : ''}
                                  </span>
                                </div>
                                <span className="text-[#9aa4b0]">
                                  {p.id === activeRoom.hostId ? 'Host' : 'Ready'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 max-w-xs">
                    <input
                      type="text"
                      value={joinCode}
                      maxLength={6}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Enter room code"
                      className="flex-1 h-9 px-3 bg-[#0d1014] border border-white/14 rounded-xs text-xs text-white font-mono-num tracking-wider"
                    />
                    <button
                      type="button"
                      disabled={netStatus !== 'connected' || joinCode.trim().length < 3}
                      onClick={() => onJoinRoom(joinCode.trim())}
                      className="h-9 px-4 bg-white/14 hover:bg-white/22 disabled:opacity-45 text-xs font-semibold text-white rounded-xs"
                    >
                      Join
                    </button>
                  </div>

                  {rooms.length === 0 ? (
                    <p className="text-xs text-[#8a95a1]">
                      No open rooms right now. Create a room or click Quick Match to start one immediately.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/8 border border-white/10 rounded-xs bg-[#171c22]">
                      {rooms.map((rm) => (
                        <div key={rm.code} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="font-mono-num font-semibold text-white mr-2">{rm.code}</span>
                            <span className="text-[#c5ced8]">Host: {rm.hostName}</span>
                            <span className="text-[#8a95a1] mx-1.5" aria-hidden="true">·</span>
                            <span className="text-[#9aa4b0]">{getMapDef(rm.mapId).name}</span>
                            <span className="text-[#8a95a1] mx-1.5" aria-hidden="true">·</span>
                            <span className="text-[#9aa4b0] tabular-nums">
                              {rm.playerCount}/{rm.maxPlayers} players
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onJoinRoom(rm.code)}
                            className="px-3.5 py-1.5 bg-white/14 hover:bg-white/22 text-white font-semibold rounded-xs"
                          >
                            Join
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#c5ced8] hover:text-white bg-white/8 hover:bg-white/14 rounded-xs"
          >
            Back
          </button>

          {config.mode === 'multiplayer' && activeRoom ? (
            isHost ? (
              <button
                type="button"
                onClick={onStartRoom}
                className="px-7 py-2.5 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] font-display font-bold text-xl tracking-[0.05em] rounded-xs"
              >
                Start Room Match
              </button>
            ) : (
              <span className="text-xs text-[#9aa4b0]">Waiting for host to start the match…</span>
            )
          ) : (
            <button
              type="button"
              onClick={onDeploy}
              className="px-7 py-2.5 bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] font-display font-bold text-xl tracking-[0.05em] rounded-xs"
            >
              Deploy
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
