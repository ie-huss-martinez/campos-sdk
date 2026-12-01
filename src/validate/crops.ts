/**
 * What is grown and done on the land: changes of crop, sowings and
 * plantings, harvests and mowings, and field operations
 * ([ADR 0010](../../docs/adr/0010-crop-activities.md)); then soil covers,
 * grazings, sales of the harvest and the energy used
 * ([ADR 0011](../../docs/adr/0011-plant-protection-off-the-land-and-other-blocks.md)).
 */
import type { Catalogues } from "../catalogues.ts";
import type {
  CoveredDgc,
  CropChange,
  EnergyUse,
  FieldOperation,
  Grazing,
  GrazingAnimals,
  Harvest,
  HarvestDgc,
  Machinery,
  Sale,
  SoilCover,
  Sowing,
} from "../model.ts";
import {
  activityDates,
  activityHeader,
  type Check,
  checker,
  DGC_REFERENCE_FIELDS,
  dgcList,
  dgcReference,
  dgcReferenceFields,
  dgcWithArea,
  fieldsOf,
  listOf,
  MAX_ID,
  MAX_ITEMS,
  MAX_RECORDS,
  oneOf,
} from "./common.ts";
import type { Context } from "./context.ts";
import { dateOrder } from "./fields.ts";
import {
  bool,
  build,
  codeListOf,
  countGiven,
  date,
  decimalOf,
  intOf,
  optional,
  type Path,
  required,
  textOf,
} from "./read.ts";

function cropChange(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): CropChange | undefined {
  const f = fieldsOf(ctx, value, path, [
    ...DGC_REFERENCE_FIELDS,
    "from",
    "to",
    "crop",
    "variety",
    "irrigated",
    "croppingSystem",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const from = required(f, "from", date);
  const to = optional(f, "to", date);
  dateOrder(ctx, from, to, [...path, "to"]);
  const check = checker(ctx, catalogues, from);
  const crop = required(f, "crop", intOf(9999));
  check("crop", crop, [...path, "crop"]);
  const variety = required(f, "variety", intOf(9999));
  check("variety", variety, [...path, "variety"]);
  const croppingSystem = required(f, "croppingSystem", intOf(99));
  check("croppingSystem", croppingSystem, [...path, "croppingSystem"]);
  return build<CropChange>({
    ...dgcReferenceFields(f),
    from,
    to,
    crop,
    variety,
    irrigated: required(f, "irrigated", bool),
    croppingSystem,
  });
}

/**
 * Reads the changes of crop. They have no identifier, so the same change
 * given twice is reported: the CUE schema forbids it, and it means nothing.
 */
export const cropChanges =
  (catalogues: Catalogues) =>
  (ctx: Context, value: unknown, path: Path): readonly CropChange[] | undefined => {
    const seen = new Set<string>();
    return listOf(
      (c: Context, item: unknown, itemPath: Path): CropChange | undefined => {
        const change = cropChange(c, catalogues, item, itemPath);
        if (change === undefined) {
          return undefined;
        }
        // Fields are always built in the same order, so equal changes give equal text.
        const key = JSON.stringify(change);
        if (seen.has(key)) {
          c.report("DUPLICATE_ITEM", itemPath, "This list already holds the same change of crop.");
          return undefined;
        }
        seen.add(key);
        return change;
      },
      0,
      MAX_RECORDS,
    )(ctx, value, path);
  };

const machine =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): Machinery | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "machineryTypeUne",
      "power",
      "powerUnit",
      "energyType",
      "repetitions",
      "duration",
    ]);
    if (f === undefined) {
      return undefined;
    }
    const machineryTypeUne = required(f, "machineryTypeUne", textOf(12));
    check("machineryTypeUne", machineryTypeUne, [...path, "machineryTypeUne"]);
    const powerUnit = required(f, "powerUnit", intOf(99));
    check("unit", powerUnit, [...path, "powerUnit"]);
    const energyType = required(f, "energyType", intOf(99));
    check("energyType", energyType, [...path, "energyType"]);
    return build<Machinery>({
      machineryTypeUne,
      power: required(f, "power", decimalOf(6, 2)),
      powerUnit,
      energyType,
      repetitions: required(f, "repetitions", intOf(999)),
      duration: required(f, "duration", decimalOf(6, 2)),
    });
  };

