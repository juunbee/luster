// THE GATE (PRD §5, plan §08). The core promise as a testable invariant:
// every emitted text/background pair meets its WCAG 2.2 AA target *by construction*, OR is
// explicitly flagged unreachable with a plain-language compromise. No silent failures.
// Constructed (non-bounded) pairs get no unreachable excuse — a miss there is a defect.

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import Color from "colorjs.io";
import { generate } from "../src/generate.js";
import { buildPairSpecs } from "../src/roles/contract.js";
import type { System } from "../src/types.js";

const BOUNDED = new Set(buildPairSpecs().filter((p) => p.bounded).map((p) => `${p.fg}|${p.bg}`));

/** Assert the promise on a generated system. Returns nothing; throws (fails) on violation. */
function assertInvariant(system: System, label: string): void {
  const { roles, pairs } = system.light;
  expect(pairs.length, `${label}: contract should have pairs`).toBeGreaterThan(0);

  for (const v of pairs) {
    const key = `${v.fg}|${v.bg}`;
    if (v.pass) continue;

    // A failing pair is only allowed if it's a bounded pair flagged unreachable WITH a compromise.
    expect(BOUNDED.has(key), `${label}: non-bounded pair ${key} failed (${v.ratio}:1 < ${v.target}:1) — construction defect`).toBe(true);
    expect(v.unreachable, `${label}: failing bounded pair ${key} must be flagged unreachable`).toBe(true);
    expect(typeof v.compromise === "string" && v.compromise.length > 0, `${label}: unreachable ${key} must carry a compromise sentence`).toBe(true);
  }

  // Every role must be a valid, in-gamut sRGB color.
  for (const [name, c] of Object.entries(roles)) {
    expect(/^#[0-9a-f]{6}$/.test(c.hex), `${label}: role ${name} hex invalid: ${c.hex}`).toBe(true);
    for (const ch of [c.rgb.r, c.rgb.g, c.rgb.b]) {
      expect(ch, `${label}: role ${name} channel out of range`).toBeGreaterThanOrEqual(0);
      expect(ch).toBeLessThanOrEqual(1);
    }
  }
}

/** Independent re-measure with colorjs.io — the audit's verdict must agree with the oracle. */
function crossCheckWithOracle(system: System): void {
  const { roles, pairs } = system.light;
  for (const v of pairs) {
    const fg = roles[v.fg]!;
    const bg = roles[v.bg]!;
    const oracle = Math.abs(
      new Color("srgb", [fg.rgb.r, fg.rgb.g, fg.rgb.b]).contrast(
        new Color("srgb", [bg.rgb.r, bg.rgb.g, bg.rgb.b]),
        "WCAG21",
      ),
    );
    const oraclePass = oracle >= v.target - 1e-3;
    expect(oraclePass, `oracle disagrees on ${v.fg}|${v.bg}: ${oracle.toFixed(3)} vs verdict ${v.pass}`).toBe(v.pass);
  }
}

describe("the promise: no emitted pair can fail AA (light mode)", () => {
  // Adversarial fixed battery — the hard palettes that break naive generators.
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
    it(`holds for ${label} (${hex})`, () => {
      const system = generate({ seeds: [{ color: hex }] });
      assertInvariant(system, label);
      crossCheckWithOracle(system);
    });
  }

  it("holds across hundreds of random seeds (property test)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (r, g, b) => {
          const hex = "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
          const system = generate({ seeds: [{ color: hex }] });
          assertInvariant(system, hex);
        },
      ),
      { numRuns: 400 },
    );
  });

  it("holds for multi-primary input (one isAccent, the rest deployable scales — Canon L10)", () => {
    const system = generate({
      seeds: [
        { color: "#2d6cdf", name: "primary" },
        { color: "#e0399b", name: "secondary", isAccent: true },
        { color: "#28a745", name: "tertiary" },
      ],
    });
    assertInvariant(system, "multi-primary");
    // every declared brand color gets a full 12-step scale
    expect(system.brandScales.length).toBe(3);
    for (const s of system.brandScales) expect(s.steps.length).toBe(12);
    // exactly one is the accent
    expect(system.brandScales.filter((s) => s.isAccent).length).toBe(1);
    expect(system.brandScales.find((s) => s.isAccent)!.name).toBe("secondary");
  });
});
