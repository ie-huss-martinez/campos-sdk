import { readCatalogues } from "./catalogues.ts";
import type { Issue, Result } from "./issues.ts";
import type { Logbook, PrintableLogbook, ValidLogbook } from "./model.ts";
import { DEFAULT_TARGET, isValidationTarget, type ValidationTarget } from "./targets.ts";
import { Context } from "./validate/context.ts";
import { readLogbook } from "./validate/logbook.ts";

/** Options for {@link validateLogbook}. */
export interface ValidateOptions {
  /**
   * Snapshots of the official catalogues, from the application. Every code of
   * a catalogue given here is checked: it must exist, and not have been
   * retired on or before its record's date. Catalogues left out aren't
   * checked. The snapshot is untrusted input too, and is validated first.
   */
  readonly catalogues?: unknown;
  /**
   * What the logbook is validated for ([ADR 0012](../docs/adr/0012-validation-by-target.md)):
   * - `"cue-3.11.4"`, the default: the CUE document, with every FEGA
   *   catalogue code it requires. The result renders as CUE, HTML and CSV.
   * - `"annex-iii"`: the printed logbook of RD 1311/2012, Annex III, Part I.
   *   It requires what the annex requires, and takes the words a record
   *   holds where it has no FEGA catalogue code. The result renders as HTML
   *   and CSV only.
   */
  readonly target?: ValidationTarget;
}

/** The logbook {@link validateLogbook} returns for a target. */
export type LogbookFor<T extends ValidationTarget> = T extends "annex-iii"
  ? PrintableLogbook
  : ValidLogbook;

/**
 * Logbooks validated for the `annex-iii` target, so that {@link renderCue}
 * can refuse one a caller passes it without the type system's help. Held
 * weakly: it keeps nothing alive.
 */
const printOnly = new WeakSet<Logbook>();

/** Whether a logbook was validated for the `annex-iii` target. */
export const isPrintOnly = (logbook: Logbook): boolean => printOnly.has(logbook);

const failed = (issues: readonly Issue[]): { ok: false; issues: readonly Issue[] } => ({
  ok: false,
  issues: Object.freeze([...issues]),
});

/**
 * Validates a logbook from outside data, which may be anything, for a
 * target: by default the CUE document 3.11.4. It reports every problem it
 * finds, up to a limit, each with its path and a stable code, and never
 * throws for bad input. An issue raised because the target requires a field
 * the model leaves optional names the target. On success, the value is a
 * frozen copy that shares nothing with the input.
 */
export function validateLogbook(
  input: unknown,
  options: ValidateOptions & { readonly target: "annex-iii" },
): Result<PrintableLogbook>;
export function validateLogbook(
  input: unknown,
  options?: ValidateOptions & { readonly target?: "cue-3.11.4" },
): Result<ValidLogbook>;
export function validateLogbook(
  input: unknown,
  options?: ValidateOptions,
): Result<ValidLogbook | PrintableLogbook>;
export function validateLogbook(
  input: unknown,
  options: ValidateOptions = {},
): Result<ValidLogbook | PrintableLogbook> {
  // Read each option once: a getter could answer differently the second time.
  const target: unknown = options.target ?? DEFAULT_TARGET;
  const snapshot = options.catalogues;
  if (!isValidationTarget(target)) {
    return failed([
      Object.freeze({
        code: "UNSUPPORTED_VERSION",
        path: Object.freeze(["options", "target"]),
        message: 'Expected "cue-3.11.4" or "annex-iii".',
      }),
    ]);
  }
  const ctx = new Context(target);
  const catalogues =
    snapshot === undefined ? new Map() : readCatalogues(ctx, snapshot, ["options", "catalogues"]);
  if (ctx.issues.length > 0) {
    return failed(ctx.issues);
  }
  const logbook = readLogbook(ctx, catalogues, input, []);
  if (logbook === undefined || ctx.issues.length > 0) {
    return failed(ctx.issues);
  }
  if (target === "annex-iii") {
    printOnly.add(logbook);
  }
  return { ok: true, value: logbook as ValidLogbook | PrintableLogbook, issues: [] };
}