/** Reads the machines used in an activity. */
const machinery = (check: Check) => listOf(machine(check), 0, MAX_ITEMS);

/** Reads the soil covers on a crop delimitation. */
const covers = (check: Check) =>
  codeListOf(99, MAX_ITEMS, (code, codePath) => check("coverType", code, codePath));

const coveredDgc =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): CoveredDgc | undefined => {
    const f = fieldsOf(ctx, value, path, [...DGC_REFERENCE_FIELDS, "area", "covers"]);
    return f === undefined
      ? undefined
      : build<CoveredDgc>({
          ...dgcReferenceFields(f),
          area: optional(f, "area", decimalOf(6, 2)),
          covers: optional(f, "covers", covers(check)),
        });
  };

const harvestDgc =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): HarvestDgc | undefined => {
    const f = fieldsOf(ctx, value, path, [...DGC_REFERENCE_FIELDS, "area", "covers", "product"]);
    if (f === undefined) {
      return undefined;
    }
    const product = optional(f, "product", intOf(9999));
    check("plantProduct", product, [...path, "product"]);
    return build<HarvestDgc>({
      ...dgcReferenceFields(f),
      area: optional(f, "area", decimalOf(6, 2)),
      covers: optional(f, "covers", covers(check)),
      product,
    });
  };

export function sowing(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Sowing | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "kind",
    "start",
    "end",
    "directSowing",
    "seedDose",
    "floodingDate",
    "materialTreated",
    "materialAcquired",
    "acquiredOn",
    "lot",
    "reseeding",
    "dgcs",
    "quantity",
    "plantingFrame",
    "plantingDensity",
    "beetUnits",
    "machinery",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const kind = required(f, "kind", oneOf(["sowing", "planting"]));
    if (kind === "planting" && countGiven(f, ["plantingFrame", "plantingDensity"]) === 0) {
      ctx.report("AT_LEAST_ONE", path, "A planting gives its frame or its density.");
    }
    const materialAcquired = required(f, "materialAcquired", bool);
    if (materialAcquired === true && !f.values.has("acquiredOn")) {
      ctx.report(
        "REQUIRED",
        [...path, "acquiredOn"],
        "Material that was acquired needs the date it was acquired.",
      );
    }
    return build<Sowing>({
      id,
      deleted,
      kind,
      start,
      end,
      directSowing: optional(f, "directSowing", bool),
      seedDose: optional(f, "seedDose", decimalOf(6, 2)),
      floodingDate: optional(f, "floodingDate", date),
      materialTreated: required(f, "materialTreated", bool),
      materialAcquired,
      acquiredOn: optional(f, "acquiredOn", date),
      lot: optional(f, "lot", textOf(50)),
      reseeding: optional(f, "reseeding", bool),
      dgcs: dgcList(f, dgcWithArea),
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      plantingFrame: optional(f, "plantingFrame", textOf(20)),
      plantingDensity: optional(f, "plantingDensity", decimalOf(7, 2)),
      beetUnits: optional(f, "beetUnits", decimalOf(6, 2)),
      machinery: optional(f, "machinery", machinery(check)),
    });
  });
}

export function harvest(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Harvest | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "kind",
    "start",
    "end",
    "quantity",
    "unit",
    "dgcs",
    "purposes",
    "residueDestinations",
    "seedsObtained",
    "plantsObtained",
    "leftUnharvested",
    "residuesLeftOnSoil",
    "machinery",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const unit = optional(f, "unit", intOf(99));
    check("unit", unit, [...path, "unit"]);
    return build<Harvest>({
      id,
      deleted,
      kind: required(f, "kind", oneOf(["harvest", "mowing"])),
      start,
      end,
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      unit,
      dgcs: dgcList(f, harvestDgc(check)),
      purposes: optional(
        f,
        "purposes",
        codeListOf(99, MAX_ITEMS, (code, codePath) => check("harvestPurpose", code, codePath)),
      ),
      residueDestinations: optional(
        f,
        "residueDestinations",
        codeListOf(99, MAX_ITEMS, (code, codePath) =>
          check("cropResidueDestination", code, codePath),
        ),
      ),
      seedsObtained: required(f, "seedsObtained", bool),
      plantsObtained: required(f, "plantsObtained", bool),
      leftUnharvested: required(f, "leftUnharvested", bool),
      residuesLeftOnSoil: required(f, "residuesLeftOnSoil", bool),
      machinery: optional(f, "machinery", machinery(check)),
    });
  });
}

