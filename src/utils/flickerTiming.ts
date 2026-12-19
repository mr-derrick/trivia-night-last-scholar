/**
 * Exact 7.0-second light-flicker envelope synced to /sfx/flicker-lights.mp3:
 * - 0.00s..0.22s: dark before switch-on click
 * - 0.22s..0.42s: initial switch-on snap
 * - 0.42s..2.40s: dim electrical hum
 * - 2.40s..6.65s: rapid flicker bursts matching audio peaks
 * - 6.65s..7.05s: smooth ramp to full light (1.0)
 */
export function getFlickerLightFactor(t: number): number {
  if (t < 0.22) return 0.02;
  if (t < 0.42) return 0.58;
  if (t < 2.4) return 0.12;
  if (t < 2.62) return 0.62;
  if (t < 3.1) return 0.1;
  if (t < 3.32) return 0.56;
  if (t < 3.48) return 0.14;
  if (t < 3.68) return 0.52;
  if (t < 4.1) return 0.09;
  if (t < 4.45) return 0.78;
  if (t < 4.85) return 0.12;
  if (t < 5.08) return 0.66;
  if (t < 5.22) return 0.16;
  if (t < 5.45) return 0.74;
  if (t < 5.85) return 0.15;
  if (t < 6.1) return 0.86;
  if (t < 6.45) return 0.22;
  if (t < 6.65) return 0.9;
  if (t < 7.05) {
    const p = (t - 6.65) / 0.4;
    return 0.22 + (1 - Math.pow(1 - p, 3)) * 0.78;
  }
  return 1.0;
}
