// @luster/engine — public entry.
// Headless OKLCH brand→system generation, accessible by construction.

export const ENGINE_VERSION = "0.1.0";

export { generate } from "./generate.js";
export type { GenerateInput, BrandSeedInput } from "./generate.js";

export { auditPairs } from "./audit.js";
export { solveLightness } from "./solve/solveLightness.js";
export type { SolveResult, SolveOptions } from "./solve/solveLightness.js";

export { wcag22, relativeLuminance, wcagContrast } from "./contrast/wcag22.js";
export { TARGET } from "./contrast/types.js";
export type { ContrastFn } from "./contrast/types.js";

export {
  parseToOklch,
  oklchToGamutMappedRgb,
  srgbToHex,
  srgbToOklchL,
} from "./color/convert.js";

export { buildPairSpecs, STATE_FAMILIES } from "./roles/contract.js";

export type {
  Mode,
  Oklch,
  Srgb,
  RoleColor,
  PairVerdict,
  ModeSystem,
  BrandScale,
  System,
} from "./types.js";
