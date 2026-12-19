import React from 'react';

interface VoxelBlockProps {
  x: number;
  y: number;
  s?: number;
  top: string;
  left: string;
  right: string;
}

/** Single isometric voxel cube at grid (x, y) in SVG space. */
const Voxel: React.FC<VoxelBlockProps> = ({ x, y, s = 8, top, left, right }) => {
  const dx = s * 0.866;
  const dy = s * 0.5;
  return (
    <g>
      <polygon
        points={`${x},${y - s} ${x + dx},${y - dy} ${x},${y} ${x - dx},${y - dy}`}
        fill={top}
      />
      <polygon
        points={`${x - dx},${y - dy} ${x},${y} ${x},${y + s} ${x - dx},${y + dy}`}
        fill={left}
      />
      <polygon
        points={`${x},${y} ${x + dx},${y - dy} ${x + dx},${y + dy} ${x},${y + s}`}
        fill={right}
      />
    </g>
  );
};

export const VoxelChalice: React.FC<{
  size?: number;
  poisoned?: boolean;
  safe?: boolean;
}> = ({ size = 54, poisoned = false, safe = false }) => {
  const cupTop = poisoned ? '#fb7185' : safe ? '#34d399' : '#fbbf24';
  const cupLeft = poisoned ? '#e11d48' : safe ? '#10b981' : '#d97706';
  const cupRight = poisoned ? '#9f1239' : safe ? '#047857' : '#92400e';

  const liqTop = poisoned ? '#f43f5e' : safe ? '#6ee7b7' : '#38bdf8';
  const liqLeft = poisoned ? '#be123c' : safe ? '#10b981' : '#0284c7';
  const liqRight = poisoned ? '#881337' : safe ? '#047857' : '#0369a1';

  const baseTop = '#475569';
  const baseLeft = '#334155';
  const baseRight = '#1e293b';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {/* Base */}
      <Voxel x={25} y={50} s={7} top={baseTop} left={baseLeft} right={baseRight} />
      <Voxel x={39} y={50} s={7} top={baseTop} left={baseLeft} right={baseRight} />
      <Voxel x={32} y={53.5} s={7} top={baseTop} left={baseLeft} right={baseRight} />
      {/* Stem */}
      <Voxel x={32} y={42} s={7} top={cupTop} left={cupLeft} right={cupRight} />
      <Voxel x={32} y={35} s={7} top={cupTop} left={cupLeft} right={cupRight} />
      {/* Bowl */}
      <Voxel x={24} y={24} s={7} top={cupTop} left={cupLeft} right={cupRight} />
      <Voxel x={40} y={24} s={7} top={cupTop} left={cupLeft} right={cupRight} />
      <Voxel x={32} y={28} s={7} top={cupTop} left={cupLeft} right={cupRight} />
      {/* Liquid core */}
      <Voxel x={32} y={20} s={7} top={liqTop} left={liqLeft} right={liqRight} />
    </svg>
  );
};

export const VoxelDicePair: React.FC<{ size?: number; rolling?: boolean }> = ({
  size = 54,
  rolling = false
}) => (
  <svg
    className={rolling ? 'dice-rolling' : ''}
    width={size}
    height={size}
    viewBox="0 0 64 64"
    aria-hidden="true"
  >
    {/* Back gold die */}
    <Voxel x={23} y={28} s={12} top="#fde68a" left="#f59e0b" right="#b45309" />
    <circle cx={23} cy={22} r={1.6} fill="#0b0c10" />
    <circle cx={18} cy={30} r={1.4} fill="#0b0c10" />
    <circle cx={28} cy={30} r={1.4} fill="#0b0c10" />

    {/* Front studio ivory die */}
    <Voxel x={41} y={38} s={12} top="#f5f3ef" left="#cbd5e1" right="#64748b" />
    <circle cx={38} cy={31} r={1.5} fill="#0b0c10" />
    <circle cx={44} cy={33} r={1.5} fill="#0b0c10" />
    <circle cx={36} cy={41} r={1.4} fill="#0b0c10" />
    <circle cx={46} cy={41} r={1.4} fill="#0b0c10" />
  </svg>
);

