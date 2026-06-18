// Public entry: brand seeds → an accessible color system.
// P1 emits the light mode + the full brand scales (Canon L10). P2 adds the matched dark mode.

import type { BrandScale, Oklch, System } from "./types.js";
import type { ContrastFn } from "./contrast/types.js";
import { wcag22 } from "./contrast/wcag22.js";
import { parseToOklch } from "./color/convert.js";
import { buildRamp } from "./ramp/ramp.js";
import { buildModeRoles } from "./roles/system.js";
import { auditPairs } from "./audit.js";

export interface BrandSeedInput {
  /** Any CSS color string. */
  readonly color: string;
  /** Display name (Kira's lane — optional here). */
  readonly name?: string;
  /** Exactly one seed should be the accent; defaults to the first (Canon L10). */
  readonly isAccent?: boolean;
}

export interface GenerateInput {
  readonly seeds: readonly BrandSeedInput[];
  /** Override the contrast function (defaults to WCAG 2.2). APCA-ready seam (Canon L9). */
  readonly contrast?: ContrastFn;
}

interface ResolvedSeed {
  readonly oklch: Oklch;
  readonly name: string;
  readonly isAccent: boolean;
}

function resolveSeeds(seeds: readonly BrandSeedInput[]): ResolvedSeed[] {
  if (seeds.length === 0) throw new Error("Luster: at least one brand seed is required");
  const hasAccent = seeds.some((s) => s.isAccent);
  return seeds.map((s, i) => ({
    oklch: parseToOklch(s.color),
    name: s.name ?? `brand-${i + 1}`,
    isAccent: s.isAccent ?? (!hasAccent && i === 0),
  }));
}

export function generate(input: GenerateInput): System {
  const contrast = input.contrast ?? wcag22;
  const seeds = resolveSeeds(input.seeds);
  const accent = seeds.find((s) => s.isAccent) ?? seeds[0]!;

  const light = buildModeRoles({ mode: "light", accentSeed: accent.oklch, dominantSeed: accent.oklch, contrast });
  const dark = buildModeRoles({ mode: "dark", accentSeed: accent.oklch, dominantSeed: accent.oklch, contrast });

  // Each declared brand color gets a full accessible ramp per mode (Canon L10).
  const brandScales: BrandScale[] = seeds.map((s) => ({
    name: s.name,
    isAccent: s.isAccent,
    light: buildRamp(s.oklch, "light"),
    dark: buildRamp(s.oklch, "dark"),
  }));

  return {
    brandScales,
    neutral: { light: light.neutral, dark: dark.neutral },
    light: { mode: "light", roles: light.roles, pairs: auditPairs(light.roles, contrast) },
    dark: { mode: "dark", roles: dark.roles, pairs: auditPairs(dark.roles, contrast) },
  };
}
