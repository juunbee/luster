// The v1 role floor (step-2 spec, LOCKED) and the contrast-bearing pair contract the audit
// enforces. Step index → fixed role; named roles aliased on top. The user never picks a step.

import { TARGET } from "../contrast/types.js";

/** State families auto-generated per F4. OKLCH hue + chroma anchors (gamut-mapped downstream). */
export const STATE_FAMILIES = [
  { key: "success", hue: 150, chroma: 0.14 },
  { key: "warning", hue: 80, chroma: 0.16 },
  { key: "error", hue: 27, chroma: 0.18 },
  { key: "info", hue: 250, chroma: 0.14 },
] as const;

export type StateKey = (typeof STATE_FAMILIES)[number]["key"];

/**
 * A contrast-bearing pair the audit checks.
 * - `bounded` pairs are computed white-or-dark (on-accent, on-color); they can be genuinely
 *   unreachable and, when so, must carry a plain-language compromise (never a silent fail).
 * - non-`bounded` pairs are constructed to their target by the solver and MUST pass — a miss
 *   is a construction defect, not an excused unreachable.
 */
export interface PairSpec {
  readonly fg: string;
  readonly bg: string;
  readonly target: number;
  readonly bounded: boolean;
}

/** Roles whose lightness is solved against a background to guarantee a pair. */
export const SOLVED_NEUTRAL_FG = ["text", "text-secondary", "text-placeholder", "focus"] as const;

/** Build the full pair contract, including the four state families. */
export function buildPairSpecs(): PairSpec[] {
  const pairs: PairSpec[] = [
    // Primary text must hold on every surface it can sit on.
    { fg: "text", bg: "background", target: TARGET.bodyText, bounded: false },
    { fg: "text", bg: "surface", target: TARGET.bodyText, bounded: false },
    { fg: "text", bg: "surface-hover", target: TARGET.bodyText, bounded: false },
    { fg: "text", bg: "surface-active", target: TARGET.bodyText, bounded: false },
    // Secondary / placeholder text (large-or-secondary tier).
    { fg: "text-secondary", bg: "background", target: TARGET.largeOrNonText, bounded: false },
    { fg: "text-secondary", bg: "surface", target: TARGET.largeOrNonText, bounded: false },
    { fg: "text-placeholder", bg: "surface", target: TARGET.largeOrNonText, bounded: false },
    // Non-text UI: focus ring and accent solid as components (1.4.11).
    { fg: "focus", bg: "background", target: TARGET.largeOrNonText, bounded: false },
    { fg: "accent", bg: "background", target: TARGET.largeOrNonText, bounded: false },
    { fg: "accent-hover", bg: "background", target: TARGET.largeOrNonText, bounded: false },
    // Text on the accent fill — computed white-or-dark, may be unreachable.
    { fg: "on-accent", bg: "accent", target: TARGET.bodyText, bounded: true },
    { fg: "on-accent", bg: "accent-hover", target: TARGET.bodyText, bounded: true },
  ];

  for (const s of STATE_FAMILIES) {
    pairs.push(
      // State solid as a UI component.
      { fg: `${s.key}-solid`, bg: "background", target: TARGET.largeOrNonText, bounded: false },
      // State text used inline.
      { fg: `${s.key}-text`, bg: "background", target: TARGET.bodyText, bounded: false },
      // Text on the state solid — computed white-or-dark, may be unreachable.
      { fg: `on-${s.key}`, bg: `${s.key}-solid`, target: TARGET.bodyText, bounded: true },
    );
  }

  return pairs;
}
