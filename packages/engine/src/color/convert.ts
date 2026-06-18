// Conversions, gamut mapping. culori in the hot path (Canon L7, Q2 §4).
// Gamut mapping is chroma-reduction + local-MINDE per CSS Color 4 §14 (Q2 §2.7),
// which is exactly what culori's toGamut implements (JND deltaEOK 0.02).

import { converter, parse, formatHex, toGamut } from "culori";
import type { Oklch, Srgb } from "../types.js";

const toOklch = converter("oklch");
const toRgbMode = converter("rgb");

// CSS Color 4 §14: chroma reduction holding L/H, local clipping at JND 0.02 in OKLab.
const mapToRgbGamut = toGamut("rgb", "oklch");

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Parse any CSS color string to OKLCH. Throws on unparseable input. */
export function parseToOklch(input: string): Oklch {
  const parsed = parse(input);
  if (!parsed) throw new Error(`Luster: cannot parse color "${input}"`);
  const o = toOklch(parsed);
  return { l: o.l ?? 0, c: o.c ?? 0, h: o.h ?? 0 };
}

/**
 * Gamut-map an OKLCH triple into sRGB (chroma reduction + local-MINDE), then return
 * the gamma-encoded sRGB channels clamped to [0,1]. This is the color a consumer renders
 * and the color contrast is measured on — searching the perceptual axis but measuring
 * in the output space (Q2 §3.3).
 */
export function oklchToGamutMappedRgb(o: Oklch): Srgb {
  const mapped = mapToRgbGamut({ mode: "oklch", l: o.l, c: o.c, h: o.h });
  const rgb = toRgbMode(mapped);
  return { r: clamp01(rgb.r ?? 0), g: clamp01(rgb.g ?? 0), b: clamp01(rgb.b ?? 0) };
}

/** Hex fallback for the gamut-mapped color (Canon F6). */
export function srgbToHex(rgb: Srgb): string {
  return formatHex({ mode: "rgb", r: rgb.r, g: rgb.g, b: rgb.b });
}

/** OKLCH lightness of an sRGB color — used to locate a background on the L axis. */
export function srgbToOklchL(rgb: Srgb): number {
  return toOklch({ mode: "rgb", r: rgb.r, g: rgb.g, b: rgb.b }).l ?? 0;
}
