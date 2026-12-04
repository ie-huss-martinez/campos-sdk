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
import { TARGET_NAMES } from "../targets.ts";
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
  coded,
  codeListOf,
  countGiven,
  date,
  decimalOf,
  type Fields,
  intOf,
  MAX_LABEL,
  type Need,
  optional,
  type Path,
  required,
  requiredFor,
  textOf,
} from "./read.ts";

/** A kind of problem a treatment targets by catalogue code. */
type TargetKind = Exclude<keyof TreatmentTargets, "labels">;

/** The catalogue of each kind of problem a treatment targets. */
const TARGET_CATALOGUES: Readonly<Record<TargetKind, CatalogueName>> = {
  diseases: "disease",
  pests: "pest",
  weeds: "weed",
  regulators: "growthRegulator",
};

/** Reads a list of words, such as the problems a treatment targets. */
const labelList = (ctx: Context, value: unknown, path: Path): readonly string[] | undefined =>
  listOf((c, item, itemPath) => textOf(MAX_LABEL)(c, item, itemPath), 0, MAX_ITEMS)(
    ctx,
    value,
    path,
  );

/**
 * Reads the problems a treatment targets, of the kinds its block takes. The
 * CUE target needs at least one code in all; Annex III, Part I, B.c needs at
 * least one code or one problem in words.
 */
export const targetsOf =
  <K extends TargetKind>(check: Check, kinds: readonly K[]) =>
  (ctx: Context, value: unknown, path: Path): Pick<TreatmentTargets, K | "labels"> | undefined => {
    const f = fieldsOf(ctx, value, path, [...kinds, "labels"]);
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
    const labels = optional(f, "labels", labelList);
    const noCode = lists.every(([, list]) => (list?.length ?? 0) === 0);
    const named = ctx.target === "annex-iii" ? [...kinds, "labels"] : kinds;
    if (noCode && (ctx.target === "cue-3.11.4" || (labels?.length ?? 0) === 0)) {
      ctx.report(
        "AT_LEAST_ONE",
        path,
        `${TARGET_NAMES[ctx.target]} requires at least one of: ${named.join(", ")}.`,
        ctx.target,
      );
    }
    return build<Pick<TreatmentTargets, K | "labels">>({ ...Object.fromEntries(lists), labels });
  };

/**
 * Reports a product with neither a registration number nor an exceptional
 * authorisation: Annex III, Part I, B.g asks for the registration number.
 */
