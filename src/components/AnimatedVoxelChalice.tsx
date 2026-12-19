import React, { useEffect, useRef } from 'react';

export const CHALICE_NAMES = ['Gilded', 'Obsidian', 'Crystal'] as const;

interface Voxel {
  x: number;
  y: number;
  z: number;
  color: string;
  alpha: number;
}

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shadeHex(hex: string, percent: number): string {
  const { r, g, b } = hexToRgb(hex);
  const f = percent / 100;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  if (f >= 0) {
    return `rgb(${clamp(r + (255 - r) * f)}, ${clamp(g + (255 - g) * f)}, ${clamp(b + (255 - b) * f)})`;
  }
  const k = 1 + f;
  return `rgb(${clamp(r * k)}, ${clamp(g * k)}, ${clamp(b * k)})`;
}

class VoxelModel {
  private map = new Map<string, Voxel>();

  set(x: number, y: number, z: number, color: string, alpha = 1) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    this.map.set(`${ix},${iy},${iz}`, { x: ix, y: iy, z: iz, color, alpha });
  }

  del(x: number, y: number, z: number) {
    this.map.delete(`${Math.round(x)},${Math.round(y)},${Math.round(z)}`);
  }

  box(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: string, alpha = 1) {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
        for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) {
          this.set(x, y, z, color, alpha);
        }
      }
    }
  }

  getVoxels(): Voxel[] {
    return Array.from(this.map.values());
  }
}

const GLOW_COLORS = [
  'rgba(74, 222, 128, 0.24)',
  'rgba(192, 132, 252, 0.26)',
  'rgba(244, 63, 94, 0.26)'
];

