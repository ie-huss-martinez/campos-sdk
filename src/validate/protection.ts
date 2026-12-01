/**
 * Plant protection: the readers a treatment on the land shares with the
 * treatments away from it, and those three kinds of record, which are uses
 * of treated seed, treatments of harvested products and treatments of
 * buildings ([ADR 0011](../../docs/adr/0011-plant-protection-off-the-land-and-other-blocks.md)).
 */
import type { CatalogueName, Catalogues } from "../catalogues.ts";
import type {
  Applicator,
  ApplicatorEquipment,
  PostHarvestProduct,
  PostHarvestTreatment,
  PremisesTreatment,
  SeedTreatmentProduct,
  TreatedBuilding,
  TreatedSeedUse,
  TreatmentAdviser,
  TreatmentProduct,
  TreatmentTargets,
} from "../model.ts";
import {
  activityHeader,
  type Check,
  checker,
  fieldsOf,
  listOf,
  MAX_ID,
  MAX_ITEMS,
} from "./common.ts";
import type { Context } from "./context.ts";
import {
  bool,
  build,
  codeListOf,
  countGiven,
  date,
  decimalOf,
  type Fields,
  intOf,
  optional,
  type Path,
  required,
  textOf,
} from "./read.ts";

/** The kinds of problem a treatment targets, and the catalogue of each. */
const TARGET_CATALOGUES = {
  diseases: "disease",
  pests: "pest",
  weeds: "weed",
  regulators: "growthRegulator",
} as const satisfies Record<keyof TreatmentTargets, CatalogueName>;

/**
 * Reads the problems a treatment targets, of the kinds its block takes: at
 * least one code in all.
 */
export const targetsOf =
  <K extends keyof TreatmentTargets>(check: Check, kinds: readonly K[]) =>
  (ctx: Context, value: unknown, path: Path): Pick<TreatmentTargets, K> | undefined => {
    const f = fieldsOf(ctx, value, path, kinds);
    if (f === undefined) {
      return undefined;
    }
    const lists = kinds.map(
      (kind) =>
        [
          kind,
          optional(
            f,
            kind,
            codeListOf(999, MAX_ITEMS, (code, codePath) =>
              check(TARGET_CATALOGUES[kind], code, codePath),
            ),
          ),
        ] as const,
    );
    if (lists.every(([, list]) => (list?.length ?? 0) === 0)) {
      ctx.report("AT_LEAST_ONE", path, `Name at least one of: ${kinds.join(", ")}.`);
    }
    return build<Pick<TreatmentTargets, K>>(Object.fromEntries(lists));
  };

export const product =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatmentProduct | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "type",
      "tradeName",
      "registrationNumber",
      "activeSubstance",
      "dose",
      "quantity",
      "unit",
    ]);
    if (f === undefined) {
      return undefined;
    }
    if (countGiven(f, ["dose", "quantity"]) !== 1) {
      ctx.report("EXACTLY_ONE", path, "Give either a dose or a quantity.");
    }
    const type = required(f, "type", intOf(9));
    check("productType", type, [...path, "type"]);
    const activeSubstance = optional(f, "activeSubstance", intOf(99_999));
    check("exceptionalAuthorisation", activeSubstance, [...path, "activeSubstance"]);
    const unit = required(f, "unit", intOf(99));
    check("unit", unit, [...path, "unit"]);
    return build<TreatmentProduct>({
      type,
      tradeName: required(f, "tradeName", textOf(250)),
      registrationNumber: optional(f, "registrationNumber", textOf(10)),
      activeSubstance,
      dose: optional(f, "dose", decimalOf(5, 3)),
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      unit,
    });
  };

export const adviser = (ctx: Context, value: unknown, path: Path): TreatmentAdviser | undefined => {
  const f = fieldsOf(ctx, value, path, [
    "ropo",
    "date",
    "validated",
    "confirmed",
    "contract",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  return build<TreatmentAdviser>({
    ropo: required(f, "ropo", textOf(14)),
    date: optional(f, "date", date),
    validated: optional(f, "validated", bool),
    confirmed: optional(f, "confirmed", bool),
    contract: optional(f, "contract", bool),
    notes: optional(f, "notes", textOf(200)),
  });
};

/** Reads why a treatment was applied: at least one justification. */
const justifications = (f: Fields, check: Check): readonly number[] | undefined =>
  required(
    f,
    "justifications",
    codeListOf(9, MAX_ITEMS, (code, codePath) => check("justification", code, codePath), 1),
  );

/** Reads a treatment's efficacy, which a block may leave optional. */
const efficacyOf = (f: Fields, check: Check, read: typeof required): number | undefined => {
  const efficacy = read(f, "efficacy", intOf(9));
  check("efficacy", efficacy, [...f.path, "efficacy"]);
  return efficacy;
};

/**
 * Reads a product applied by quantity, to seed or to a harvested product.
 * Seed bought already treated may have no trade name.
 */
const quantifiedProduct =
  <T extends SeedTreatmentProduct>(check: Check, readTradeName: typeof required) =>
  (ctx: Context, value: unknown, path: Path): T | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "type",
      "tradeName",
      "registrationNumber",
      "activeSubstance",
      "quantity",
      "unit",
    ]);
    if (f === undefined) {
      return undefined;
    }
    const type = required(f, "type", intOf(9));
    check("productType", type, [...path, "type"]);
    const activeSubstance = optional(f, "activeSubstance", intOf(99_999));
    check("exceptionalAuthorisation", activeSubstance, [...path, "activeSubstance"]);
    const unit = required(f, "unit", intOf(99));
    check("unit", unit, [...path, "unit"]);
    return build<T>({
      type,
      tradeName: readTradeName(f, "tradeName", textOf(250)),
      registrationNumber: optional(f, "registrationNumber", textOf(10)),
      activeSubstance,
      quantity: required(f, "quantity", decimalOf(6, 2)),
      unit,
    });
  };

