import { X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../game/catalog';
import type { AdsMode, GraphicsQuality, PlayerSettings, TouchControlsMode } from '../game/types';

interface SettingsModalProps {
  settings: PlayerSettings;
  onChange: (next: PlayerSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const patch = <K extends keyof PlayerSettings>(key: K, value: PlayerSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 sm:p-6">
      <div className="w-full max-w-xl max-h-[86dvh] bg-[#12161b] border border-white/12 rounded-sm flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-3xl font-bold leading-none text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 flex items-center justify-center bg-white/8 hover:bg-white/15 rounded-xs text-[#dce2e8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vz-scroll p-6 space-y-6 text-sm">
          {/* Controls */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold text-[#9aa4b0]">Controls & Camera</h3>

            <SliderRow
              label="Look Sensitivity"
              valueText={`${settings.sensitivity.toFixed(2)}×`}
              min={0.25}
              max={3.0}
              step={0.05}
              value={settings.sensitivity}
              onChange={(v) => patch('sensitivity', v)}
            />
            <SliderRow
              label="ADS Sensitivity"
              valueText={`${settings.adsSensitivity.toFixed(2)}×`}
              min={0.2}
              max={1.5}
              step={0.05}
              value={settings.adsSensitivity}
              onChange={(v) => patch('adsSensitivity', v)}
            />
            <SliderRow
              label="Field of View"
              valueText={`${Math.round(settings.fov)}°`}
              min={65}
              max={95}
              step={1}
              value={settings.fov}
              onChange={(v) => patch('fov', v)}
            />

            <div className="flex items-center justify-between gap-4">
              <span className="text-[#dce2e8]">Aim Down Sights</span>
              <Segmented<AdsMode>
                value={settings.adsMode}
                options={[
                  { value: 'hold', label: 'Hold' },
                  { value: 'toggle', label: 'Toggle' },
                ]}
                onChange={(v) => patch('adsMode', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-[#dce2e8]">Touch Controls</span>
              <Segmented<TouchControlsMode>
                value={settings.touchControls}
                options={[
                  { value: 'auto', label: 'Auto' },
                  { value: 'on', label: 'On' },
                  { value: 'off', label: 'Off' },
                ]}
                onChange={(v) => patch('touchControls', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-[#dce2e8]">Invert Vertical Look</span>
              <button
                type="button"
                onClick={() => patch('invertY', !settings.invertY)}
                className={`px-4 py-1.5 text-xs font-semibold rounded-xs border transition-colors ${
                  settings.invertY
                    ? 'bg-[#f0a830] border-[#f0a830] text-[#111418]'
                    : 'bg-[#171c22] border-white/14 text-[#c5ced8]'
                }`}
              >
                {settings.invertY ? 'On' : 'Off'}
              </button>
            </div>
          </section>

          {/* Graphics */}
          <section className="space-y-4 pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-[#9aa4b0]">Graphics</h3>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[#dce2e8]">Quality Preset</div>
                <div className="text-xs text-[#8a95a1]">Adjusts render resolution and dynamic shadows</div>
              </div>
              <Segmented<GraphicsQuality>
                value={settings.graphics}
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                ]}
                onChange={(v) => patch('graphics', v)}
              />
            </div>
          </section>

          {/* Audio */}
          <section className="space-y-4 pt-4 border-t border-white/10">
            <h3 className="text-xs font-semibold text-[#9aa4b0]">Audio</h3>
            <SliderRow
              label="Master Volume"
              valueText={`${Math.round(settings.masterVolume * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(v) => patch('masterVolume', v)}
            />
            <SliderRow
              label="Effects Volume"
              valueText={`${Math.round(settings.sfxVolume * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(v) => patch('sfxVolume', v)}
            />
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#dce2e8]">Mute All Audio</span>
              <button
                type="button"
                onClick={() => patch('muted', !settings.muted)}
                className={`px-4 py-1.5 text-xs font-semibold rounded-xs border transition-colors ${
                  settings.muted
                    ? 'bg-[#e04f47] border-[#e04f47] text-white'
                    : 'bg-[#171c22] border-white/14 text-[#c5ced8]'
                }`}
              >
                {settings.muted ? 'Muted' : 'Active'}
              </button>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="px-4 py-2 text-xs font-semibold text-[#b0b9c4] hover:text-white bg-white/8 hover:bg-white/14 rounded-xs transition-colors"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 text-xs font-semibold bg-[#f0a830] hover:bg-[#f6b84c] text-[#111418] rounded-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-[#dce2e8] text-sm">{label}</span>
        <span className="font-mono-num text-[#f0a830]">{valueText}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#f0a830] h-1.5 bg-white/15 rounded-xs cursor-pointer"
      />
    </label>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex p-0.5 bg-[#0d1014] border border-white/12 rounded-xs">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1 text-xs font-semibold rounded-xs transition-colors whitespace-nowrap ${
            value === opt.value ? 'bg-white/18 text-white' : 'text-[#9aa4b0] hover:text-white'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
