import React, { useId } from 'react';

interface AgriConnectLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
  className?: string;
}

export function AgriConnectLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: AgriConnectLogoProps) {
  const uid = useId().replace(/:/g, '');
  const skyId = `agri-sky-${uid}`;
  const sunId = `agri-sun-${uid}`;
  const hillBackId = `agri-hill-back-${uid}`;
  const hillFrontId = `agri-hill-front-${uid}`;
  const leafId = `agri-leaf-${uid}`;
  const clipId = `agri-clip-${uid}`;

  const iconDimension = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9';
  const textClass =
    size === 'sm'
      ? 'text-sm sm:text-base font-bold tracking-tight text-[#111C16] dark:text-[#EDF5EF] font-display whitespace-nowrap'
      : 'text-base sm:text-xl font-bold tracking-tight text-[#111C16] dark:text-[#EDF5EF] font-display whitespace-nowrap';

  return (
    <span className={`inline-flex items-center gap-2 sm:gap-2.5 min-w-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimension} shrink-0 drop-shadow-[0_1px_2px_rgba(6,78,59,0.12)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={skyId} x1="6" y1="2" x2="34" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF9E7" />
            <stop offset="55%" stopColor="#ECFDF5" />
            <stop offset="100%" stopColor="#D1FAE5" />
          </linearGradient>
          <radialGradient id={sunId} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="70%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </radialGradient>
          <linearGradient id={hillBackId} x1="4" y1="22" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id={hillFrontId} x1="8" y1="26" x2="36" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#047857" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id={leafId} x1="12" y1="7" x2="29" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="55%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#14532D" />
          </linearGradient>
          <clipPath id={clipId}>
            <rect x="1" y="1" width="38" height="38" rx="11" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Warm sunrise sky backdrop */}
          <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${skyId})`} />

          {/* Soft golden harvest sun */}
          <circle cx="29" cy="12" r="5.2" fill={`url(#${sunId})`} opacity="0.95" />
          <circle cx="29" cy="12" r="7.5" fill="#FBBF24" opacity="0.18" />

          {/* Rolling terraced farmland hills */}
          <path
            d="M0 27.5C6.5 22.8 14.2 22.4 21.8 26.2C27.8 29.2 33.8 27.4 40 24.4V40H0V27.5Z"
            fill={`url(#${hillBackId})`}
          />
          <path
            d="M0 31.2C8.4 27.6 16.5 28.4 24.5 31.4C30.4 33.6 35.5 32.8 40 30.2V40H0V31.2Z"
            fill={`url(#${hillFrontId})`}
          />

          {/* Subtle natural furrow line across front field */}
          <path
            d="M3 35.6C11.2 32.8 19.2 33.4 27.4 36.2C31.6 37.6 35.8 37.2 39 35.6"
            stroke="#6EE7B7"
            strokeOpacity="0.45"
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Central sprouting stem rising from the earth */}
          <path
            d="M19.4 31.4C19.2 26.8 19.6 21.8 20.6 17.4"
            stroke="#065F46"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Left organic leaf */}
          <path
            d="M19.8 22.6C14.2 22.4 9.8 18.8 9.2 13.4C14.4 13.2 18.8 16.5 19.8 22.6Z"
            fill={`url(#${leafId})`}
          />
          <path
            d="M19.4 22.2C16.2 19.4 13.4 16.8 11.4 15.1"
            stroke="#DCFCE7"
            strokeOpacity="0.72"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Right upper organic leaf */}
          <path
            d="M20.3 19.4C20.5 13.4 24.4 8.8 30.2 8.2C29.8 14.1 26.1 18.7 20.3 19.4Z"
            fill={`url(#${leafId})`}
          />
          <path
            d="M20.8 18.9C23.5 15.8 25.9 13 28.1 10.6"
            stroke="#DCFCE7"
            strokeOpacity="0.78"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>

        {/* Crisp botanical border */}
        <rect
          x="1.25"
          y="1.25"
          width="37.5"
          height="37.5"
          rx="10.75"
          stroke="#A7F3D0"
          strokeWidth="1.2"
        />
      </svg>

      {showWordmark && (
        <span className={textClass}>
          village<span className="text-emerald-700 dark:text-emerald-400">AgriConnect</span>
        </span>
      )}
    </span>
  );
}