function buildChaliceVoxels(variant: 0 | 1 | 2, t: number, poisoned: boolean): Voxel[] {
  const m = new VoxelModel();

  if (variant === 0) {
    // 1: Gilded Skull Goblet — FX: Emerald Bubbling Cauldron
    const gold = '#eab308';
    const goldDark = '#b45309';
    const ruby = '#e11d48';

    m.box(-3, 0, -3, 3, 0, 3, goldDark);
    m.box(-2, 1, -2, 2, 1, 2, gold);
    m.box(-1, 2, -1, 1, 5, 1, gold);
    m.box(-2, 3, -1, 2, 3, 1, goldDark);
    m.set(0, 3, 2, ruby);
    m.set(0, 3, -2, ruby);
    m.set(2, 3, 0, ruby);
    m.set(-2, 3, 0, ruby);

    m.box(-4, 6, -4, 4, 6, 4, goldDark);
    for (let y = 7; y <= 12; y++) {
      for (let x = -4; x <= 4; x++) {
        for (let z = -4; z <= 4; z++) {
          if (Math.abs(x) === 4 || Math.abs(z) === 4) {
            m.set(x, y, z, y === 12 ? '#fde047' : gold);
          }
        }
      }
    }
    m.box(-1, 8, 4, 1, 10, 4, ruby);
    m.set(0, 9, 5, '#fda4af');

    const liqBase = poisoned ? '#22c55e' : '#7f1d1d';
    const liqTop = poisoned ? '#4ade80' : '#be123c';
    m.box(-3, 7, -3, 3, 9, 3, liqBase);
    m.box(-3, 10, -3, 3, 10, 3, liqTop);

    if (poisoned) {
      const bubbles = [
        { x: -2, z: 1, phase: 0.0 },
        { x: 1, z: -1, phase: 1.7 },
        { x: 2, z: 2, phase: 3.1 },
        { x: -1, z: -2, phase: 4.5 },
        { x: 0, z: 0, phase: 2.3 }
      ];
      bubbles.forEach((b) => {
        const cyc = (t * 1.4 + b.phase) % 5.5;
        const by = 11 + Math.floor(cyc);
        if (by <= 15) {
          const col = by >= 14 ? '#bbf7d0' : '#4ade80';
          m.set(b.x, by, b.z, col, by === 15 ? 0.65 : 0.95);
        }
      });
      const pulse = Math.sin(t * 4) > 0 ? 1 : 0;
      m.set(-1 + pulse, 11, 1, '#86efac');
      m.set(2 - pulse, 11, -1, '#86efac');
    }
    return m.getVoxels();
  }

  if (variant === 1) {
    // 2: Obsidian & Silver Chalice — FX: Violet Curling Ghost Smoke
    const obs = '#1e293b';
    const obsDark = '#0f172a';
    const silver = '#cbd5e1';

    m.box(-3, 0, -3, 3, 0, 3, obsDark);
    m.del(-3, 0, -3);
    m.del(3, 0, -3);
    m.del(-3, 0, 3);
    m.del(3, 0, 3);
    m.box(-2, 1, -2, 2, 1, 2, silver);
    m.box(-1, 2, -1, 1, 6, 1, obs);
    m.set(0, 4, 1, silver);
    m.set(0, 4, -1, silver);
    m.set(1, 4, 0, silver);
    m.set(-1, 4, 0, silver);

    m.box(-3, 7, -3, 3, 7, 3, silver);
    for (let y = 8; y <= 13; y++) {
      const r = y >= 11 ? 4 : 3;
      for (let x = -r; x <= r; x++) {
        for (let z = -r; z <= r; z++) {
          const isCorner = Math.abs(x) === r && Math.abs(z) === r;
          const isEdge = Math.abs(x) === r || Math.abs(z) === r;
          if (isEdge && !isCorner) {
            m.set(x, y, z, y === 13 ? silver : obs);
          }
        }
      }
    }

    const liq = poisoned ? '#9333ea' : '#1e3a8a';
    const liqTop = poisoned ? '#c084fc' : '#3b82f6';
    m.box(-2, 8, -2, 2, 10, 2, liq);
    m.box(-3, 11, -3, 3, 11, 3, liqTop);
    m.del(-3, 11, -3);
    m.del(3, 11, -3);
    m.del(-3, 11, 3);
    m.del(3, 11, 3);

    if (poisoned) {
      for (let i = 0; i < 9; i++) {
        const phase = t * 2.2 + i * 0.7;
        const h = 12 + ((i + t * 2.6) % 7.5);
        const sx = Math.round(Math.sin(phase) * 1.8);
        const sz = Math.round(Math.cos(phase) * 1.8);
        const alpha = Math.max(0.25, 1 - (h - 12) / 8);
        const col = h > 16 ? '#f3e8ff' : h > 14 ? '#d8b4fe' : '#a855f7';
        m.set(sx, Math.round(h), sz, col, alpha);
      }
      const bob = Math.round(Math.sin(t * 3) * 0.8);
      m.set(0, 14 + bob, 0, '#f5d0fe', 0.9);
    }
    return m.getVoxels();
  }

  // 3: Cracked Crystal & Brass Cup — FX: Crimson-Amber Acid Drip & Fizz
  const brass = '#d97706';
  const crystal = '#7dd3fc';
  const crystalRim = '#e0f2fe';

  m.box(-3, 0, -3, 3, 0, 3, '#92400e');
  m.box(-2, 1, -2, 2, 1, 2, brass);
  m.box(-1, 2, -1, 1, 5, 1, brass);

  m.box(-3, 6, -3, 3, 6, 3, brass);
  for (let y = 7; y <= 12; y++) {
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) === 4 || Math.abs(z) === 4) {
          if (x === 2 && z === 4 && y >= 11) continue;
          if (x === 1 && z === 4 && y === 12) continue;
          m.set(x, y, z, y === 12 ? crystalRim : crystal, 0.72);
        }
      }
    }
  }

  const liq = poisoned ? '#e11d48' : '#0284c7';
  const liqTop = poisoned ? '#fb7185' : '#38bdf8';
  m.box(-3, 7, -3, 3, 10, 3, liq, 0.92);
  m.box(-3, 11, -3, 3, 11, 3, liqTop, 0.95);

  if (poisoned) {
    const dripCycle = (t * 2.8) % 10;
    const dripY = Math.max(0, Math.round(11 - dripCycle * 1.1));
    m.set(2, 11, 4, '#fb7185');
    if (dripY >= 1) {
      m.set(2, dripY, 4, dripY % 2 === 0 ? '#fda4af' : '#f43f5e');
    }
    if (dripCycle > 7.5) {
      m.set(2, 0, 4, '#fbbf24');
      m.set(3, 0, 4, '#f43f5e', 0.8);
      m.set(2, 1, 4, '#fde047', 0.75);
    }
    for (let s = 0; s < 4; s++) {
      const sp = (t * 4.2 + s * 1.6) % 4;
      const sy = 12 + Math.floor(sp);
      const sx = ((s * 3) % 5) - 2;
      const sz = ((s * 2) % 5) - 2;
      if (sy <= 14) {
        m.set(sx, sy, sz, s % 2 === 0 ? '#fde047' : '#fda4af', 0.9);
      }
    }
  }
  return m.getVoxels();
}

