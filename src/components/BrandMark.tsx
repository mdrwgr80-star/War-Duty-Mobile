import type { WeaponCategory } from '../game/types';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconCls = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const textCls =
    size === 'lg'
      ? 'text-5xl sm:text-6xl tracking-[0.06em]'
      : size === 'sm'
        ? 'text-xl tracking-[0.05em]'
        : 'text-2xl tracking-[0.05em]';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className={`${iconCls} shrink-0`}
        aria-hidden="true"
      >
        <polygon
          points="24,3 43,12 39,34 24,45 9,34 5,12"
          fill="#171c22"
          stroke="#f0a830"
          strokeWidth="2.5"
        />
        <polygon points="14,15 24,34 34,15 29,15 24,25 19,15" fill="#f1f4f8" />
        <polygon points="21,11 27,11 24,17" fill="#f0a830" />
      </svg>
      <span className={`font-display font-bold leading-none text-[#f4f6f8] whitespace-nowrap ${textCls}`}>
        Vanguard <span className="text-[#f0a830]">Zero</span>
      </span>
    </div>
  );
}

const AVATAR_SPECS = [
  { bg: '#222b36', accent: '#f0a830', visor: '#f5b84c', label: 'Recon' },
  { bg: '#2d332a', accent: '#58a6ff', visor: '#79b8ff', label: 'Assault' },
  { bg: '#322628', accent: '#e04f47', visor: '#ff6b63', label: 'Breacher' },
  { bg: '#23332d', accent: '#4fb886', visor: '#66d19e', label: 'Scout' },
  { bg: '#2f2b22', accent: '#d4a359', visor: '#e8bd7a', label: 'Nomad' },
  { bg: '#252a38', accent: '#8ca8d9', visor: '#adc5ed', label: 'Vanguard' },
];

export function OperatorAvatar({ avatarId, size = 36 }: { avatarId: number; size?: number }) {
  const spec = AVATAR_SPECS[((avatarId % AVATAR_SPECS.length) + AVATAR_SPECS.length) % AVATAR_SPECS.length];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className="shrink-0 rounded-sm border border-white/15"
      aria-label={`${spec.label} avatar`}
    >
      <rect width="40" height="40" fill={spec.bg} />
      <path d="M6 39C7.5 31 12.8 27 20 27C27.2 27 32.5 31 34 39H6Z" fill="#15191f" />
      <path d="M12 18C12 12.4 15.5 8.5 20 8.5C24.5 8.5 28 12.4 28 18V22.5C28 24.5 24.5 26 20 26C15.5 26 12 24.5 12 22.5V18Z" fill="#2c333c" />
      <rect x="13.5" y="16" width="13" height="4.2" rx="1" fill={spec.visor} />
      <rect x="17" y="10.5" width="6" height="2.4" fill={spec.accent} />
      <rect x="16" y="30" width="8" height="2" fill={spec.accent} />
    </svg>
  );
}

export function WeaponSilhouette({
  category,
  primary = '#8d99a6',
  accent = '#f0a830',
  className = 'w-28 h-10',
}: {
  category: WeaponCategory;
  primary?: string;
  accent?: string;
  className?: string;
}) {
  if (category === 'smg') {
    return (
      <svg viewBox="0 0 120 42" fill="none" className={className} aria-hidden="true">
        <rect x="14" y="16" width="18" height="10" rx="1" fill="#2b3138" />
        <rect x="30" y="13" width="44" height="11" rx="1.5" fill={primary} />
        <rect x="74" y="16" width="22" height="5" fill="#2b3138" />
        <rect x="96" y="15" width="7" height="7" rx="1" fill={accent} />
        <rect x="40" y="9" width="14" height="4" rx="1" fill="#2b3138" />
        <rect x="32" y="12" width="40" height="2" fill={accent} />
        <polygon points="36,24 44,24 41,36 33,36" fill="#1c2026" />
        <polygon points="56,24 63,24 66,38 59,38" fill="#2b3138" />
      </svg>
    );
  }
  if (category === 'shotgun') {
    return (
      <svg viewBox="0 0 120 42" fill="none" className={className} aria-hidden="true">
        <polygon points="6,19 28,15 28,25 6,30" fill="#2b3138" />
        <rect x="28" y="14" width="38" height="11" rx="1.5" fill={primary} />
        <rect x="66" y="15" width="44" height="5" fill="#2b3138" />
        <rect x="66" y="21" width="36" height="4" fill="#3a424c" />
        <rect x="70" y="20" width="20" height="7" rx="1" fill={accent} />
        <rect x="108" y="14" width="6" height="7" fill={accent} />
        <polygon points="30,25 38,25 34,36 26,36" fill="#1c2026" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 42" fill="none" className={className} aria-hidden="true">
      <polygon points="6,16 24,16 24,25 6,28" fill="#2b3138" />
      <rect x="24" y="17" width="10" height="5" fill={accent} />
      <rect x="34" y="13" width="52" height="11" rx="1.5" fill={primary} />
      <rect x="86" y="16" width="22" height="4.5" fill="#2b3138" />
      <rect x="106" y="14.5" width="8" height="7.5" rx="1" fill={accent} />
      <rect x="36" y="11" width="48" height="2" fill={accent} />
      <rect x="44" y="7" width="16" height="5" rx="1" fill="#2b3138" />
      <polygon points="38,24 46,24 42,36 34,36" fill="#1c2026" />
      <polygon points="56,24 65,24 62,39 54,38" fill="#2b3138" />
      <rect x="74" y="24" width="5" height="9" rx="1" fill="#1c2026" />
    </svg>
  );
}
