import type { PathSegment } from "../issues.ts";
import { TARGET_NAMES, type ValidationTarget } from "../targets.ts";
import { type Context, readList } from "./context.ts";
import { boolean, decimal, digits, integer, isoDate, isoTime, text } from "./fields.ts";
import { checkNif } from "./nif.ts";

/** A path to a value. */
export type Path = readonly PathSegment[];

/** Reads one value at a path, reporting issues to the context. */
export type Reader<T> = (ctx: Context, value: unknown, path: Path) => T | undefined;

/** The fields of an object, and where they are. */
export interface Fields {
  readonly ctx: Context;
  readonly path: Path;
  readonly values: ReadonlyMap<string, unknown>;
}

/** Reads an optional field. */
export const optional = <T>(f: Fields, name: string, read: Reader<T>): T | undefined => {
  const value = f.values.get(name);
  return value === undefined ? undefined : read(f.ctx, value, [...f.path, name]);
};

/** Reads a required field, reporting `REQUIRED` when it is missing. */
export const required = <T>(f: Fields, name: string, read: Reader<T>): T | undefined => {
  if (!f.values.has(name)) {
    f.ctx.report("REQUIRED", [...f.path, name], "This field is required.");
    return undefined;
  }
  return optional(f, name, read);
};

/**
 * Reads a field that `target` requires and the other targets leave optional,
 * reporting `REQUIRED`, tagged with the target, when it is missing.
 */
export const requiredFor = <T>(
  f: Fields,
  name: string,
  read: Reader<T>,
  target: ValidationTarget,
): T | undefined => {
  if (f.ctx.target === target && !f.values.has(name)) {
    f.ctx.report(
      "REQUIRED",
      [...f.path, name],
      `${TARGET_NAMES[target]} requires this field.`,
      target,
    );
    return undefined;
  }
  return optional(f, name, read);
};

/** At most this many characters in a code's words, such as `cropLabel`. */
export const MAX_LABEL = 150;

/**
 * What each target needs of a catalogue code ([ADR 0012](../../docs/adr/0012-validation-by-target.md)):
 * - `both`: the CUE needs the code; Annex III needs what it says, as the code
 *   or in words;
 * - `cue`: the CUE needs the code; Annex III doesn't ask for it;
 * - `none`: neither target needs it.
 */
export type Need = "both" | "cue" | "none";

/** A catalogue code and its words, either of which may be absent. */
export interface Coded<T> {
  readonly code: T | undefined;
  readonly label: string | undefined;
}

/**
 * Reads a catalogue code and its words, which the record names `labelName`,
 * as the validation target needs them. The CUE target reports a missing code
 * as `REQUIRED`; the Annex III target reports a value given neither way as
 * `AT_LEAST_ONE`, at the code's path. Both issues are tagged with the target.
 */
export function coded<T>(
  f: Fields,
  name: string,
  read: Reader<T>,
  need: Need,
  labelName = `${name}Label`,
): Coded<T> {
  const label = optional(f, labelName, textOf(MAX_LABEL));
  const target = f.ctx.target;
  if (need !== "none" && !f.values.has(name)) {
    if (target === "cue-3.11.4") {
      f.ctx.report(
        "REQUIRED",
        [...f.path, name],
        `${TARGET_NAMES[target]} requires this catalogue code.`,
        target,
      );
    } else if (need === "both" && !f.values.has(labelName)) {
      f.ctx.report(
        "AT_LEAST_ONE",
        [...f.path, name],
        `${TARGET_NAMES[target]} requires this value: give the code (${name}) or its words (${labelName}).`,
        target,
      );
    }
  }
  return { code: optional(f, name, read), label };
}

/** How many of the named fields are given. */
export const countGiven = (f: Fields, names: readonly string[]): number =>
  names.filter((name) => f.values.has(name)).length;

/** Builds a frozen object from the defined entries only. */
export const build = <T>(entries: Record<string, unknown>): T => {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(entries)) {
    if (value !== undefined) {
      out[name] = value;
    }
  }
  return Object.freeze(out) as T;
};

export const textOf =
  (max: number, pattern?: RegExp): Reader<string> =>
  (ctx, value, path) =>
    text(ctx, value, path, pattern === undefined ? { max } : { max, pattern });

export const intOf =
  (max: number, min = 0): Reader<number> =>
  (ctx, value, path) =>
    integer(ctx, value, path, min, max);

export const decimalOf =
  (integerDigits: number, decimals: number): Reader<number> =>
  (ctx, value, path) =>
    decimal(ctx, value, path, integerDigits, decimals);

export const digitsOf =
  (maxDigits: number): Reader<string> =>
  (ctx, value, path) =>
    digits(ctx, value, path, maxDigits);

export const bool: Reader<boolean> = boolean;
export const date: Reader<string> = isoDate;
export const time: Reader<string> = isoTime;

/**
 * A list of codes, each a whole number up to `max`. `onCode` sees each valid
 * code at its own path, such as to check it against a catalogue. A code given
 * twice is reported: no list of codes has a reason to repeat one, and the CUE
 * schema forbids it in several.
 */
export const codeListOf =
  (
    max: number,
    maxItems: number,
    onCode: (code: number, path: Path) => void,
    minItems = 0,
  ): Reader<readonly number[]> =>
  (ctx, value, path) => {
    const seen = new Set<number>();
    const items = readList(ctx, value, path, minItems, maxItems, (item, itemPath) => {
      const code = integer(ctx, item, itemPath, 0, max);
      if (code === undefined) {
        return undefined;
      }
      if (seen.has(code)) {
        ctx.report("DUPLICATE_ITEM", itemPath, "This list already holds the same code.");
        return undefined;
      }
      seen.add(code);
      onCode(code, itemPath);
      return code;
    });
    return items === undefined ? undefined : Object.freeze(items);
  };

/** A Spanish NIF, with its check character verified. */
export const nif: Reader<string> = (ctx, value, path) => {
  const textValue = text(ctx, value, path, { max: 20 });
  if (textValue === undefined) {
    return undefined;
  }
  const check = checkNif(textValue);
  if (check === "invalid-format") {
    ctx.report(
      "INVALID_FORMAT",
      path,
      "Expected a Spanish NIF in capitals, with no spaces or hyphens.",
    );
    return undefined;
  }
  if (check === "invalid-checksum") {
    ctx.report("INVALID_CHECKSUM", path, "The NIF's check character is wrong.");
    return undefined;
  }
  return textValue;
};
