import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const
});

export const IconEdit: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const IconVolumeOn: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

export const IconVolumeOff: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="22" y1="9" x2="16" y2="15" />
    <line x1="16" y1="9" x2="22" y2="15" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

export const IconMusic: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </svg>
);

export const IconPause: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </svg>
);

export const IconPlay: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polygon points="6 3 20 12 6 21 6 3" />
  </svg>
);

export const IconSkip: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polygon points="5 4 15 12 5 20 5 4" />
    <line x1="19" y1="5" x2="19" y2="19" />
  </svg>
);

export const IconUsers: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const IconRotateCcw: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const IconSmartphone: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </svg>
);

export const IconBot: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <rect x="3" y="8" width="18" height="12" rx="2" />
    <path d="M12 8V4" />
    <circle cx="12" cy="3" r="1" />
    <circle cx="9" cy="14" r="1" />
    <circle cx="15" cy="14" r="1" />
  </svg>
);

export const IconLightbulb: React.FC<IconProps> = ({ size = 18 }) => (
  <svg {...baseProps(size)}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6" />
    <path d="M10 22h4" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const IconX: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const IconArrowLeft: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

export const IconPlus: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export const IconTrash: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

export const IconGhost: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...baseProps(size)}>
    <path d="M9 10h.01" />
    <path d="M15 10h.01" />
    <path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" />
  </svg>
);

export const IconTrophy: React.FC<IconProps> = ({ size = 28 }) => (
  <svg {...baseProps(size)}>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
);

export const IconChalice: React.FC<{ size?: number; poisoned?: boolean; safe?: boolean }> = ({
  size = 44,
  poisoned = false,
  safe = false
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={poisoned ? 'var(--crimson-bright)' : safe ? 'var(--emerald)' : 'currentColor'}
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 3h12v5a6 6 0 0 1-12 0V3Z" />
    <path d="M12 14v6" />
    <path d="M8 20h8" />
    <path d="M7.5 6.5h9" opacity="0.5" />
  </svg>
);

export const IconDicePair: React.FC<{ size?: number; rolling?: boolean }> = ({ size = 40, rolling = false }) => (
  <svg
    className={rolling ? 'dice-rolling' : ''}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="11" height="11" rx="2.5" />
    <circle cx="6.5" cy="6.5" r="0.8" fill="currentColor" />
    <circle cx="10.5" cy="10.5" r="0.8" fill="currentColor" />
    <rect x="10" y="10" width="11" height="11" rx="2.5" fill="var(--bg-surface)" />
    <circle cx="13.5" cy="13.5" r="0.8" fill="currentColor" />
    <circle cx="15.5" cy="15.5" r="0.8" fill="currentColor" />
    <circle cx="17.5" cy="17.5" r="0.8" fill="currentColor" />
  </svg>
);
