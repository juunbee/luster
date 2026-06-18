// Assemble one mode's role map. Backgrounds/surfaces come from the neutral ramp scaffold;
// every contrast-bearing foreground is *solved* against its background so the pair is
// accessible by construction. on-* colors are computed white-or-dark by contrast.

import type { Mode, Oklch, RoleColor, Srgb } from "../types.js";
import type { ContrastFn } from "../contrast/types.js";
import { TARGET } from "../contrast/types.js";
import { oklchToGamutMappedRgb, srgbToHex } from "../color/convert.js";
import { solveLightness } from "../solve/solveLightness.js";
import { buildNeutralRamp } from "../ramp/ramp.js";
import { STATE_FAMILIES } from "./contract.js";

function resolve(oklch: Oklch): RoleColor {
  const rgb = oklchToGamutMappedRgb(oklch);
  return { oklch, rgb, hex: srgbToHex(rgb) };
}

const WHITE: Srgb = { r: 1, g: 1, b: 1 };
const WHITE_ROLE: RoleColor = { oklch: { l: 1, c: 0, h: 0 }, rgb: WHITE, hex: "#ffffff" };

// Solve to slightly above the displayed target so emitted pairs clear it with margin under any
// reasonable luminance pipeline (browsers, third-party checkers) — never ship a color sitting
// exactly on 4.5000. The audit still measures against the true target.
const SOLVE_HEADROOM = 0.12;
const aim = (target: number): number => target + SOLVE_HEADROOM;

/**
 * Compute text-on-fill as white or a dark neutral, whichever contrasts more (role floor:
 * "on-accent computed white-or-dark by contrast"). Bounded: if neither candidate hits the
 * target, returns the best with `reached: false` so the audit can own the compromise.
 */
function computeOnColor(
  fill: Srgb,
  dark: RoleColor,
  target: number,
  contrast: ContrastFn,
): { color: RoleColor; reached: boolean } {
  const cWhite = contrast.measure(WHITE, fill);
  const cDark = contrast.measure(dark.rgb, fill);
  const useWhite = cWhite >= cDark;
  const best = useWhite ? cWhite : cDark;
  return {
    color: useWhite ? WHITE_ROLE : dark,
    reached: contrast.meets(best, target),
  };
}

export interface BuildModeArgs {
  readonly mode: Mode;
  /** isAccent seed (OKLCH). */
  readonly accentSeed: Oklch;
  /** Dominant seed, drives the seed-tinted neutral ramp. */
  readonly dominantSeed: Oklch;
  readonly contrast: ContrastFn;
}

export interface BuildModeResult {
  readonly roles: Record<string, RoleColor>;
  readonly neutral: RoleColor[];
}

export function buildModeRoles(args: BuildModeArgs): BuildModeResult {
  const { mode, accentSeed, dominantSeed, contrast } = args;
  const neutral = buildNeutralRamp(dominantSeed, mode);
  const tint = neutral[5]!.oklch.c; // representative neutral trace chroma
  const neutralHue = dominantSeed.h;

  const roles: Record<string, RoleColor> = {};

  // Scaffold backgrounds / surfaces / decorative borders straight off the ramp.
  roles["background"] = neutral[0]!;
  roles["background-subtle"] = neutral[1]!;
  roles["surface"] = neutral[2]!;
  roles["surface-hover"] = neutral[3]!;
  roles["surface-active"] = neutral[4]!;
  roles["border-subtle"] = neutral[5]!;
  roles["border"] = neutral[6]!;

  const bg = roles["background"]!.rgb;
  const surface = roles["surface"]!.rgb;
  const surfaceActive = roles["surface-active"]!.rgb;

  // Solved neutral foregrounds — solve each against the *hardest* (lowest-contrast) background
  // it sits on, so it clears on every lighter one. For dark-on-light that's the darkest surface.
  // text appears on background + all three surfaces → solve vs the darkest (surface-active).
  const text = solveLightness({ hue: neutralHue, chroma: tint, bg: surfaceActive, target: aim(TARGET.bodyText), contrast });
  roles["text"] = resolve(text.oklch);
  // text-secondary appears on background + surface → solve vs the darker (surface).
  roles["text-secondary"] = resolve(
    solveLightness({ hue: neutralHue, chroma: tint, bg: surface, target: aim(TARGET.largeOrNonText), contrast }).oklch,
  );
  roles["text-placeholder"] = resolve(
    solveLightness({ hue: neutralHue, chroma: tint, bg: surface, target: aim(TARGET.largeOrNonText), contrast }).oklch,
  );
  roles["focus"] = resolve(
    solveLightness({ hue: neutralHue, chroma: tint, bg, target: aim(TARGET.largeOrNonText), contrast }).oklch,
  );

  // Accent: solve the fill against white for body-text contrast (Q2 §3.4 pt.4) — the lightest
  // brand-hue solid where the label is readable. This also clears 3:1 vs the light background,
  // so the solid works both as a component and as a text background. Hover one notch further.
  const accent = solveLightness({
    hue: accentSeed.h,
    chroma: accentSeed.c,
    bg: WHITE,
    target: aim(TARGET.bodyText),
    contrast,
    direction: "darker",
  });
  roles["accent"] = resolve(accent.oklch);
  const hoverL = mode === "light" ? Math.max(0, accent.oklch.l - 0.05) : Math.min(1, accent.oklch.l + 0.05);
  roles["accent-hover"] = resolve({ l: hoverL, c: accent.oklch.c, h: accent.oklch.h });
  roles["on-accent"] = computeOnColor(roles["accent"]!.rgb, roles["text"]!, TARGET.bodyText, contrast).color;

  // State families: solid (solved against white so its label is readable), inline text, on-color.
  for (const s of STATE_FAMILIES) {
    const solid = solveLightness({
      hue: s.hue,
      chroma: s.chroma,
      bg: WHITE,
      target: aim(TARGET.bodyText),
      contrast,
      direction: "darker",
    });
    roles[`${s.key}-solid`] = resolve(solid.oklch);
    roles[`${s.key}-text`] = resolve(
      solveLightness({ hue: s.hue, chroma: s.chroma, bg, target: aim(TARGET.bodyText), contrast }).oklch,
    );
    roles[`on-${s.key}`] = computeOnColor(roles[`${s.key}-solid`]!.rgb, roles["text"]!, TARGET.bodyText, contrast).color;
  }

  return { roles, neutral };
}
