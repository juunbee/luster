// Oracle tests: the spec-exact library (colorjs.io) validates the primitives the invariant
// rests on — the hand-rolled WCAG function and culori's gamut mapping (Q2 §4).

import { describe, it, expect } from "vitest";
import Color from "colorjs.io";
import { wcagContrast } from "../src/contrast/wcag22.js";
import { oklchToGamutMappedRgb } from "../src/color/convert.js";
import type { Srgb } from "../src/types.js";

function toColor(c: Srgb): Color {
  return new Color("srgb", [c.r, c.g, c.b]);
}

describe("WCAG contrast matches colorjs.io (WCAG21)", () => {
  const samples: Array<[Srgb, Srgb]> = [
    [{ r: 0, g: 0, b: 0 }, { r: 1, g: 1, b: 1 }],
    [{ r: 1, g: 1, b: 1 }, { r: 0, g: 0, b: 0 }],
    [{ r: 0.2, g: 0.4, b: 0.8 }, { r: 0.98, g: 0.98, b: 0.98 }],
    [{ r: 0.5, g: 0.5, b: 0.5 }, { r: 0.5, g: 0.5, b: 0.5 }],
    [{ r: 0.83, g: 0.69, b: 0.21 }, { r: 1, g: 1, b: 1 }],
    [{ r: 0.05, g: 0.05, b: 0.07 }, { r: 0.9, g: 0.92, b: 0.95 }],
  ];

  for (const [fg, bg] of samples) {
    it(`agrees for ${JSON.stringify(fg)} on ${JSON.stringify(bg)}`, () => {
      const mine = wcagContrast(fg, bg);
      const oracle = Math.abs(toColor(fg).contrast(toColor(bg), "WCAG21"));
      // colorjs.io routes luminance through its sRGB→XYZ pipeline; the WCAG closed-form differs
      // by ~2e-4. Both are spec-valid; agreement to 3 decimals is well past displayed precision.
      expect(mine).toBeCloseTo(oracle, 3);
    });
  }
});

describe("culori gamut mapping produces in-gamut sRGB (per colorjs.io)", () => {
  // OKLCH triples, several deliberately out of sRGB gamut (high chroma).
  const triples = [
    { l: 0.7, c: 0.37, h: 30 }, // very saturated red — out of gamut
    { l: 0.85, c: 0.3, h: 90 }, // saturated yellow — out of gamut
    { l: 0.5, c: 0.3, h: 250 }, // saturated blue — out of gamut
    { l: 0.6, c: 0.32, h: 145 }, // saturated green — out of gamut
    { l: 0.5, c: 0.1, h: 200 }, // in gamut
  ];

  for (const t of triples) {
    it(`maps oklch(${t.l} ${t.c} ${t.h}) into sRGB`, () => {
      const rgb = oklchToGamutMappedRgb(t);
      // channels clamped to [0,1]
      for (const v of [rgb.r, rgb.g, rgb.b]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      // colorjs.io agrees it sits inside (or within epsilon of) the sRGB gamut
      const inGamut = new Color("srgb", [rgb.r, rgb.g, rgb.b]).inGamut("srgb");
      expect(inGamut).toBe(true);
    });
  }
});
