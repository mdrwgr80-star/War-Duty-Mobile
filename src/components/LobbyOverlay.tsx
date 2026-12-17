import { Eye, EyeOff, Settings, Volume2, VolumeX } from 'lucide-react';
import { getLevelInfo, getMapDef, getModeDef } from '../game/catalog';
import type { LobbyPanel, MatchConfig, PlayerProfile, PlayerSettings, RoomState } from '../game/types';
import { BrandLogo, OperatorAvatar } from './BrandMark';

interface LobbyOverlayProps {
  profile: PlayerProfile;
  settings: PlayerSettings;
  matchConfig: MatchConfig;
  activePanel: LobbyPanel;
  activeRoom: RoomState | null;
  hudHidden: boolean;
  onSelectPanel: (panel: LobbyPanel) => void;
  onToggleHudHidden: () => void;
  onToggleMute: () => void;
  onDeploy: () => void;
}

const NAV_ITEMS: { id: LobbyPanel; label: string }[] = [
  { id: 'operators', label: 'Operators' },
  { id: 'loadout', label: 'Loadout' },
  { id: 'shop', label: 'Shop' },
  { id: 'battlepass', label: 'Battle Pass' },
  { id: 'matchmaking', label: 'Multiplayer' },
];

export function LobbyOverlay({
  profile,
  settings,
  matchConfig,
  activePanel,
  activeRoom,
  hudHidden,
  onSelectPanel,
  onToggleHudHidden,
  onToggleMute,
  onDeploy,
}: LobbyOverlayProps) {
  const levelInfo = getLevelInfo(profile.xp);
  const modeDef = getModeDef(matchConfig.mode);
  const mapDef = getMapDef(matchConfig.mapId);
  const hasModal =
    activePanel === 'shop' ||
    activePanel === 'battlepass' ||
    activePanel === 'profile' ||
    activePanel === 'settings' ||
    activePanel === 'matchmaking';

  if (hasModal) return null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top perimeter bar */}
      <div className="flex items-start justify-between gap-4">
        {!hudHidden ? (
          <div className="pointer-events-auto flex items-center gap-4">
            <div className="hidden sm:block">
              <BrandLogo size="sm" />
            </div>
            <button
              type="button"
              onClick={() => onSelectPanel('profile')}
              className="flex items-center gap-3 px-3 py-1.5 bg-[#12161b]/90 hover:bg-[#1a2027] border border-white/12 rounded-sm transition-colors text-left"
            >
              <OperatorAvatar avatarId={profile.avatarId} size={34} />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f1f4f8] leading-tight truncate max-w-[140px]">
                  {profile.username}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#a3adb8] tabular-nums whitespace-nowrap">
                  <span>Lv. {levelInfo.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.credits.toLocaleString()} Cr</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#f0a830]">{profile.gold.toLocaleString()} Gold</span>
                </div>
              </div>
            </button>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="w-10 h-10 flex items-center justify-center bg-[#12161b]/90 hover:bg-[#1d232b] border border-white/12 rounded-sm text-[#dce2e8] transition-colors"
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => onSelectPanel('settings')}
            aria-label="Open settings"
            className="w-10 h-10 flex items-center justify-center bg-[#12161b]/90 hover:bg-[#1d232b] border border-white/12 rounded-sm text-[#dce2e8] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleHudHidden}
            aria-label={hudHidden ? 'Show lobby controls' : 'Hide lobby controls'}
            className="h-10 px-3 flex items-center gap-2 bg-[#12161b]/90 hover:bg-[#1d232b] border border-white/12 rounded-sm text-xs font-semibold text-[#dce2e8] transition-colors whitespace-nowrap shrink-0"
          >
            {hudHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden sm:inline">{hudHidden ? 'Show HUD' : 'Hide HUD'}</span>
          </button>
        </div>
      </div>

      {/* Center remains completely unobstructed for the live animated 3D operator */}

      {/* Unified collapsible bottom dock */}
      <div
        aria-hidden={hudHidden || activePanel !== 'none'}
        className={`flex flex-col items-center gap-2 transition-all duration-200 ${
          hudHidden || activePanel !== 'none' ? 'translate-y-24 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
        }`}
      >
        <div
          className={`${
            hudHidden || activePanel !== 'none' ? 'pointer-events-none' : 'pointer-events-auto'
          } w-full max-w-[1160px] flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 px-3 py-2.5 bg-[#12161b]/92 border border-white/12 rounded-sm`}
        >
          {/* Primary lobby navigation links */}
          <nav className="flex items-center gap-1 overflow-x-auto vz-scroll min-w-0">
            {NAV_ITEMS.map((item) => {
              const active = activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPanel(item.id)}
                  className={`h-10 px-3.5 text-sm font-semibold rounded-xs transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white/14 text-white'
                      : 'text-[#c2cbd4] hover:text-white hover:bg-white/8'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right cluster: Mode/Map trigger + Primary Deploy CTA */}
          <div className="flex items-center gap-2.5 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => onSelectPanel('matchmaking')}
              className="h-11 px-4 flex flex-col justify-center items-end bg-[#1a2027] hover:bg-[#232b34] border border-white/12 rounded-xs transition-colors text-right shrink-0"
            >
              <span className="text-xs font-semibold text-[#f1f4f8] leading-tight whitespace-nowrap">
                {activeRoom ? `Room ${activeRoom.code}` : modeDef.shortName}
              </span>
              <span className="text-[11px] text-[#9ea8b3] leading-tight whitespace-nowrap">
                {mapDef.name} · {matchConfig.weather.charAt(0).toUpperCase() + matchConfig.weather.slice(1)}
              </span>
            </button>

            <button
              type="button"
              onClick={onDeploy}
              className="h-11 px-8 bg-[#f0a830] hover:bg-[#f6b84c] active:bg-[#dc9622] text-[#111418] font-display font-bold text-xl tracking-[0.06em] rounded-xs transition-colors whitespace-nowrap shrink-0"
            >
              Deploy
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#c7cfd8] tracking-wide text-center px-3 py-1 bg-[#0e1216]/75 rounded-xs">
          Drag to rotate · Enter Deploy · WASD Move · Mouse Aim · Click Fire · C Slide · R Reload · H Hide HUD
        </p>
      </div>
    </div>
  );
}
