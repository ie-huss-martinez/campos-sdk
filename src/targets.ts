/**
 * What a logbook is validated for ([ADR 0012](../docs/adr/0012-validation-by-target.md)).
 * Each target requires what its document needs, beyond the model's own rules.
 */
export const VALIDATION_TARGETS = [
  /**
   * The CUE document, version 3.11.4: every code it requires from FEGA's SIEX
   * catalogues. The default, and the only target {@link renderCue} accepts.
   */
  "cue-3.11.4",
  /**
   * The printed logbook of RD 1311/2012, Annex III, Part I: what the annex
   * requires, in words or in codes. FEGA's catalogue numbers are optional.
   */
  "annex-iii",
] as const;

/** A document a logbook can be validated for. */
export type ValidationTarget = (typeof VALIDATION_TARGETS)[number];

/** The target {@link validateLogbook} uses when none is given. */
export const DEFAULT_TARGET: ValidationTarget = "cue-3.11.4";

/** How an issue's message names each target. */
export const TARGET_NAMES: Readonly<Record<ValidationTarget, string>> = {
  "cue-3.11.4": "CUE 3.11.4",
  "annex-iii": "RD 1311/2012, Annex III, Part I",
};

/** Whether a value is one of the targets. */
export const isValidationTarget = (value: unknown): value is ValidationTarget =>
  typeof value === "string" && (VALIDATION_TARGETS as readonly string[]).includes(value);
