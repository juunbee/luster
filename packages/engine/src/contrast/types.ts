// The contrast abstraction (Canon L9). The solver depends on this interface, never on WCAG
// directly, so APCA drops in for v2 with no engine rework. v1 wires exactly one impl.

import type { Srgb } from "../types.js";

export interface ContrastFn {
  /** Stable id for provenance in output + tests. */
  readonly id: string;
  /** Score between two in-gamut sRGB colors. For WCAG this is the ratio (1..21). */
  measure(fg: Srgb, bg: Srgb): number;
  /** Does `score` satisfy `target` for this function's units? */
  meets(score: number, target: number): boolean;
  /**
   * The axis the solver bisects. Contrast is monotonic in lightness at fixed H,C
   * (Q2 §3.3), which is what licenses the binary search.
   */
  readonly monotonicIn: "lightness";
}

/** Default WCAG 2.2 AA contrast targets, in ratio units (Q2 §3.2 thresholds). */
export const TARGET = {
  /** Body / normal text. WCAG 1.4.3. */
  bodyText: 4.5,
  /** Large text, secondary text, UI components / non-text. WCAG 1.4.3 / 1.4.11. */
  largeOrNonText: 3,
  /** AAA normal text — optional stricter mode, never the default (Canon: don't over-constrain). */
  aaaText: 7,
} as const;
