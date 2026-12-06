// A fixed composition, not a clock. Negative Z is north and the town camera
// looks toward -Z from the south. Keep the disc and key light on this ray.
export const duskSun: [number, number, number] = [-4.8, 3.3, -22.8];
export const duskLight: [number, number, number] = duskSun.map((value) => value * 2) as [number, number, number];

export function northernReveal(z: number) {
  const t = Math.max(0, Math.min(1, (-z - 2.5) / 8));
  return t * t * (3 - 2 * t);
}

export function duskCamera(z: number) {
  const reveal = northernReveal(z);
  return { height: 18 - 9 * reveal, depth: 20 + 4 * reveal, targetHeight: 4.5 * reveal };
}
