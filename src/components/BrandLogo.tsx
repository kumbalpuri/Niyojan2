import React from 'react';

interface BrandLogoProps {
  /** 'icon' shows only the cropped Pierburg P emblem; 'full' shows the cropped Pierburg emblem + wordmark */
  variant?: 'icon' | 'full';
  /** Height class or size preset */
  size?: 'sm' | 'md' | 'lg';
  /** Whether to display 'Niyojan 2.0' alongside the logo */
  showAppName?: boolean;
  /** Optional subtitle below Niyojan 2.0 */
  subtitle?: string;
  className?: string;
}

/**
 * Renders the attached Pierburg logo (/assets/aistudio/pierburg_4559db3d.jfif)
 * with tight CSS bounding-box cropping so all surrounding blank space is ignored,
 * paired with the application name "Niyojan 2.0".
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  size = 'md',
  showAppName = true,
  subtitle,
  className = ''
}) => {
  // In /assets/aistudio/pierburg_4559db3d.jfif (850x569):
  // The non-white logo content spans X: ~17.5%..82.5% (width 65%), Y: ~29%..71% (height 42%).
  // The blue 'P' emblem alone spans X: ~17.5%..35.5%, Y: ~29%..71%.
  const boxDimensions =
    variant === 'icon'
      ? size === 'sm'
        ? 'w-6 h-6'
        : size === 'lg'
        ? 'w-9 h-9'
        : 'w-7 h-7'
      : size === 'sm'
      ? 'w-24 h-6'
      : size === 'lg'
      ? 'w-36 h-9'
      : 'w-28 h-7';

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {/* Tightly cropped container that strips all blank whitespace from pierburg_4559db3d.jfif */}
      <div
        className={`relative overflow-hidden rounded-xs bg-white border border-slate-200 dark:border-slate-700 shrink-0 select-none ${boxDimensions}`}
        title="Pierburg · Niyojan 2.0"
      >
        {variant === 'icon' ? (
          <img
            src="/assets/aistudio/pierburg_4559db3d.jfif"
            alt="Pierburg"
            className="absolute max-w-none pointer-events-none"
            style={{
              width: '520%',
              height: '235%',
              left: '-90%',
              top: '-67%'
            }}
          />
        ) : (
          <img
            src="/assets/aistudio/pierburg_4559db3d.jfif"
            alt="Pierburg"
            className="absolute max-w-none pointer-events-none"
            style={{
              width: '154%',
              height: '238%',
              left: '-27%',
              top: '-69%'
            }}
          />
        )}
      </div>

      {showAppName && (
        <div className="flex flex-col justify-center min-w-0">
          <span
            className={`font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate ${
              size === 'lg' ? 'text-base' : size === 'sm' ? 'text-xs' : 'text-sm'
            }`}
          >
            Niyojan 2.0
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
