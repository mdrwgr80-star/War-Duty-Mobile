import { useState } from 'react';
import { ASSET_URLS } from '../game/catalog';
import { BrandLogo } from './BrandMark';

interface LoadingScreenProps {
  progress: number;
  statusLabel: string;
}

export function LoadingScreen({ progress, statusLabel }: LoadingScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0e1216] overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#3b2c1d] via-[#1c222a] to-[#0e1216]">
        {!imgFailed && (
          <img
            src={ASSET_URLS.loadingKeyArt}
            alt="Vanguard Zero tactical hangar overlooking mountain ridges at golden hour"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0e12] via-[#0b0e12]/35 to-[#0b0e12]/60" />
      </div>

      <div className="relative z-10 p-6 sm:p-10">
        <BrandLogo size="lg" />
      </div>

      <div className="relative z-10 w-full max-w-xl px-6 sm:px-10 pb-10 sm:pb-12">
        <div className="flex items-center justify-between text-xs text-[#d0d7de] mb-2.5">
          <span>{statusLabel}</span>
          <span className="font-mono-num text-[#f0a830]">{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-1.5 bg-white/15 overflow-hidden rounded-xs">
          <div
            className="h-full bg-[#f0a830] transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, progress / 100))})` }}
          />
        </div>
      </div>
    </div>
  );
}
