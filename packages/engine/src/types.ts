// Core engine types. The output contract everything downstream reads.

export type Mode = "light" | "dark";

/** OKLCH: l 0..1, c 0..~0.4, h 0..360 (degrees). */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

/** Gamma-encoded sRGB, each channel 0..1 (as WCAG and culori use it). */
export interface Srgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** A resolved color occupying a named slot, in every representation a consumer needs. */
export interface RoleColor {
  readonly oklch: Oklch;
  readonly rgb: Srgb;
  /** Gamut-mapped sRGB hex fallback (Canon F6). */
  readonly hex: string;
}

/** The verdict for one text/background (or fg/bg) pair — what the audit emits per pair. */
export interface PairVerdict {
  readonly fg: string;
  readonly bg: string;
  /** Required contrast ratio for this pair. */
  readonly target: number;
  /** Achieved ratio on the final gamut-mapped colors. */
  readonly ratio: number;
  readonly pass: boolean;
  /** True when the target is physically unreachable for this pair; never a silent fail. */
  readonly unreachable: boolean;
  /** One plain sentence owning the compromise, when unreachable. */
  readonly compromise?: string;
}

/** One mode's resolved system: named roles + every contrast-bearing pair's verdict. */
export interface ModeSystem {
  readonly mode: Mode;
  readonly roles: Readonly<Record<string, RoleColor>>;
  readonly pairs: readonly PairVerdict[];
}

/** A full 12-step brand ramp per mode. Every declared brand color gets one (Canon L10). */
export interface BrandScale {
  readonly name: string;
  /** Only the accent scale wires to interactive accent roles (Canon L10). */
  readonly isAccent: boolean;
  /** 12 steps on the Radix functional step-contract, index 0 = step 1, per mode. */
  readonly light: readonly RoleColor[];
  readonly dark: readonly RoleColor[];
}

/** The dual-mode output contract (Canon L6/L10): N brand scales + neutral + state families,
 *  each `{light, dark}`. State families live inside each ModeSystem's roles. */
export interface System {
  readonly brandScales: readonly BrandScale[];
  readonly neutral: { readonly light: readonly RoleColor[]; readonly dark: readonly RoleColor[] };
  readonly light: ModeSystem;
  readonly dark: ModeSystem;
}
