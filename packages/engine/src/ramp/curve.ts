// Eased lightness curve for the 12-step Radix step-contract (Q2 §2.4).
// A linear lightness ramp looks washed-out at the light end and muddy at the dark end;
// these targets are eased (compressed in midtones, expanded at the extremes).
//
// These are the *scaffold* lightnesses for the background/surface/border steps. The
// contrast-bearing steps (solid, focus, text) are re-solved against their backgrounds
// downstream, so the curve never decides accessibility — it only shapes the neutral field.

import type { Mode } from "../types.js";

/** OKLCH L targets, step 1 (index 0) → step 12 (index 11), light mode. Light → dark. */
const LIGHT_L: readonly number[] = [
  0.992, // 1  background
  0.978, // 2  background-subtle
  0.962, // 3  surface
  0.946, // 4  surface-hover
  0.928, // 5  surface-active
  0.9, // 6  border-subtle
  0.86, // 7  border
  0.78, // 8  border-strong / focus  (re-solved)
  0.62, // 9  solid / accent          (re-solved)
  0.57, // 10 solid-hover             (re-solved)
  0.5, // 11 text-secondary           (re-solved)
  0.32, // 12 text                    (re-solved)
];

/** Dark mode curve (P2 consumes this; included now so the contract is mode-symmetric). */
const DARK_L: readonly number[] = [
  0.178, // 1  background
  0.213, // 2  background-subtle
  0.252, // 3  surface
  0.285, // 4  surface-hover
  0.318, // 5  surface-active
  0.37, // 6  border-subtle
  0.44, // 7  border
  0.54, // 8  border-strong / focus
  0.66, // 9  solid / accent
  0.71, // 10 solid-hover
  0.77, // 11 text-secondary
  0.94, // 12 text
];

export function lightnessCurve(mode: Mode): readonly number[] {
  return mode === "light" ? LIGHT_L : DARK_L;
}

/**
 * Chroma taper: scale chroma down toward the lightest and darkest ends, peaking near the
 * middle of the ramp (Q2 §2.5). Keeps very light/dark steps from looking unnaturally saturated.
 * `t` is the step's position 0..1 across the ramp.
 */
export function chromaTaper(t: number): number {
  // Parabola peaking at t=0.5, gently floored so mid steps keep full chroma.
  const peak = 1 - Math.pow(2 * t - 1, 2); // 0 at ends, 1 at middle
  return 0.55 + 0.45 * peak; // ends keep 55% chroma, middle 100%
}