export const VoxelMathCube: React.FC<{ size?: number }> = ({ size = 64 }) => (
  <svg
    className="math-pop"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Subtle drop shadow */}
    <ellipse cx="32" cy="57" rx="22" ry="4" fill="rgba(0, 0, 0, 0.35)" />

    {/* Notepad board base & bevel (straight-on front view) */}
    <rect x="6" y="10" width="52" height="44" rx="2" fill="#b89b6c" />
    <rect x="6" y="10" width="50" height="41" rx="2" fill="#ecd8b6" />
    <rect x="8" y="12" width="46" height="37" fill="#f2e2c6" />
    {/* Notched bottom-right corner detail */}
    <rect x="49" y="45" width="7" height="6" fill="#d4bc94" />
    <rect x="52" y="48" width="6" height="6" fill="#9c8056" />
    <rect x="54" y="50" width="4" height="4" fill="#0b0c10" fillOpacity="0.4" />

    {/* Two grey voxel blocks at top */}
    <rect x="24" y="14" width="4" height="4" fill="#94a3b8" />
    <rect x="24" y="18" width="4" height="2" fill="#475569" />
    <rect x="31" y="14" width="8" height="4" fill="#94a3b8" />
    <rect x="31" y="18" width="8" height="2" fill="#475569" />

    {/* Voxel "7 × 8 = ?" */}
    {/* 7 */}
    <rect x="10" y="24" width="6" height="2" fill="#1e293b" />
    <rect x="14" y="26" width="2" height="2" fill="#1e293b" />
    <rect x="12" y="28" width="2" height="4" fill="#1e293b" />
    <rect x="12" y="32" width="2" height="1" fill="#0f172a" />

    {/* × */}
    <rect x="18" y="26" width="2" height="2" fill="#1e293b" />
    <rect x="22" y="26" width="2" height="2" fill="#1e293b" />
    <rect x="20" y="28" width="2" height="2" fill="#1e293b" />
    <rect x="18" y="30" width="2" height="2" fill="#1e293b" />
    <rect x="22" y="30" width="2" height="2" fill="#1e293b" />

    {/* 8 */}
    <rect x="26" y="24" width="6" height="8" fill="#1e293b" />
    <rect x="28" y="26" width="2" height="1" fill="#f2e2c6" />
    <rect x="28" y="29" width="2" height="1" fill="#f2e2c6" />
    <rect x="26" y="32" width="6" height="1" fill="#0f172a" />

    {/* = */}
    <rect x="34" y="26" width="6" height="2" fill="#1e293b" />
    <rect x="34" y="30" width="6" height="2" fill="#1e293b" />
    <rect x="34" y="32" width="6" height="1" fill="#0f172a" />

    {/* ? */}
    <rect x="42" y="24" width="6" height="2" fill="#1e293b" />
    <rect x="46" y="26" width="2" height="2" fill="#1e293b" />
    <rect x="44" y="28" width="2" height="2" fill="#1e293b" />
    <rect x="44" y="31" width="2" height="2" fill="#1e293b" />

    {/* Voxel Pencil at bottom (pink eraser, silver ferrule, yellow body, wood + lead tip) */}
    <rect x="14" y="40" width="4" height="4" fill="#fb7185" />
    <rect x="14" y="44" width="4" height="1" fill="#be123c" />
    <rect x="18" y="40" width="3" height="4" fill="#cbd5e1" />
    <rect x="18" y="44" width="3" height="1" fill="#64748b" />
    <rect x="21" y="40" width="18" height="4" fill="#facc15" />
    <rect x="21" y="44" width="18" height="1" fill="#ca8a04" />
    <rect x="39" y="40" width="4" height="4" fill="#fde68a" />
    <rect x="39" y="44" width="4" height="1" fill="#d97706" />
    <rect x="43" y="41" width="3" height="2" fill="#1e293b" />
  </svg>
);

export const VoxelTrapLock: React.FC<{ size?: number; letter?: string }> = ({
  size = 64
}) => (
  <svg
    className="trap-slam"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Subtle drop shadow */}
    <ellipse cx="32" cy="54" rx="22" ry="4" fill="rgba(0, 0, 0, 0.36)" />

    {/* Gold bottom edge/trim of the envelope */}
    <rect x="8" y="45" width="48" height="5" rx="1" fill="#e5a922" />
    <rect x="8" y="48" width="48" height="2" fill="#b47812" />

    {/* Dark charcoal envelope body (straight-on front view) */}
    <rect x="8" y="15" width="48" height="31" rx="1" fill="#2b2e3d" />
    <rect x="10" y="17" width="44" height="27" fill="#323648" />

    {/* Stepped gold voxel V-flap */}
    <rect x="10" y="17" width="4" height="3" fill="#f5b832" />
    <rect x="14" y="20" width="4" height="3" fill="#f5b832" />
    <rect x="18" y="23" width="4" height="3" fill="#f5b832" />
    <rect x="22" y="26" width="4" height="3" fill="#f5b832" />
    <rect x="26" y="29" width="4" height="3" fill="#f5b832" />

    <rect x="50" y="17" width="4" height="3" fill="#f5b832" />
    <rect x="46" y="20" width="4" height="3" fill="#f5b832" />
    <rect x="42" y="23" width="4" height="3" fill="#f5b832" />
    <rect x="38" y="26" width="4" height="3" fill="#f5b832" />
    <rect x="34" y="29" width="4" height="3" fill="#f5b832" />

    {/* Subtle dark crease voxels under flap */}
    <rect x="18" y="26" width="3" height="2" fill="#232635" />
    <rect x="43" y="26" width="3" height="2" fill="#232635" />

    {/* Amber-orange wax seal square */}
    <rect x="27" y="27" width="10" height="10" fill="#d97706" />
    <rect x="27" y="35" width="10" height="2" fill="#92400e" />

    {/* Bright gold center voxel */}
    <rect x="30" y="29" width="4" height="4" fill="#fde047" />
    <rect x="30" y="32" width="4" height="1" fill="#eab308" />
  </svg>
);
