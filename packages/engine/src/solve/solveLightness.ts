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
export function solveLightness(opts: SolveOptions): SolveResult {
  const bgL = srgbToOklchL(opts.bg);
  const direction = opts.direction ?? "auto";

  if (direction === "darker") return searchSide("darker", bgL, opts);
  if (direction === "lighter") return searchSide("lighter", bgL, opts);

  // auto: evaluate both extremes, take a side that reaches; if both reach, prefer the one
  // with the smaller lightness deviation; if neither reaches, return the better extreme.
  const darker = searchSide("darker", bgL, opts);
  const lighter = searchSide("lighter", bgL, opts);

  if (darker.reached && lighter.reached) {
    const dDev = Math.abs(darker.oklch.l - bgL);
    const lDev = Math.abs(lighter.oklch.l - bgL);
    return dDev <= lDev ? darker : lighter;
  }
  if (darker.reached) return darker;
  if (lighter.reached) return lighter;
  // Neither side reaches — return whichever got closer.
  return darker.ratio >= lighter.ratio ? darker : lighter;
}
