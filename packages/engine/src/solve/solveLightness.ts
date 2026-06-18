// Contrast-targeted generation: solve, don't check (Q2 §3.1, §3.3).
// Pin the target ratio, binary-search OKLCH lightness at fixed H,C, gamut-map every probe,
// measure contrast on the gamut-mapped sRGB. Accessible *by construction*.

import type { Oklch, Srgb } from "../types.js";
import type { ContrastFn } from "../contrast/types.js";
import { oklchToGamutMappedRgb, srgbToOklchL } from "../color/convert.js";

export interface SolveResult {
  /** The solved OKLCH (hue/chroma held, lightness re-solved). */
  readonly oklch: Oklch;
  /** Its gamut-mapped sRGB. */
  readonly rgb: Srgb;
  /** Achieved contrast against the background, measured on the gamut-mapped color. */
  readonly ratio: number;
  /** True when the target was met; false when even the extreme L can't reach it. */
  readonly reached: boolean;
}

export interface SolveOptions {
  /** Hue and chroma held constant through the search (brand identity preserved). */
  readonly hue: number;
  readonly chroma: number;
  /** The fixed background the result must contrast against. */
  readonly bg: Srgb;
  readonly target: number;
  readonly contrast: ContrastFn;
  /**
   * Which side of the background to search. "auto" tries the side with more headroom,
   * preferring the darker side (text-like default) on a tie.
   */
  readonly direction?: "darker" | "lighter" | "auto";
  /**
   * Perceptual guardrail (Canon L9): minimum OKLCH lightness distance from the background.
   * Applied after the WCAG solve — pushing further from the background only raises contrast,
   * so AA still holds. 0 (default) = no floor. Used in dark mode, where WCAG overstates
   * contrast near black; empirical value 0.30 (spike, 2026-06-17).
   */
  readonly minLightnessDistance?: number;
}

const ITERATIONS = 30; // 2^-30 ≈ 1e-9 precision on L∈[0,1]; far below any measurable step.

function ratioAtL(l: number, hue: number, chroma: number, bg: Srgb, contrast: ContrastFn): {
  ratio: number;
  rgb: Srgb;
  oklch: Oklch;
} {
  const oklch: Oklch = { l, c: chroma, h: hue };
  const rgb = oklchToGamutMappedRgb(oklch);
  return { ratio: contrast.measure(rgb, bg), rgb, oklch };
}

/**
 * Search one monotonic side. `[loL, hiL]` brackets the background on the chosen side;
 * contrast rises as L moves away from the background. Returns the value *closest to the
 * background* (least lightness deviation) that still meets the target — preserving as much
 * of the ramp's natural lightness as possible — or the extreme if unreachable.
 */
function searchSide(
  side: "darker" | "lighter",
  bgL: number,
  opts: SolveOptions,
): SolveResult {
  const { hue, chroma, bg, target, contrast } = opts;
  // Extreme end of this side (max contrast achievable here).
  const extremeL = side === "darker" ? 0 : 1;
  const extreme = ratioAtL(extremeL, hue, chroma, bg, contrast);

  if (!contrast.meets(extreme.ratio, target)) {
    return { oklch: extreme.oklch, rgb: extreme.rgb, ratio: extreme.ratio, reached: false };
  }

  // Bisect for the L closest to bgL that still meets the target.
  // darker: interval [0, bgL], want the LARGEST passing L.
  // lighter: interval [bgL, 1], want the SMALLEST passing L.
  let lo = side === "darker" ? 0 : bgL;
  let hi = side === "darker" ? bgL : 1;
  let best = extreme;

  for (let i = 0; i < ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    const probe = ratioAtL(mid, hue, chroma, bg, contrast);
    const passes = contrast.meets(probe.ratio, target);
    if (side === "darker") {
      if (passes) {
        best = probe;
        lo = mid; // push toward bgL (larger L)
      } else {
        hi = mid;
      }
    } else {
      if (passes) {
        best = probe;
        hi = mid; // push toward bgL (smaller L)
      } else {
        lo = mid;
      }
    }
  }
  return { oklch: best.oklch, rgb: best.rgb, ratio: best.ratio, reached: true };
}

/**
 * Solve for a color at the given hue/chroma that meets `target` against `bg`.
 * If the target is unreachable from the preferred side(s), returns the maximum
 * achievable with `reached: false` — never a silent miss.
 */
/**
 * Enforce the perceptual guardrail: if the result sits closer than `min` to the background in
 * OKLCH lightness, push it further (same side), clamp to [0,1], re-gamut-map and re-measure.
 * Distance can only increase contrast, so a reached result stays reached.
 */
function applyGuardrail(result: SolveResult, bgL: number, opts: SolveOptions): SolveResult {
  const min = opts.minLightnessDistance ?? 0;
  if (min <= 0 || !result.reached) return result;
  const dist = Math.abs(result.oklch.l - bgL);
  if (dist >= min) return result;
  const side: "darker" | "lighter" = result.oklch.l <= bgL ? "darker" : "lighter";
  const pushedL = side === "darker" ? Math.max(0, bgL - min) : Math.min(1, bgL + min);
  const probe = ratioAtL(pushedL, opts.hue, opts.chroma, opts.bg, opts.contrast);
  return {
    oklch: probe.oklch,
    rgb: probe.rgb,
    ratio: probe.ratio,
    reached: opts.contrast.meets(probe.ratio, opts.target),
  };
}

export function solveLightness(opts: SolveOptions): SolveResult {
  const bgL = srgbToOklchL(opts.bg);
  const direction = opts.direction ?? "auto";

  let result: SolveResult;
  if (direction === "darker") {
    result = searchSide("darker", bgL, opts);
  } else if (direction === "lighter") {
    result = searchSide("lighter", bgL, opts);
  } else {
    // auto: evaluate both sides; take a side that reaches; if both reach, prefer the smaller
    // lightness deviation; if neither reaches, return whichever got closer.
    const darker = searchSide("darker", bgL, opts);
    const lighter = searchSide("lighter", bgL, opts);
    if (darker.reached && lighter.reached) {
      const dDev = Math.abs(darker.oklch.l - bgL);
      const lDev = Math.abs(lighter.oklch.l - bgL);
      result = dDev <= lDev ? darker : lighter;
    } else if (darker.reached) {
      result = darker;
    } else if (lighter.reached) {
      result = lighter;
    } else {
      result = darker.ratio >= lighter.ratio ? darker : lighter;
    }
  }

  return applyGuardrail(result, bgL, opts);
}