const applicatorEquipment = (
  ctx: Context,
  value: unknown,
  path: Path,
): ApplicatorEquipment | undefined => {
  const f = fieldsOf(ctx, value, path, ["roma", "reganip", "own", "unregisteredId"]);
  if (f === undefined) {
    return undefined;
  }
  if (countGiven(f, ["roma", "reganip", "unregisteredId"]) !== 1) {
    ctx.report(
      "EXACTLY_ONE",
      path,
      "Identify the equipment by exactly one of roma, reganip, unregisteredId.",
    );
  }
  return build<ApplicatorEquipment>({
    roma: optional(f, "roma", textOf(12)),
    reganip: optional(f, "reganip", textOf(12)),
    own: optional(f, "own", bool),
    unregisteredId: optional(f, "unregisteredId", textOf(50)),
  });
};

const applicator = (ctx: Context, value: unknown, path: Path): Applicator | undefined => {
  const f = fieldsOf(ctx, value, path, ["ropo", "equipment"]);
  return f === undefined
    ? undefined
    : build<Applicator>({
        ropo: required(f, "ropo", textOf(14)),
        equipment: required(f, "equipment", applicatorEquipment),
      });
};

/** Reads who applied a treatment away from the land: at least one applicator. */
const applicators = (f: Fields): readonly Applicator[] | undefined =>
  required(f, "applicators", listOf(applicator, 1, MAX_ITEMS));

export function treatedSeedUse(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): TreatedSeedUse | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "treatment",
    "date",
    "crop",
    "lot",
    "quantity",
    "products",
    "efficacy",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const used = required(f, "date", date);
    const check = checker(ctx, catalogues, used);
    const treatment = required(f, "treatment", intOf(9));
    check("seedTreatment", treatment, [...path, "treatment"]);
    const crop = required(f, "crop", intOf(9999));
    check("crop", crop, [...path, "crop"]);
    return build<TreatedSeedUse>({
      id,
      deleted,
      treatment,
      date: used,
      crop,
      lot: optional(f, "lot", textOf(10)),
      quantity: required(f, "quantity", decimalOf(6, 2)),
      products: optional(
        f,
        "products",
        listOf(quantifiedProduct<SeedTreatmentProduct>(check, optional), 0, MAX_ITEMS),
      ),
      efficacy: efficacyOf(f, check, optional),
      notes: optional(f, "notes", textOf(150)),
    });
  });
}

export function postHarvestTreatment(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): PostHarvestTreatment | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "date",
    "product",
    "quantity",
    "targets",
    "justifications",
    "products",
    "applicators",
    "adviser",
    "efficacy",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const treated = required(f, "date", date);
    const check = checker(ctx, catalogues, treated);
    const treatedProduct = required(f, "product", intOf(9999));
    check("plantProduct", treatedProduct, [...path, "product"]);
    return build<PostHarvestTreatment>({
      id,
      deleted,
      date: treated,
      product: treatedProduct,
      quantity: required(f, "quantity", decimalOf(6, 2)),
      targets: required(f, "targets", targetsOf(check, ["diseases", "pests", "regulators"])),
      justifications: justifications(f, check),
      products: required(
        f,
        "products",
        listOf(quantifiedProduct<PostHarvestProduct>(check, required), 1, MAX_ITEMS),
      ),
      applicators: applicators(f),
      adviser: optional(f, "adviser", adviser),
      efficacy: efficacyOf(f, check, required),
      notes: optional(f, "notes", textOf(150)),
    });
  });
}

const treatedBuilding =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatedBuilding | undefined => {
    const f = fieldsOf(ctx, value, path, ["building", "volume", "unit"]);
    if (f === undefined) {
      return undefined;
    }
    const unit = optional(f, "unit", intOf(99));
    check("unit", unit, [...path, "unit"]);
    return build<TreatedBuilding>({
      building: required(f, "building", intOf(MAX_ID)),
      volume: optional(f, "volume", decimalOf(6, 2)),
      unit,
    });
  };

export function premisesTreatment(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): PremisesTreatment | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "buildings",
    "date",
    "targets",
    "justifications",
    "products",
    "applicators",
    "adviser",
    "efficacy",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const treated = required(f, "date", date);
    const check = checker(ctx, catalogues, treated);
    return build<PremisesTreatment>({
      id,
      deleted,
      buildings: required(f, "buildings", listOf(treatedBuilding(check), 1, MAX_ITEMS)),
      date: treated,
      targets: required(f, "targets", targetsOf(check, ["diseases", "pests"])),
      justifications: justifications(f, check),
      products: required(f, "products", listOf(product(check), 1, MAX_ITEMS)),
      applicators: applicators(f),
      adviser: optional(f, "adviser", adviser),
      efficacy: efficacyOf(f, check, required),
      notes: optional(f, "notes", textOf(150)),
    });
  });
}