export function fieldOperation(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): FieldOperation | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "type",
    "clearingResiduesLeftOnSoil",
    "pruningResiduesLeftOnSoil",
    "machinery",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const type = required(f, "type", intOf(99));
    check("fieldOperationType", type, [...path, "type"]);
    return build<FieldOperation>({
      id,
      deleted,
      start,
      end,
      type,
      clearingResiduesLeftOnSoil: optional(f, "clearingResiduesLeftOnSoil", bool),
      pruningResiduesLeftOnSoil: optional(f, "pruningResiduesLeftOnSoil", bool),
      machinery: optional(f, "machinery", machinery(check)),
      dgcs: dgcList(f, coveredDgc(check)),
    });
  });
}

export function soilCover(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): SoilCover | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "establishedOn",
    "width",
    "freeCanopyWidth",
    "type",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const establishedOn = required(f, "establishedOn", date);
    const type = optional(f, "type", intOf(99));
    checker(ctx, catalogues, establishedOn)("coverType", type, [...path, "type"]);
    return build<SoilCover>({
      id,
      deleted,
      establishedOn,
      width: optional(f, "width", decimalOf(6, 2)),
      freeCanopyWidth: optional(f, "freeCanopyWidth", decimalOf(6, 2)),
      type,
      dgcs: dgcList(f, dgcReference),
    });
  });
}

const grazingAnimals =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): GrazingAnimals | undefined => {
    const f = fieldsOf(ctx, value, path, ["rega", "count", "species"]);
    if (f === undefined) {
      return undefined;
    }
    const species = required(f, "species", intOf(9));
    check("animalSpecies", species, [...path, "species"]);
    return build<GrazingAnimals>({
      rega: required(f, "rega", textOf(14)),
      count: required(f, "count", intOf(MAX_ID)),
      species,
    });
  };

export function grazing(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Grazing | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "thirdPartyAnimals",
    "ownAnimals",
    "animals",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const thirdPartyAnimals = required(f, "thirdPartyAnimals", bool);
    const ownAnimals = required(f, "ownAnimals", bool);
    if (thirdPartyAnimals === false && ownAnimals === false) {
      ctx.report("AT_LEAST_ONE", path, "The animals are the holding's own, of others, or both.");
    }
    return build<Grazing>({
      id,
      deleted,
      start,
      end,
      thirdPartyAnimals,
      ownAnimals,
      animals: optional(f, "animals", listOf(grazingAnimals(check), 0, MAX_ITEMS)),
      dgcs: dgcList(f, coveredDgc(check)),
    });
  });
}

export function sale(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Sale | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "product",
    "kind",
    "quantity",
    "unit",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const product = required(f, "product", intOf(9999));
    check("plantProduct", product, [...path, "product"]);
    const unit = required(f, "unit", intOf(99));
    check("unit", unit, [...path, "unit"]);
    return build<Sale>({
      id,
      deleted,
      start,
      end,
      product,
      kind: optional(f, "kind", oneOf(["marketed", "direct"])),
      quantity: required(f, "quantity", decimalOf(8, 2)),
      unit,
    });
  });
}

export function energyUse(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): EnergyUse | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "crop",
    "energyType",
    "quantity",
    "unit",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const start = optional(f, "start", date);
    const end = optional(f, "end", date);
    dateOrder(ctx, start, end, [...path, "end"]);
    // Codes are checked on the day the use starts or, without one, ends.
    const check = checker(ctx, catalogues, start ?? end);
    const crop = optional(f, "crop", intOf(9999));
    check("crop", crop, [...path, "crop"]);
    const energyType = optional(f, "energyType", intOf(999));
    check("energyType", energyType, [...path, "energyType"]);
    const unit = optional(f, "unit", intOf(999));
    check("unit", unit, [...path, "unit"]);
    return build<EnergyUse>({
      id,
      deleted,
      start,
      end,
      crop,
      energyType,
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      unit,
    });
  });
}
