// Independent audit. Re-measures every contract pair on the *final* gamut-mapped role colors
// (not on the solver's intermediate values), so the audit has teeth: it catches construction
// defects and gamut-mapping drift, and it owns the compromise for bounded pairs in plain language.

import type { PairVerdict, RoleColor } from "./types.js";
import type { ContrastFn } from "./contrast/types.js";
import { TARGET } from "./contrast/types.js";
import { buildPairSpecs, type PairSpec } from "./roles/contract.js";

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Plain-language compromise for a bounded pair that can't reach body-text contrast. */
function compromiseFor(spec: PairSpec, ratio: number): string {
  const r = round2(ratio);
  if (ratio >= TARGET.largeOrNonText) {
    return `${spec.fg} on ${spec.bg} reaches ${r}:1 — short of ${spec.target}:1 for body text, but it passes ${TARGET.largeOrNonText}:1, so Luster uses it for large text and headings only.`;
  }
  return `${spec.fg} on ${spec.bg} can only reach ${r}:1 against this fill. Luster darkened the fill to recover a usable pair rather than ship unreadable text.`;
}

export function auditPairs(
  roles: Readonly<Record<string, RoleColor>>,
  contrast: ContrastFn,
): PairVerdict[] {
  const specs = buildPairSpecs();
  return specs.map((spec) => {
    const fg = roles[spec.fg];
    const bg = roles[spec.bg];
    if (!fg || !bg) {
      throw new Error(`Luster audit: role missing for pair ${spec.fg} on ${spec.bg}`);
    }
    const ratio = contrast.measure(fg.rgb, bg.rgb);
    const pass = contrast.meets(ratio, spec.target);

    // Only bounded pairs (computed white-or-dark) may be excused as unreachable.
    const unreachable = !pass && spec.bounded;

    const verdict: PairVerdict = {
      fg: spec.fg,
      bg: spec.bg,
      target: spec.target,
      ratio: round2(ratio),
      pass,
      unreachable,
      ...(unreachable ? { compromise: compromiseFor(spec, ratio) } : {}),
    };
    return verdict;
  });
}
