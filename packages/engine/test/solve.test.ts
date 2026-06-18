// Solver tests (Q2 §3.3): convergence, the closest-to-background property, and honest
// unreachable detection (the case Luster must report, never silently fail).

import { describe, it, expect } from "vitest";
import { solveLightness } from "../src/solve/solveLightness.js";
import { wcag22, wcagContrast } from "../src/contrast/wcag22.js";
import type { Srgb } from "../src/types.js";

const WHITE: Srgb = { r: 1, g: 1, b: 1 };
const MIDGRAY: Srgb = { r: 0.5, g: 0.5, b: 0.5 };

describe("solveLightness", () => {
  it("reaches an easy target and the result actually meets it", () => {
    const r = solveLightness({ hue: 250, chroma: 0.12, bg: WHITE, target: 4.5, contrast: wcag22 });
    expect(r.reached).toBe(true);
    // re-measure independently
    expect(wcagContrast(r.rgb, WHITE)).toBeGreaterThanOrEqual(4.5 - 1e-6);
  });

  it("returns the value closest to the background that still meets the target", () => {
    // A higher target forces a larger lightness deviation from the (white) background.
    const easy = solveLightness({ hue: 250, chroma: 0.12, bg: WHITE, target: 3, contrast: wcag22 });
    const hard = solveLightness({ hue: 250, chroma: 0.12, bg: WHITE, target: 7, contrast: wcag22 });
    expect(easy.reached && hard.reached).toBe(true);
    // darker side: stricter target => lower lightness
    expect(hard.oklch.l).toBeLessThan(easy.oklch.l);
  });

  it("flags an unreachable target instead of lying", () => {
    // 21:1 is only achievable as pure black on pure white; against mid-gray it is impossible.
    const r = solveLightness({ hue: 30, chroma: 0.1, bg: MIDGRAY, target: 21, contrast: wcag22 });
    expect(r.reached).toBe(false);
    expect(wcagContrast(r.rgb, MIDGRAY)).toBeLessThan(21);
  });

  it("monotonicity: darker fixed-chroma colors contrast more on a light background", () => {
    const c = (l: number) => wcagContrast({ r: l, g: l, b: l }, WHITE);
    expect(c(0.1)).toBeGreaterThan(c(0.4));
    expect(c(0.4)).toBeGreaterThan(c(0.7));
  });
});