function drawChalice(
  ctx: CanvasRenderingContext2D,
  variant: 0 | 1 | 2,
  size: number,
  t: number,
  poisoned: boolean
) {
  ctx.clearRect(0, 0, size, size);
  const voxels = buildChaliceVoxels(variant, t, poisoned);
  const unit = size / 28;
  const dx = unit * 1.12;
  const dy = unit * 0.56;
  const dz = unit * 1.28;
  const cx = size / 2;
  const baseY = size * 0.82;

  ctx.save();
  ctx.fillStyle = poisoned ? GLOW_COLORS[variant] : 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + unit * 1.2, size * 0.25, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const list = voxels
    .map((v) => ({
      ...v,
      sx: cx + (v.x - v.z) * dx,
      sy: baseY + (v.x + v.z) * dy - v.y * dz
    }))
    .sort((a, b) => {
      const d1 = a.x + a.z;
      const d2 = b.x + b.z;
      if (d1 !== d2) return d1 - d2;
      return a.y - b.y;
    });

  for (const v of list) {
    ctx.save();
    if (v.alpha < 1) ctx.globalAlpha = v.alpha;

    const { sx, sy, color } = v;
    ctx.fillStyle = shadeHex(color, 18);
    ctx.beginPath();
    ctx.moveTo(sx, sy - dy);
    ctx.lineTo(sx + dx, sy);
    ctx.lineTo(sx, sy + dy);
    ctx.lineTo(sx - dx, sy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(sx - dx, sy);
    ctx.lineTo(sx, sy + dy);
    ctx.lineTo(sx, sy + dy + dz);
    ctx.lineTo(sx - dx, sy + dz);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeHex(color, -24);
    ctx.beginPath();
    ctx.moveTo(sx, sy + dy);
    ctx.lineTo(sx + dx, sy);
    ctx.lineTo(sx + dx, sy + dz);
    ctx.lineTo(sx, sy + dy + dz);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

export const AnimatedVoxelChalice: React.FC<{
  variant: 0 | 1 | 2;
  poisoned?: boolean;
  paused?: boolean;
  size?: number;
}> = ({ variant, poisoned = false, paused = false, size = 96 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!poisoned || prefersReduced) {
      drawChalice(ctx, variant, size, 0.8, poisoned);
      return;
    }

    let rafId = 0;
    let lastTs = 0;
    let simTime = 0;

    const loop = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!pausedRef.current) {
        simTime += dt;
        drawChalice(ctx, variant, size, simTime, true);
      }
      rafId = requestAnimationFrame(loop);
    };

    drawChalice(ctx, variant, size, 0, true);
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [variant, poisoned, size]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={CHALICE_NAMES[variant]}
      style={{ width: size, height: size, display: 'block', imageRendering: 'crisp-edges' }}
    />
  );
};
