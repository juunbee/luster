// Seed → 12-step OKLCH ramp (Q2 §2). Holds the seed hue, lays lightness on the eased curve,
// tapers chroma toward the ends, gamut-maps every step. This is the brand scale (Canon L10);
// the neutral ramp is the same machinery with chroma collapsed toward a seed-tinted gray.

import type { Mode, Oklch, RoleColor } from "../types.js";
import { oklchToGamutMappedRgb, srgbToHex } from "../color/convert.js";
import { lightnessCurve, chromaTaper } from "./curve.js";

function resolve(oklch: Oklch): RoleColor {
  const rgb = oklchToGamutMappedRgb(oklch);
  return { oklch, rgb, hex: srgbToHex(rgb) };
}

/** Build a 12-step ramp at the seed hue/chroma, lightness from the mode curve. */
export function buildRamp(seed: Oklch, mode: Mode): RoleColor[] {
  const curve = lightnessCurve(mode);
  return curve.map((l, i) => {
    const t = i / (curve.length - 1);
    const oklch: Oklch = { l, c: seed.c * chromaTaper(t), h: seed.h };
    return resolve(oklch);
  });
}

/**
 * Neutral ramp: a seed-tinted gray (warm/cool from the dominant hue) — Q2 §2.8, step-2 spec
 * (seed-tinted gray default). Chroma is collapsed to a trace so text/surfaces read neutral
 * but carry the brand's temperature.
 */
export function buildNeutralRamp(dominant: Oklch, mode: Mode): RoleColor[] {
  const tint = Math.min(dominant.c, 0.5) * 0.06; // trace of the brand hue
  const curve = lightnessCurve(mode);
  return curve.map((l, i) => {
    const t = i / (curve.length - 1);
    const oklch: Oklch = { l, c: tint * chromaTaper(t), h: dominant.h };
    return resolve(oklch);
  });
}
