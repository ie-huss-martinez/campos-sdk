/**
 * What every kind of record is read with: the bounds on lists, catalogue
 * checks on a record's date, an activity's identifier and dates, and the
 * crop delimitations an activity applies to.
 */
import { type CatalogueName, type Catalogues, checkCode } from "../catalogues.ts";
import type { DgcReference, DgcWithArea } from "../model.ts";
import { type Context, readList, readObject } from "./context.ts";
import { dateOrder } from "./fields.ts";
import {
  bool,
  build,
  countGiven,
  date,
  decimalOf,
  digitsOf,
  type Fields,
  intOf,
  optional,
  type Path,
  required,
  requiredFor,
} from "./read.ts";

/** At most this many records of each kind in one logbook. */
export const MAX_RECORDS = 10_000;
/** At most this many crop delimitations in one activity. */
export const MAX_DGCS = 1_000;
/** At most this many items in other lists, such as products or codes. */
export const MAX_ITEMS = 100;

/** The largest activity identifier: `number(10)`. */
export const MAX_ID = 9_999_999_999;

/** Checks a code against a catalogue, on the date of the record it belongs to. */
export type Check = (name: CatalogueName, code: number | string | undefined, path: Path) => void;

export const checker =
  (ctx: Context, catalogues: Catalogues, onDate: string | undefined): Check =>
  (name, code, path) =>
    checkCode(ctx, catalogues, name, code, path, onDate);

/** Reads an object's fields, or returns undefined when it isn't one. */
export const fieldsOf = (
  ctx: Context,
  value: unknown,
  path: Path,
  names: readonly string[],
): Fields | undefined => {
  const values = readObject(ctx, value, path, names);
  return values === undefined ? undefined : { ctx, path, values };
};

/** Reads one of a fixed set of text values. */
export const oneOf =
  <T extends string>(values: readonly T[]) =>
  (ctx: Context, value: unknown, path: Path): T | undefined => {
    if (typeof value === "string" && (values as readonly string[]).includes(value)) {
      return value as T;
    }
    ctx.report(
      "INVALID_FORMAT",
      path,
      `Expected one of: ${values.map((v) => `"${v}"`).join(", ")}.`,
    );
    return undefined;
  };

/** Reads a list field of records, each read with `read`. */
export const listOf =
  <T>(
    read: (ctx: Context, value: unknown, path: Path) => T | undefined,
    min: number,
    max: number,
  ) =>
  (ctx: Context, value: unknown, path: Path): readonly T[] | undefined => {
    const items = readList(ctx, value, path, min, max, (item, itemPath) =>
      read(ctx, item, itemPath),
    );
    return items === undefined ? undefined : Object.freeze(items);
  };

export const DGC_REFERENCE_FIELDS = ["dgc", "cropRecord", "declaredDgc"] as const;

/** Reads the fields that say which crop delimitation an activity applies to. */
export function dgcReferenceFields(f: Fields): Record<string, unknown> {
  if (countGiven(f, ["dgc", "declaredDgc"]) !== 1) {
    f.ctx.report("EXACTLY_ONE", f.path, "Give either dgc or declaredDgc.");
  } else if (f.values.has("declaredDgc") && f.values.has("cropRecord")) {
    f.ctx.report("CONFLICT", [...f.path, "cropRecord"], "cropRecord goes with dgc only.");
  }
  return {
    dgc: optional(f, "dgc", digitsOf(16)),
    cropRecord: optional(f, "cropRecord", digitsOf(16)),
    declaredDgc: optional(f, "declaredDgc", digitsOf(16)),
  };
}

export const dgcReference = (
  ctx: Context,
  value: unknown,
  path: Path,
): DgcReference | undefined => {
  const f = fieldsOf(ctx, value, path, DGC_REFERENCE_FIELDS);
  return f === undefined ? undefined : build<DgcReference>(dgcReferenceFields(f));
};

export const dgcWithArea = (ctx: Context, value: unknown, path: Path): DgcWithArea | undefined => {
  const f = fieldsOf(ctx, value, path, [...DGC_REFERENCE_FIELDS, "area"]);
  return f === undefined
    ? undefined
    : build<DgcWithArea>({ ...dgcReferenceFields(f), area: optional(f, "area", decimalOf(6, 2)) });
};

/**
 * A crop delimitation an activity applies to, with the area concerned, which
 * Annex III, Part I asks for in hectares: B.f for a treatment, C.b for a
 * fertilisation. The `annex-iii` target requires it.
 */
export const dgcWithTreatedArea = (
  ctx: Context,
  value: unknown,
  path: Path,
): DgcWithArea | undefined => {
  const f = fieldsOf(ctx, value, path, [...DGC_REFERENCE_FIELDS, "area"]);
  return f === undefined
    ? undefined
    : build<DgcWithArea>({
        ...dgcReferenceFields(f),
        area: requiredFor(f, "area", decimalOf(6, 2), "annex-iii"),
      });
};

/** What a crop delimitation reference points at, ignoring the area. */
const referenceKey = (reference: DgcReference): string =>
  "dgc" in reference
    ? `dgc:${reference.dgc}:${reference.cropRecord ?? ""}`
    : `declared:${reference.declaredDgc}`;

/**
 * Reads a list of crop delimitations, reporting one referred to twice: a
 * repeat means nothing, and the CUE schema forbids it in some blocks.
 */
export const dgcItems =
  <T extends DgcReference>(
    min: number,
    read: (ctx: Context, value: unknown, path: Path) => T | undefined,
  ) =>
  (ctx: Context, value: unknown, path: Path): readonly T[] | undefined => {
    const seen = new Set<string>();
    const items = readList(ctx, value, path, min, MAX_DGCS, (item, itemPath) => {
      const reference = read(ctx, item, itemPath);
      if (reference === undefined) {
        return undefined;
      }
      const key = referenceKey(reference);
      if (seen.has(key)) {
        ctx.report(
          "DUPLICATE_ITEM",
          itemPath,
          "This list already refers to the same crop delimitation.",
        );
        return undefined;
      }
      seen.add(key);
      return reference;
    });
    return items === undefined ? undefined : Object.freeze(items);
  };

/** Reads the list of crop delimitations an activity applies to: at least one. */
export const dgcList = <T extends DgcReference>(
  f: Fields,
  read: (ctx: Context, value: unknown, path: Path) => T | undefined,
): readonly T[] | undefined => required(f, "dgcs", dgcItems(1, read));

/** Reads an activity's identifier and its deletion flag. */
export function activityHeader(f: Fields): {
  id: number | undefined;
  deleted: boolean | undefined;
} {
  return { id: required(f, "id", intOf(MAX_ID)), deleted: optional(f, "deleted", bool) };
}

/** Reads an activity's start and end, which may not come before it. */
export function activityDates(f: Fields): { start: string | undefined; end: string | undefined } {
  const start = required(f, "start", date);
  const end = required(f, "end", date);
  dateOrder(f.ctx, start, end, [...f.path, "end"]);
  return { start, end };
}
