// THE GATE (PRD §5, plan §08). The core promise as a testable invariant, now in BOTH modes
// (Canon L6): every emitted text/background pair meets its WCAG 2.2 AA target by construction,
// OR is explicitly flagged unreachable with a plain-language compromise. No silent failures.
// Constructed (non-bounded) pairs get no unreachable excuse. Dark mode additionally honors the
// perceptual guardrail (Canon L9).

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import Color from "colorjs.io";
import { generate } from "../src/generate.js";
import { buildPairSpecs } from "../src/roles/contract.js";
import type { ModeSystem, System } from "../src/types.js";

const BOUNDED = new Set(buildPairSpecs().filter((p) => p.bounded).map((p) => `${p.fg}|${p.bg}`));
const DARK_GUARDRAIL = 0.3;

function isTextRole(role: string): boolean {
  return role === "text" || role === "text-secondary" || role === "text-placeholder" || role.endsWith("-text");
}

/** Assert the promise on one mode. Throws (fails) on violation. */
function assertModeInvariant(ms: ModeSystem, label: string): void {
  const { roles, pairs, mode } = ms;
  expect(pairs.length, `${label}: contract should have pairs`).toBeGreaterThan(0);

  for (const v of pairs) {
    const key = `${v.fg}|${v.bg}`;
    if (!v.pass) {
      // A failing pair is only allowed if bounded AND flagged unreachable WITH a compromise.
      expect(BOUNDED.has(key), `${label}/${mode}: non-bounded ${key} failed (${v.ratio}<${v.target}) — defect`).toBe(true);
      expect(v.unreachable, `${label}/${mode}: failing bounded ${key} must be flagged unreachable`).toBe(true);
      expect(typeof v.compromise === "string" && v.compromise.length > 0, `${label}/${mode}: ${key} needs a compromise`).toBe(true);
    }

    // Dark-mode perceptual guardrail on reading pairs (Canon L9).
    if (mode === "dark" && v.pass && isTextRole(v.fg)) {
      const dL = Math.abs(roles[v.fg]!.oklch.l - roles[v.bg]!.oklch.l);
      expect(dL, `${label}/dark: reading pair ${key} below guardrail (ΔL=${dL.toFixed(3)})`).toBeGreaterThanOrEqual(DARK_GUARDRAIL - 1e-6);
    }
  }

  for (const [name, c] of Object.entries(roles)) {
    expect(/^#[0-9a-f]{6}$/.test(c.hex), `${label}/${mode}: role ${name} hex invalid: ${c.hex}`).toBe(true);
    for (const ch of [c.rgb.r, c.rgb.g, c.rgb.b]) {
      expect(ch).toBeGreaterThanOrEqual(0);
      expect(ch).toBeLessThanOrEqual(1);
    }
  }
}

function assertInvariant(system: System, label: string): void {
  assertModeInvariant(system.light, label);
  assertModeInvariant(system.dark, label);
}

/** Independent re-measure with colorjs.io — the audit's verdict must agree with the oracle. */
function crossCheckWithOracle(ms: ModeSystem): void {
  for (const v of ms.pairs) {
    const fg = ms.roles[v.fg]!;
    const bg = ms.roles[v.bg]!;
    const oracle = Math.abs(
      new Color("srgb", [fg.rgb.r, fg.rgb.g, fg.rgb.b]).contrast(
        new Color("srgb", [bg.rgb.r, bg.rgb.g, bg.rgb.b]),
        "WCAG21",
      ),
    );
    const oraclePass = oracle >= v.target - 1e-3;
    expect(oraclePass, `oracle disagrees on ${v.fg}|${v.bg} (${ms.mode}): ${oracle.toFixed(3)} vs ${v.pass}`).toBe(v.pass);
  }
}

describe("the promise: no emitted pair can fail AA (light AND dark)", () => {
  const battery: Array<[string, string]> = [
    ["saturated yellow", "#ffd500"],
    ["pure blue", "#0000ff"],
    ["neon green", "#39ff14"],
    ["near-black brand", "#0a0a0a"],
    ["low-chroma pastel", "#cdb4db"],
    ["ordinary brand blue", "#2d6cdf"],
    ["hot magenta", "#ff00aa"],
    ["pure white-ish", "#fafafa"],
  ];

  for (const [label, hex] of battery) {
    it(`holds in both modes for ${label} (${hex})`, () => {
      const system = generate({ seeds: [{ color: hex }] });
      assertInvariant(system, label);
      crossCheckWithOracle(system.light);
      crossCheckWithOracle(system.dark);
    });
  }

  it("holds in both modes across hundreds of random seeds (property test)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (r, g, b) => {
          const hex = "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
          assertInvariant(generate({ seeds: [{ color: hex }] }), hex);
        },
      ),
      { numRuns: 400 },
    );
  });

  it("multi-primary: one isAccent, the rest deployable scales, each {light,dark} (Canon L10)", () => {
    const system = generate({
      seeds: [
        { color: "#2d6cdf", name: "primary" },
        { color: "#e0399b", name: "secondary", isAccent: true },
        { color: "#28a745", name: "tertiary" },
      ],
    });
    assertInvariant(system, "multi-primary");
    expect(system.brandScales.length).toBe(3);
    for (const s of system.brandScales) {
      expect(s.light.length).toBe(12);
      expect(s.dark.length).toBe(12);
    }
    expect(system.brandScales.filter((s) => s.isAccent).length).toBe(1);
    expect(system.brandScales.find((s) => s.isAccent)!.name).toBe("secondary");
    // neutral emitted per mode
    expect(system.neutral.light.length).toBe(12);
    expect(system.neutral.dark.length).toBe(12);
  });
});
