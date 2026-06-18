// Hand-rolled WCAG 2.2 contrast (Q2 §3.2). Trivial, exact, no dependency in the inner loop.
// colorjs.io is the oracle in tests; this is what ships.

import type { Srgb } from "../types.js";
import type { ContrastFn } from "./types.js";

/** sRGB gamma-encoded channel → linear. WCAG 2.2 Understanding 1.4.3 Key Terms. */
function linearize(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

/** Relative luminance L = 0.2126 R + 0.7152 G + 0.0722 B (on linearized channels). */
export function relativeLuminance(c: Srgb): number {
  return 0.2126 * linearize(c.r) + 0.7152 * linearize(c.g) + 0.0722 * linearize(c.b);
}

/** WCAG contrast ratio (L1 + 0.05) / (L2 + 0.05), L1 = lighter. Range 1..21. */
export function wcagContrast(a: Srgb, b: Srgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

// Float slack so a solved value sitting exactly on the boundary counts as meeting it.
const EPS = 1e-9;

export const wcag22: ContrastFn = {
  id: "wcag2.2",
  measure: (fg, bg) => wcagContrast(fg, bg),
  meets: (score, target) => score >= target - EPS,
  monotonicIn: "lightness",
};
