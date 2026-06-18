// P1.5 — DUAL-MODE FEASIBILITY SPIKE (plan §09, Canon L6, Vex Q2c).
// The highest-risk piece: can the engine emit a light AND dark system from one palette where
// (a) every pair passes AA in BOTH modes, (b) brand hue/chroma identity is preserved across
// modes, and (c) dark pairs keep a perceptual lightness-distance margin? This test answers it,
// and prints the metrics that feed the spike Build Log note.

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildModeRoles } from "../src/roles/system.js";
import { auditPairs } from "../src/audit.js";
import { buildPairSpecs } from "../src/roles/contract.js";
import { parseToOklch } from "../src/color/convert.js";
import { wcag22 } from "../src/contrast/wcag22.js";
import type { Mode, RoleColor } from "../src/types.js";

const BOUNDED = new Set(buildPairSpecs().filter((p) => p.bounded).map((p) => `${p.fg}|${p.bg}`));

function buildAudited(hex: string, mode: Mode) {
  const seed = parseToOklch(hex);
  const { roles } = buildModeRoles({ mode, accentSeed: seed, dominantSeed: seed, contrast: wcag22 });
  const pairs = auditPairs(roles, wcag22);
  return { roles, pairs };
}

/** Returns the list of invariant violations (empty = holds). */
function violations(roles: Record<string, RoleColor>, pairs: ReturnType<typeof auditPairs>, label: string): string[] {
  const out: string[] = [];
  for (const v of pairs) {
    if (v.pass) continue;
    const key = `${v.fg}|${v.bg}`;
    if (!BOUNDED.has(key)) out.push(`${label}: non-bounded ${key} ${v.ratio}<${v.target}`);
    else if (!v.unreachable || !v.compromise) out.push(`${label}: bounded ${key} failed but not flagged`);
  }
  return out;
}

/** Minimum OKLCH lightness distance across all contract pairs — the perceptual-margin metric. */
function minLightnessDistance(roles: Record<string, RoleColor>, pairs: ReturnType<typeof auditPairs>): number {
  let min = Infinity;
  for (const v of pairs) {
    const d = Math.abs(roles[v.fg]!.oklch.l - roles[v.bg]!.oklch.l);
    if (d < min) min = d;
  }
  return min;
}

const battery: Array<[string, string]> = [
  ["saturated yellow", "#ffd500"],
  ["pure blue", "#0000ff"],
  ["neon green", "#39ff14"],
  ["near-black brand", "#0a0a0a"],
  ["low-chroma pastel", "#cdb4db"],
  ["ordinary brand blue", "#2d6cdf"],
  ["hot magenta", "#ff00aa"],
  ["near-white brand", "#fafafa"],
];

describe("dual-mode spike", () => {
  it("the invariant holds in BOTH light and dark across the battery", () => {
    const rows: string[] = [];
    for (const [label, hex] of battery) {
      for (const mode of ["light", "dark"] as Mode[]) {
        const { roles, pairs } = buildAudited(hex, mode);
        const v = violations(roles, pairs, `${label}/${mode}`);
        expect(v, v.join("; ")).toEqual([]);
        const minL = minLightnessDistance(roles, pairs);
        rows.push(`${label.padEnd(20)} ${mode.padEnd(5)} minΔL=${minL.toFixed(3)} pairs=${pairs.length}`);
      }
    }
    // Metrics for the Build Log:
    console.log("\n[spike] per-palette min OKLCH lightness distance:\n" + rows.join("\n"));
  });

  it("holds in both modes across random seeds (property test)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (r, g, b) => {
          const hex = "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
          for (const mode of ["light", "dark"] as Mode[]) {
            const { roles, pairs } = buildAudited(hex, mode);
            expect(violations(roles, pairs, `${hex}/${mode}`)).toEqual([]);
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it("preserves brand hue identity across modes (same seed → same accent hue)", () => {
    for (const [, hex] of battery) {
      const seed = parseToOklch(hex);
      if (seed.c < 0.02) continue; // near-neutral seeds have no meaningful hue
      const light = buildModeRoles({ mode: "light", accentSeed: seed, dominantSeed: seed, contrast: wcag22 });
      const dark = buildModeRoles({ mode: "dark", accentSeed: seed, dominantSeed: seed, contrast: wcag22 });
      const dHue = Math.abs(light.roles["accent"]!.oklch.h - dark.roles["accent"]!.oklch.h);
      // hue held through the solve (only L re-solved per mode); identity preserved by construction
      expect(dHue).toBeLessThan(1);
    }
  });

  it("reports the global minimum lightness distance for the dark-mode guardrail", () => {
    let darkMin = Infinity;
    let lightMin = Infinity;
    for (const [, hex] of battery) {
      const l = buildAudited(hex, "light");
      const d = buildAudited(hex, "dark");
      lightMin = Math.min(lightMin, minLightnessDistance(l.roles, l.pairs));
      darkMin = Math.min(darkMin, minLightnessDistance(d.roles, d.pairs));
    }
    console.log(`\n[spike] global min OKLCH ΔL — light=${lightMin.toFixed(3)} dark=${darkMin.toFixed(3)}`);
    // Sanity: WCAG-solved pairs already maintain a real perceptual gap. Report-only assertion.
    expect(darkMin).toBeGreaterThan(0);
  });
});