const registration = (f: Fields): void => {
  if (
    f.ctx.target === "annex-iii" &&
    countGiven(f, ["registrationNumber", "activeSubstance"]) === 0
  ) {
    f.ctx.report(
      "AT_LEAST_ONE",
      [...f.path, "registrationNumber"],
      `${TARGET_NAMES["annex-iii"]} requires the product's registration number (registrationNumber), or its exceptional authorisation (activeSubstance).`,
      "annex-iii",
    );
  }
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
      "unitLabel",
    ]);
    if (f === undefined) {
      return undefined;
    }
    if (countGiven(f, ["dose", "quantity"]) !== 1) {
      ctx.report("EXACTLY_ONE", path, "Give either a dose or a quantity.");
    }
    registration(f);
    const type = requiredFor(f, "type", intOf(9), "cue-3.11.4");
    check("productType", type, [...path, "type"]);
    const activeSubstance = optional(f, "activeSubstance", intOf(99_999));
    check("exceptionalAuthorisation", activeSubstance, [...path, "activeSubstance"]);
    // Annex III, Part I, B.i: kilograms or litres.
    const unit = coded(f, "unit", intOf(99), "both");
    check("unit", unit.code, [...path, "unit"]);
    return build<TreatmentProduct>({
      type,
      tradeName: required(f, "tradeName", textOf(250)),
      registrationNumber: optional(f, "registrationNumber", textOf(10)),
      activeSubstance,
      dose: optional(f, "dose", decimalOf(5, 3)),
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      unit: unit.code,
      unitLabel: unit.label,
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

/** Reads why a treatment was applied: at least one justification, which the CUE requires. */
const justifications = (f: Fields, check: Check): readonly number[] | undefined =>
  requiredFor(
    f,
    "justifications",
    codeListOf(9, MAX_ITEMS, (code, codePath) => check("justification", code, codePath), 1),
    "cue-3.11.4",
  );

/** Reads a treatment's efficacy and its words, which a block may leave optional. */
const efficacyOf = (
  f: Fields,
  check: Check,
  need: Need,
): { efficacy: number | undefined; efficacyLabel: string | undefined } => {
  const efficacy = coded(f, "efficacy", intOf(9), need);
  check("efficacy", efficacy.code, [...f.path, "efficacy"]);
  return { efficacy: efficacy.code, efficacyLabel: efficacy.label };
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
      "unitLabel",
    ]);
    if (f === undefined) {
      return undefined;
    }
    if (readTradeName === required) {
      registration(f);
    } else if (
      ctx.target === "annex-iii" &&
      countGiven(f, ["tradeName", "registrationNumber", "activeSubstance"]) === 0
    ) {
      // Seed bought already treated may come with no trade name, but Annex
      // III, Part I, B.e asks which product was used.
      ctx.report(
        "AT_LEAST_ONE",
        [...path, "tradeName"],
        `${TARGET_NAMES["annex-iii"]} requires the product used on the seed: its trade name (tradeName), registration number (registrationNumber) or exceptional authorisation (activeSubstance).`,
        "annex-iii",
      );
    }
    const type = requiredFor(f, "type", intOf(9), "cue-3.11.4");
    check("productType", type, [...path, "type"]);
    const activeSubstance = optional(f, "activeSubstance", intOf(99_999));
    check("exceptionalAuthorisation", activeSubstance, [...path, "activeSubstance"]);
    const unit = coded(f, "unit", intOf(99), "both");
    check("unit", unit.code, [...path, "unit"]);
    return build<T>({
      type,
      tradeName: readTradeName(f, "tradeName", textOf(250)),
      registrationNumber: optional(f, "registrationNumber", textOf(10)),
      activeSubstance,
      quantity: required(f, "quantity", decimalOf(6, 2)),
      unit: unit.code,
      unitLabel: unit.label,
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
    "treatmentLabel",
    "date",
    "crop",
    "cropLabel",
    "lot",
    "quantity",
    "products",
    "efficacy",
    "efficacyLabel",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const used = required(f, "date", date);
    const check = checker(ctx, catalogues, used);
    const treatment = coded(f, "treatment", intOf(9), "cue");
    check("seedTreatment", treatment.code, [...path, "treatment"]);
    // Annex III, Part I, B.e: the crop sown with treated seed.
    const crop = coded(f, "crop", intOf(9999), "both");
    check("crop", crop.code, [...path, "crop"]);
    return build<TreatedSeedUse>({
      id,
      deleted,
      treatment: treatment.code,
      treatmentLabel: treatment.label,
      date: used,
      crop: crop.code,
      cropLabel: crop.label,
      lot: optional(f, "lot", textOf(10)),
      // Annex III, Part I, B.e asks for the product used, not the seed's weight.
      quantity: requiredFor(f, "quantity", decimalOf(6, 2), "cue-3.11.4"),
      // Annex III, Part I, B.e: the product used on the seed.
      products: requiredFor(
        f,
        "products",
        listOf(
          quantifiedProduct<SeedTreatmentProduct>(check, optional),
          ctx.target === "annex-iii" ? 1 : 0,
          MAX_ITEMS,
        ),
        "annex-iii",
      ),
      ...efficacyOf(f, check, "none"),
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
    "productLabel",
    "quantity",
    "targets",
    "justifications",
    "products",
    "applicators",
    "adviser",
    "efficacy",
    "efficacyLabel",
    "notes",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const treated = required(f, "date", date);
    const check = checker(ctx, catalogues, treated);
    const treatedProduct = coded(f, "product", intOf(9999), "both");
    check("plantProduct", treatedProduct.code, [...path, "product"]);
    return build<PostHarvestTreatment>({
      id,
      deleted,
      date: treated,
      product: treatedProduct.code,
      productLabel: treatedProduct.label,
      // Annex III, Part I, B.f asks for no amount of harvested product.
      quantity: requiredFor(f, "quantity", decimalOf(6, 2), "cue-3.11.4"),
      targets: required(f, "targets", targetsOf(check, ["diseases", "pests", "regulators"])),
      justifications: justifications(f, check),
      products: required(
        f,
        "products",
        listOf(quantifiedProduct<PostHarvestProduct>(check, required), 1, MAX_ITEMS),
      ),
      applicators: applicators(f),
      adviser: optional(f, "adviser", adviser),
      ...efficacyOf(f, check, "both"),
      notes: optional(f, "notes", textOf(150)),
    });
  });
}

const treatedBuilding =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatedBuilding | undefined => {
    const f = fieldsOf(ctx, value, path, ["building", "volume", "unit", "unitLabel"]);
    if (f === undefined) {
      return undefined;
    }
    const unit = coded(f, "unit", intOf(99), "none");
    check("unit", unit.code, [...path, "unit"]);
    return build<TreatedBuilding>({
      building: required(f, "building", intOf(MAX_ID)),
      volume: optional(f, "volume", decimalOf(6, 2)),
      unit: unit.code,
      unitLabel: unit.label,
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
    "efficacyLabel",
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
      ...efficacyOf(f, check, "both"),
      notes: optional(f, "notes", textOf(150)),
    });
  });
}
