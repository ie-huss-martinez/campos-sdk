import { type CatalogueName, type Catalogues, checkCode } from "../catalogues.ts";
import type {
  AdvisoryEntity,
  CropDelimitation,
  Equipment,
  Fertigation,
  Fertilisation,
  FertilisationPlan,
  FertiliserApplication,
  FertiliserEquipment,
  FertiliserMaterial,
  Holding,
  Irrigation,
  Logbook,
  NutrientShare,
  OtherProtectionMeasure,
  OwnEquipment,
  Parcel,
  SigpacReference,
  SoilAnalysis,
  SoilHeavyMetals,
  StaffMember,
  Treatment,
  TreatmentApplicator,
  TreatmentDgc,
  TreatmentEquipment,
  WaterSource,
} from "../model.ts";
import { TARGET_NAMES } from "../targets.ts";
import {
  activityDates,
  activityHeader,
  type Check,
  checker,
  DGC_REFERENCE_FIELDS,
  dgcItems,
  dgcList,
  dgcReference,
  dgcReferenceFields,
  dgcWithArea,
  dgcWithTreatedArea,
  fieldsOf,
  listOf,
  MAX_ID,
  MAX_ITEMS,
  MAX_RECORDS,
  oneOf,
} from "./common.ts";
import { type Context, isRecord } from "./context.ts";
import {
  cropChanges,
  energyUse,
  fieldOperation,
  grazing,
  harvest,
  sale,
  soilCover,
  sowing,
} from "./crops.ts";
import { dateOrder } from "./fields.ts";
import {
  adviser,
  postHarvestTreatment,
  premisesTreatment,
  product,
  targetsOf,
  treatedSeedUse,
} from "./protection.ts";
import {
  bool,
  build,
  coded,
  codeListOf,
  countGiven,
  date,
  decimalOf,
  digitsOf,
  type Fields,
  intOf,
  nif,
  optional,
  type Path,
  required,
  requiredFor,
  textOf,
  time,
} from "./read.ts";

/** A treatment on the land may target any kind of problem. */
const ALL_TARGETS = ["diseases", "pests", "weeds", "regulators"] as const;

/** `ES` and 12 digits: REA and SIEX codes. */
const HOLDING_CODE = /^ES\d{12}$/;

/**
 * A cadastral reference, urban or rural, as Anexo VI's descriptor (3.11.4,
 * "Patrones texto") gives it.
 */
const CADASTRAL_REFERENCE = /^(\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}|\d{5}[A-Z]\d{12}[A-Z]{2})$/;

/**
 * An activity's identifier when it is valid, read without reporting
 * anything, so that every issue in the activity can carry it.
 */
const peekId = (value: unknown): number | undefined => {
  const descriptor = isRecord(value) ? Object.getOwnPropertyDescriptor(value, "id") : undefined;
  const id = descriptor !== undefined && "value" in descriptor ? descriptor.value : undefined;
  return typeof id === "number" && Number.isInteger(id) && id >= 0 && id <= MAX_ID ? id : undefined;
};

const staffMember = (ctx: Context, value: unknown, path: Path): StaffMember | undefined => {
  const f = fieldsOf(ctx, value, path, ["name", "nif", "ropo", "qualification"]);
  return f === undefined
    ? undefined
    : build<StaffMember>({
        name: required(f, "name", textOf(150)),
        nif: optional(f, "nif", nif),
        ropo: optional(f, "ropo", textOf(14)),
        qualification: required(f, "qualification", oneOf(["professionalUser", "adviser"])),
      });
};

const advisoryEntity = (ctx: Context, value: unknown, path: Path): AdvisoryEntity | undefined => {
  const f = fieldsOf(ctx, value, path, ["name", "registration"]);
  return f === undefined
    ? undefined
    : build<AdvisoryEntity>({
        name: required(f, "name", textOf(150)),
        registration: optional(f, "registration", textOf(50)),
      });
};

const waterSource = (ctx: Context, value: unknown, path: Path): WaterSource | undefined => {
  const f = fieldsOf(ctx, value, path, ["name", "distance"]);
  return f === undefined
    ? undefined
    : build<WaterSource>({
        name: required(f, "name", textOf(150)),
        distance: optional(f, "distance", intOf(99_999)),
      });
};

const ownEquipment = (ctx: Context, value: unknown, path: Path): OwnEquipment | undefined => {
  const f = fieldsOf(ctx, value, path, [
    "name",
    "roma",
    "censusReference",
    "acquiredOn",
    "lastInspectedOn",
  ]);
  if (f === undefined) {
    return undefined;
  }
  if (countGiven(f, ["acquiredOn", "lastInspectedOn"]) === 0) {
    ctx.report("AT_LEAST_ONE", path, "Give the date of purchase or of the last inspection.");
  }
  return build<OwnEquipment>({
    name: required(f, "name", textOf(150)),
    roma: optional(f, "roma", textOf(12)),
    censusReference: optional(f, "censusReference", textOf(50)),
    acquiredOn: optional(f, "acquiredOn", date),
    lastInspectedOn: optional(f, "lastInspectedOn", date),
  });
};

function holding(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Holding | undefined {
  const f = fieldsOf(ctx, value, path, [
    "reaCode",
    "siexCode",
    "holderNif",
    "managingUnitNif",
    "payingAgency",
    "notebookId",
    "name",
    "address",
    "holderName",
    "staff",
    "advisoryEntity",
    "protectedArea",
    "waterBodies",
    "abstractionPoints",
    "ownEquipment",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const payingAgency = requiredFor(f, "payingAgency", textOf(2, /^[0-9A-Z]{2}$/), "cue-3.11.4");
  checkCode(ctx, catalogues, "payingAgency", payingAgency, [...path, "payingAgency"], undefined);
  return build<Holding>({
    reaCode: requiredFor(f, "reaCode", textOf(14, HOLDING_CODE), "cue-3.11.4"),
    siexCode: optional(f, "siexCode", textOf(14, HOLDING_CODE)),
    holderNif: required(f, "holderNif", nif),
    managingUnitNif: requiredFor(f, "managingUnitNif", nif, "cue-3.11.4"),
    payingAgency,
    notebookId: optional(f, "notebookId", intOf(99_999_999)),
    // RD 1311/2012, Annex III, Part I, A.1.a, b and e.
    name: requiredFor(f, "name", textOf(150), "annex-iii"),
    address: requiredFor(f, "address", textOf(250), "annex-iii"),
    holderName: requiredFor(f, "holderName", textOf(150), "annex-iii"),
    staff: optional(f, "staff", listOf(staffMember, 0, MAX_ITEMS)),
    advisoryEntity: optional(f, "advisoryEntity", advisoryEntity),
    protectedArea: requiredFor(
      f,
      "protectedArea",
      oneOf(["none", "partial", "whole"]),
      "annex-iii",
    ),
    waterBodies: optional(f, "waterBodies", listOf(waterSource, 0, MAX_ITEMS)),
    abstractionPoints: optional(f, "abstractionPoints", listOf(waterSource, 0, MAX_ITEMS)),
    ownEquipment: optional(f, "ownEquipment", listOf(ownEquipment, 0, MAX_ITEMS)),
  });
}

function sigpac(ctx: Context, value: unknown, path: Path): SigpacReference | undefined {
  const f = fieldsOf(ctx, value, path, [
    "province",
    "municipality",
    "aggregate",
    "zone",
    "polygon",
    "parcel",
    "enclosure",
  ]);
  if (f === undefined) {
    return undefined;
  }
  return build<SigpacReference>({
    province: required(f, "province", textOf(2, /^\d{2}$/)),
    municipality: required(f, "municipality", textOf(3, /^\d{3}$/)),
    aggregate: required(f, "aggregate", intOf(999)),
    zone: required(f, "zone", intOf(999)),
    polygon: required(f, "polygon", intOf(999)),
    parcel: required(f, "parcel", intOf(99_999)),
    enclosure: required(f, "enclosure", intOf(99_999)),
  });
}

function cropDelimitation(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): CropDelimitation | undefined {
  const f = fieldsOf(ctx, value, path, [
    "code",
    "deleted",
    "cadastralReference",
    "sigpac",
    "order",
    "area",
    "areaFrom",
    "areaTo",
    "from",
    "to",
    "crop",
    "cropLabel",
    "variety",
    "varietyLabel",
    "irrigated",
    "croppingSystem",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const from = required(f, "from", date);
  const to = optional(f, "to", date);
  dateOrder(ctx, from, to, [...path, "to"]);
  const areaFrom = optional(f, "areaFrom", date);
  const areaTo = optional(f, "areaTo", date);
  dateOrder(ctx, areaFrom, areaTo, [...path, "areaTo"]);
  const check = checker(ctx, catalogues, from);
  // Annex III, Part I, B.e: the crop's species and variety.
  const crop = coded(f, "crop", intOf(9999), "both");
  check("crop", crop.code, [...path, "crop"]);
  const variety = coded(f, "variety", intOf(9999), "both");
  check("variety", variety.code, [...path, "variety"]);
  const croppingSystem = requiredFor(f, "croppingSystem", intOf(99), "cue-3.11.4");
  check("croppingSystem", croppingSystem, [...path, "croppingSystem"]);
  return build<CropDelimitation>({
    code: required(f, "code", digitsOf(16)),
    deleted: optional(f, "deleted", bool),
    cadastralReference: optional(f, "cadastralReference", textOf(20, CADASTRAL_REFERENCE)),
    sigpac: required(f, "sigpac", sigpac),
    order: optional(f, "order", intOf(99)),
    area: optional(f, "area", decimalOf(6, 2)),
    areaFrom,
    areaTo,
    from,
    to,
    crop: crop.code,
    cropLabel: crop.label,
    variety: variety.code,
    varietyLabel: variety.label,
    irrigated: required(f, "irrigated", bool),
    croppingSystem,
  });
}

const treatmentDgc =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatmentDgc | undefined => {
    const f = fieldsOf(ctx, value, path, [
      ...DGC_REFERENCE_FIELDS,
      "area",
      "phenologicalStage",
      "nurseryProducts",
      "covers",
    ]);
    if (f === undefined) {
      return undefined;
    }
    const phenologicalStage = optional(f, "phenologicalStage", intOf(99));
    check("phenologicalStage", phenologicalStage, [...path, "phenologicalStage"]);
    const nurseryProducts = optional(
      f,
      "nurseryProducts",
      codeListOf(9999, MAX_ITEMS, (code, codePath) => check("crop", code, codePath)),
    );
    const covers = optional(
      f,
      "covers",
      codeListOf(99, MAX_ITEMS, (code, codePath) => check("coverType", code, codePath)),
    );
    return build<TreatmentDgc>({
      ...dgcReferenceFields(f),
      // Annex III, Part I, B.f: the area treated, in hectares.
      area: requiredFor(f, "area", decimalOf(6, 2), "annex-iii"),
      phenologicalStage,
      nurseryProducts,
      covers,
    });
  };

const EQUIPMENT_FIELDS = [
  "roma",
  "own",
  "unregisteredId",
  "power",
  "powerUnit",
  "machineryTypeUne",
  "energyType",
  "repetitions",
  "duration",
] as const;

/** Reads the fields every kind of equipment has. */
function equipmentFields(f: Fields, check: Check, registrations: readonly string[]): Equipment {
  if (countGiven(f, registrations) !== 1) {
    f.ctx.report(
      "EXACTLY_ONE",
      f.path,
      `Identify the equipment by exactly one of ${registrations.join(", ")}.`,
    );
  }
  const powerUnit = optional(f, "powerUnit", intOf(99));
  check("unit", powerUnit, [...f.path, "powerUnit"]);
  const machineryTypeUne = optional(f, "machineryTypeUne", textOf(12));
  check("machineryTypeUne", machineryTypeUne, [...f.path, "machineryTypeUne"]);
  const energyType = optional(f, "energyType", intOf(99));
  check("energyType", energyType, [...f.path, "energyType"]);
  return {
    roma: optional(f, "roma", textOf(12)),
    own: optional(f, "own", bool),
    unregisteredId: optional(f, "unregisteredId", textOf(50)),
    power: optional(f, "power", decimalOf(6, 2)),
    powerUnit,
    machineryTypeUne,
    energyType,
    repetitions: optional(f, "repetitions", intOf(999)),
    duration: optional(f, "duration", decimalOf(6, 2)),
  } as Equipment;
}

const treatmentEquipment =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatmentEquipment | undefined => {
    const f = fieldsOf(ctx, value, path, [...EQUIPMENT_FIELDS, "reganip", "manual"]);
    if (f === undefined) {
      return undefined;
    }
    return build<TreatmentEquipment>({
      ...equipmentFields(f, check, ["roma", "reganip", "unregisteredId"]),
      reganip: optional(f, "reganip", textOf(12)),
      // Annex III, Part I, B.h asks only for the equipment's identification.
      manual: requiredFor(f, "manual", bool, "cue-3.11.4"),
    });
  };

const fertiliserEquipment =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): FertiliserEquipment | undefined => {
    const f = fieldsOf(ctx, value, path, [...EQUIPMENT_FIELDS, "regfer"]);
    if (f === undefined) {
      return undefined;
    }
    return build<FertiliserEquipment>({
      ...equipmentFields(f, check, ["roma", "regfer", "unregisteredId"]),
      regfer: optional(f, "regfer", textOf(50)),
    });
  };

const otherMeasure =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): OtherProtectionMeasure | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "type",
      "label",
      "quantity",
      "unit",
      "unitLabel",
      "mdfRegistration",
      "goodPractice",
    ]);
    if (f === undefined) {
      return undefined;
    }
    const type = coded(f, "type", intOf(99), "both", "label");
    check("protectionMeasure", type.code, [...path, "type"]);
    const unit = coded(f, "unit", intOf(99), "none");
    check("unit", unit.code, [...path, "unit"]);
    const goodPractice = optional(f, "goodPractice", intOf(99));
    check("protectionGoodPractice", goodPractice, [...path, "goodPractice"]);
    return build<OtherProtectionMeasure>({
      type: type.code,
      label: type.label,
      quantity: optional(f, "quantity", decimalOf(6, 2)),
      unit: unit.code,
      unitLabel: unit.label,
      mdfRegistration: optional(f, "mdfRegistration", textOf(10)),
      goodPractice,
    });
  };

const applicator =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): TreatmentApplicator | undefined => {
    const f = fieldsOf(ctx, value, path, ["ropo", "equipment"]);
    if (f === undefined) {
      return undefined;
    }
    return build<TreatmentApplicator>({
      ropo: required(f, "ropo", textOf(14)),
      equipment: required(f, "equipment", treatmentEquipment(check)),
    });
  };

function treatment(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Treatment | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "time",
    "dryingDate",
    "coverActivity",
    "dgcs",
    "targets",
    "justifications",
    "otherMeasure",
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
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const justifications = requiredFor(
      f,
      "justifications",
      codeListOf(9, MAX_ITEMS, (code, codePath) => check("justification", code, codePath), 1),
      "cue-3.11.4",
    );
    // Annex III, Part I, B.j.
    const efficacy = coded(f, "efficacy", intOf(9), "both");
    check("efficacy", efficacy.code, [...path, "efficacy"]);
    const products = optional(f, "products", listOf(product(check), 0, MAX_ITEMS));
    const measure = optional(f, "otherMeasure", otherMeasure(check));
    // A products list that failed validation has been reported already.
    const noProducts = !f.values.has("products") || products?.length === 0;
    if (!f.values.has("otherMeasure") && noProducts) {
      ctx.report("AT_LEAST_ONE", path, "Give at least one product or another protection measure.");
    }
    return build<Treatment>({
      id,
      deleted,
      start,
      end,
      time: optional(f, "time", time),
      dryingDate: optional(f, "dryingDate", date),
      coverActivity: optional(f, "coverActivity", (c, v, p) => {
        if (v === "maintenance" || v === "removal") {
          return v;
        }
        c.report("INVALID_FORMAT", p, 'Expected "maintenance" or "removal".');
        return undefined;
      }),
      dgcs: dgcList(f, treatmentDgc(check)),
      targets: required(f, "targets", targetsOf(check, ALL_TARGETS)),
      justifications,
      otherMeasure: measure,
      products,
      applicators: required(f, "applicators", listOf(applicator(check), 1, MAX_ITEMS)),
      adviser: optional(f, "adviser", adviser),
      efficacy: efficacy.code,
      efficacyLabel: efficacy.label,
      notes: optional(f, "notes", textOf(150)),
    });
  });
}

const nutrientShares =
  (check: Check, catalogue: CatalogueName) =>
  (ctx: Context, value: unknown, path: Path): readonly NutrientShare[] | undefined =>
    listOf(
      (c: Context, item: unknown, itemPath: Path): NutrientShare | undefined => {
        const f = fieldsOf(c, item, itemPath, ["type", "label", "percent"]);
        if (f === undefined) {
          return undefined;
        }
        const type = coded(f, "type", intOf(99), "both", "label");
        check(catalogue, type.code, [...itemPath, "type"]);
        return build<NutrientShare>({
          type: type.code,
          label: type.label,
          percent: optional(f, "percent", decimalOf(3, 3)),
        });
      },
      0,
      MAX_ITEMS,
    )(ctx, value, path);

const material =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): FertiliserMaterial | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "type",
      "typeLabel",
      "detail",
      "supplierName",
      "supplierNif",
      "rega",
      "nima",
      "manureTreatment",
      "macronutrients",
      "heavyMetals",
      "micronutrients",
      "density",
      "densityUnit",
    ]);
    if (f === undefined) {
      return undefined;
    }
    if (countGiven(f, ["supplierNif", "rega", "nima"]) > 1) {
      ctx.report("CONFLICT", path, "Give at most one of supplierNif, rega and nima.");
    }
    // Annex III, Part I, C.d.
    const type = coded(f, "type", intOf(99), "both");
    check("fertiliserMaterial", type.code, [...path, "type"]);
    const detail = optional(f, "detail", intOf(99_999));
    check("fertiliserMaterialDetail", detail, [...path, "detail"]);
    const manureTreatment = optional(f, "manureTreatment", intOf(99));
    check("manureTreatment", manureTreatment, [...path, "manureTreatment"]);
    const densityUnit = optional(f, "densityUnit", intOf(99));
    check("unit", densityUnit, [...path, "densityUnit"]);
    return build<FertiliserMaterial>({
      type: type.code,
      typeLabel: type.label,
      detail,
      supplierName: optional(f, "supplierName", textOf(150)),
      supplierNif: optional(f, "supplierNif", nif),
      rega: optional(f, "rega", textOf(14)),
      nima: optional(f, "nima", textOf(50)),
      manureTreatment,
      macronutrients: optional(f, "macronutrients", nutrientShares(check, "macronutrient")),
      heavyMetals: optional(f, "heavyMetals", nutrientShares(check, "heavyMetal")),
      micronutrients: optional(f, "micronutrients", nutrientShares(check, "micronutrient")),
      density: optional(f, "density", decimalOf(6, 2)),
      densityUnit,
    });
  };

const application =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): FertiliserApplication | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "productName",
      "sewageSludge",
      "type",
      "typeLabel",
      "method",
      "methodLabel",
      "dose",
      "unit",
      "unitLabel",
      "serviceCompany",
    ]);
    if (f === undefined) {
      return undefined;
    }
    // Annex III, Part I, C.c, f and j.
    const type = coded(f, "type", intOf(9), "both");
    check("fertilisationType", type.code, [...path, "type"]);
    const method = coded(f, "method", intOf(99), "both");
    check("fertiliserApplicationMethod", method.code, [...path, "method"]);
    const unit = coded(f, "unit", intOf(99), "both");
    check("unit", unit.code, [...path, "unit"]);
    return build<FertiliserApplication>({
      productName: optional(f, "productName", textOf(250)),
      // Annex III, Part I, C.i asks only for the metals in sludge.
      sewageSludge: requiredFor(f, "sewageSludge", bool, "cue-3.11.4"),
      type: type.code,
      typeLabel: type.label,
      method: method.code,
      methodLabel: method.label,
      dose: required(f, "dose", decimalOf(8, 2)),
      unit: unit.code,
      unitLabel: unit.label,
      serviceCompany: optional(f, "serviceCompany", textOf(50)),
    });
  };

const fertigation =
  (check: Check) =>
  (ctx: Context, value: unknown, path: Path): Fertigation | undefined => {
    const f = fieldsOf(ctx, value, path, [
      "irrigationSystem",
      "irrigationSystemLabel",
      "quantity",
      "dose",
      "unit",
      "unitLabel",
      "waterOrigins",
      "meter",
      "nitrogenDose",
      "nitrogenUnit",
      "nitrogenUnitLabel",
      "phosphorusDose",
      "phosphorusUnit",
      "phosphorusUnitLabel",
      "energyType",
    ]);
    if (f === undefined) {
      return undefined;
    }
    // Annex III, Part I, C.l asks for the water, nitric nitrogen and
    // phosphorus only where article 17 applies, which the record can't tell:
    // the CUE requires them, and the Annex III target takes each unit where
    // its value is given.
    const water = countGiven(f, ["quantity", "dose"]) > 0;
    if (!water && ctx.target === "cue-3.11.4") {
      ctx.report(
        "AT_LEAST_ONE",
        path,
        `${TARGET_NAMES[ctx.target]} requires the water's quantity or dose.`,
        ctx.target,
      );
    }
    // Annex III, Part I, C.f.
    const irrigationSystem = coded(f, "irrigationSystem", intOf(9), "both");
    check("irrigationSystem", irrigationSystem.code, [...path, "irrigationSystem"]);
    const units = (
      [
        ["unit", water],
        ["nitrogenUnit", f.values.has("nitrogenDose")],
        ["phosphorusUnit", f.values.has("phosphorusDose")],
      ] as const
    ).map(([name, given]) => {
      const unit = coded(f, name, intOf(99), given ? "both" : "cue");
      check("unit", unit.code, [...path, name]);
      return unit;
    });
    const waterOrigins = optional(
      f,
      "waterOrigins",
      codeListOf(9, MAX_ITEMS, (code, codePath) => check("waterOrigin", code, codePath)),
    );
    const energyType = optional(f, "energyType", intOf(99));
    check("energyType", energyType, [...path, "energyType"]);
    return build<Fertigation>({
      irrigationSystem: irrigationSystem.code,
      irrigationSystemLabel: irrigationSystem.label,
      quantity: optional(f, "quantity", decimalOf(8, 2)),
      dose: optional(f, "dose", decimalOf(8, 2)),
      unit: units[0]?.code,
      unitLabel: units[0]?.label,
      waterOrigins,
      meter: optional(f, "meter", textOf(14)),
      nitrogenDose: requiredFor(f, "nitrogenDose", decimalOf(3, 2), "cue-3.11.4"),
      nitrogenUnit: units[1]?.code,
      nitrogenUnitLabel: units[1]?.label,
      phosphorusDose: requiredFor(f, "phosphorusDose", decimalOf(3, 2), "cue-3.11.4"),
      phosphorusUnit: units[2]?.code,
      phosphorusUnitLabel: units[2]?.label,
      energyType,
    });
  };

function fertilisation(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Fertilisation | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "sustainableInputManagement",
    "goodPractices",
    "material",
    "application",
    "equipment",
    "irrigationGoodPractices",
    "fertigation",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const goodPractices = optional(
      f,
      "goodPractices",
      codeListOf(99, MAX_ITEMS, (code, codePath) =>
        check("fertiliserGoodPractice", code, codePath),
      ),
    );
    const irrigationGoodPractices = optional(
      f,
      "irrigationGoodPractices",
      codeListOf(9, MAX_ITEMS, (code, codePath) => check("irrigationGoodPractice", code, codePath)),
    );
    return build<Fertilisation>({
      id,
      deleted,
      start,
      end,
      sustainableInputManagement: optional(f, "sustainableInputManagement", bool),
      goodPractices,
      // Annex III, Part I, C.c, d, f and j.
      material: requiredFor(f, "material", material(check), "annex-iii"),
      application: requiredFor(f, "application", application(check), "annex-iii"),
      equipment: optional(f, "equipment", fertiliserEquipment(check)),
      irrigationGoodPractices,
      fertigation: optional(f, "fertigation", fertigation(check)),
      dgcs: dgcList(f, dgcWithTreatedArea),
    });
  });
}

function fertilisationPlan(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): FertilisationPlan | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "nitrogenNeed",
    "phosphorusNeed",
    "potassiumNeed",
    "yieldTarget",
    "previousCrop",
    "previousCropLabel",
    "toolUsed",
    "generatedOn",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const generatedOn = required(f, "generatedOn", date);
    const previousCrop = coded(f, "previousCrop", intOf(9999), "cue");
    checker(ctx, catalogues, generatedOn)("crop", previousCrop.code, [...path, "previousCrop"]);
    return build<FertilisationPlan>({
      id,
      deleted,
      nitrogenNeed: required(f, "nitrogenNeed", decimalOf(8, 2)),
      phosphorusNeed: required(f, "phosphorusNeed", decimalOf(8, 2)),
      potassiumNeed: required(f, "potassiumNeed", decimalOf(8, 2)),
      yieldTarget: required(f, "yieldTarget", decimalOf(8, 2)),
      previousCrop: previousCrop.code,
      previousCropLabel: previousCrop.label,
      toolUsed: required(f, "toolUsed", bool),
      generatedOn,
      dgcs: dgcList(f, dgcReference),
    });
  });
}

function irrigation(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Irrigation | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "start",
    "end",
    "system",
    "systemLabel",
    "quantity",
    "unit",
    "unitLabel",
    "waterOrigins",
    "energyType",
    "meter",
    "goodPractices",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const { start, end } = activityDates(f);
    const check = checker(ctx, catalogues, start);
    const system = coded(f, "system", intOf(99), "cue");
    check("irrigationSystem", system.code, [...path, "system"]);
    // Annex III, Part I, C.l: the water applied.
    const unit = coded(f, "unit", intOf(99), "both");
    check("unit", unit.code, [...path, "unit"]);
    const waterOrigins = optional(
      f,
      "waterOrigins",
      codeListOf(9, MAX_ITEMS, (code, codePath) => check("waterOrigin", code, codePath)),
    );
    const energyType = optional(f, "energyType", intOf(99));
    check("energyType", energyType, [...path, "energyType"]);
    const goodPractices = optional(
      f,
      "goodPractices",
      codeListOf(9, MAX_ITEMS, (code, codePath) => check("irrigationGoodPractice", code, codePath)),
    );
    return build<Irrigation>({
      id,
      deleted,
      start,
      end,
      system: system.code,
      systemLabel: system.label,
      quantity: required(f, "quantity", decimalOf(6, 2)),
      unit: unit.code,
      unitLabel: unit.label,
      waterOrigins,
      energyType,
      meter: optional(f, "meter", textOf(14)),
      goodPractices,
      dgcs: dgcList(f, dgcWithArea),
    });
  });
}

function parcel(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Parcel | undefined {
  const f = fieldsOf(ctx, value, path, [
    "number",
    "sigpac",
    "area",
    "sigpacUse",
    "landUse",
    "crop",
    "cropLabel",
    "variety",
    "varietyLabel",
    "irrigated",
    "irrigationSystem",
    "irrigationSystemLabel",
    "protectedCultivation",
    "protectionType",
    "certification",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const check = checker(ctx, catalogues, undefined);
  const irrigated = required(f, "irrigated", bool);
  if (
    irrigated === false &&
    (f.values.has("irrigationSystem") || f.values.has("irrigationSystemLabel"))
  ) {
    ctx.report(
      "CONFLICT",
      [...path, "irrigationSystem"],
      "A dryland parcel has no irrigation system.",
    );
  }
  const protectedCultivation = required(f, "protectedCultivation", bool);
  if (protectedCultivation === false && f.values.has("protectionType")) {
    ctx.report(
      "CONFLICT",
      [...path, "protectionType"],
      "An open-air parcel has no protection type.",
    );
  }
  const sigpacUse = required(f, "sigpacUse", textOf(2, /^[A-Z]{2}$/));
  check("sigpacUse", sigpacUse, [...path, "sigpacUse"]);
  const crop = coded(f, "crop", intOf(9999), "none");
  check("crop", crop.code, [...path, "crop"]);
  const variety = coded(f, "variety", intOf(9999), "none");
  check("variety", variety.code, [...path, "variety"]);
  const irrigationSystem = coded(f, "irrigationSystem", intOf(99), "none");
  check("irrigationSystem", irrigationSystem.code, [...path, "irrigationSystem"]);
  return build<Parcel>({
    number: required(f, "number", intOf(99_999, 1)),
    sigpac: required(f, "sigpac", sigpac),
    area: required(f, "area", decimalOf(6, 4)),
    sigpacUse,
    landUse: required(f, "landUse", oneOf(["crop", "pasture", "forestry"])),
    crop: crop.code,
    cropLabel: crop.label,
    variety: variety.code,
    varietyLabel: variety.label,
    irrigated,
    irrigationSystem: irrigationSystem.code,
    irrigationSystemLabel: irrigationSystem.label,
    protectedCultivation,
    protectionType: optional(f, "protectionType", textOf(100)),
    certification: optional(f, "certification", textOf(150)),
  });
}

const heavyMetals = (ctx: Context, value: unknown, path: Path): SoilHeavyMetals | undefined => {
  const names = ["cadmium", "copper", "nickel", "lead", "zinc", "mercury", "chromium"] as const;
  const f = fieldsOf(ctx, value, path, names);
  return f === undefined
    ? undefined
    : build<SoilHeavyMetals>(
        Object.fromEntries(names.map((name) => [name, optional(f, name, decimalOf(5, 3))])),
      );
};

const SOIL_PARAMETERS = [
  "ph",
  "organicMatter",
  "phosphorus",
  "potassium",
  "nitrogen",
  "sand",
  "silt",
  "clay",
  "conductivity",
] as const;

function soilAnalysis(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): SoilAnalysis | undefined {
  const f = fieldsOf(ctx, value, path, [
    "id",
    "deleted",
    "source",
    "date",
    "material",
    "laboratory",
    "laboratoryNif",
    "reportNumber",
    "analysisTypes",
    "substances",
    ...SOIL_PARAMETERS,
    "heavyMetals",
    "dgcs",
  ]);
  if (f === undefined) {
    return undefined;
  }
  const { id, deleted } = activityHeader(f);
  return ctx.withRecord(id, () => {
    const analysed = required(f, "date", date);
    const check = checker(ctx, catalogues, analysed);
    const material = optional(f, "material", intOf(9));
    check("analysedMaterial", material, [...path, "material"]);
    const parameters = Object.fromEntries(
      SOIL_PARAMETERS.map((name) => [
        name,
        optional(f, name, name === "ph" ? decimalOf(2, 2) : decimalOf(3, 2)),
      ]),
    );
    return build<SoilAnalysis>({
      id,
      deleted,
      source: required(f, "source", oneOf(["laboratory", "map"])),
      date: analysed,
      material,
      laboratory: optional(f, "laboratory", textOf(150)),
      laboratoryNif: optional(f, "laboratoryNif", nif),
      reportNumber: optional(f, "reportNumber", textOf(50)),
      analysisTypes: optional(
        f,
        "analysisTypes",
        codeListOf(9, MAX_ITEMS, (code, codePath) => check("analysisType", code, codePath)),
      ),
      substances: optional(
        f,
        "substances",
        codeListOf(9999, MAX_ITEMS, (code, codePath) => check("analysedSubstance", code, codePath)),
      ),
      ...parameters,
      heavyMetals: optional(f, "heavyMetals", heavyMetals),
      dgcs: optional(f, "dgcs", dgcItems(0, dgcReference)),
    });
  });
}

/** Reads a whole logbook. */
export function readLogbook(
  ctx: Context,
  catalogues: Catalogues,
  value: unknown,
  path: Path,
): Logbook | undefined {
  const f = fieldsOf(ctx, value, path, [
    "holding",
    "cropDelimitations",
    "treatments",
    "fertilisations",
    "fertilisationPlans",
    "irrigations",
    "parcels",
    "soilAnalyses",
    "cropChanges",
    "sowings",
    "harvests",
    "fieldOperations",
    "preventiveMeasures",
    "treatedSeedUses",
    "postHarvestTreatments",
    "premisesTreatments",
    "soilCovers",
    "grazings",
    "sales",
    "energyUses",
  ]);
  if (f === undefined) {
    return undefined;
  }
  // Reads one kind of record, reporting each identifier used twice. An
  // activity's issues, its duplicate included, carry its identifier.
  const records = <T>(
    name: string,
    read: (c: Context, cat: Catalogues, v: unknown, p: Path) => T | undefined,
    idField: "id" | "code" | "number",
  ): readonly T[] | undefined => {
    const seen = new Set<unknown>();
    return optional(
      f,
      name,
      listOf(
        (c, v, p) =>
          c.withRecord(idField === "id" ? peekId(v) : undefined, () => {
            const record = read(c, catalogues, v, p);
            const id =
              record === undefined ? undefined : (record as Record<string, unknown>)[idField];
            if (id !== undefined && seen.has(id)) {
              c.report(
                "DUPLICATE_ID",
                [...p, idField],
                "Another record of this kind has the same identifier.",
              );
            }
            seen.add(id);
            return record;
          }),
        0,
        MAX_RECORDS,
      ),
    );
  };
  const holdingValue = required(f, "holding", (c, v, p) => holding(c, catalogues, v, p));
  // Annex III, Part I, A.2: the list of the holding's parcels.
  if (ctx.target === "annex-iii") {
    const parcels = f.values.get("parcels");
    if (parcels === undefined || (Array.isArray(parcels) && parcels.length === 0)) {
      ctx.report(
        parcels === undefined ? "REQUIRED" : "AT_LEAST_ONE",
        [...path, "parcels"],
        "RD 1311/2012, Annex III, Part I requires the holding's parcels.",
        "annex-iii",
      );
    }
  }
  return build<Logbook>({
    holding: holdingValue,
    cropDelimitations: records("cropDelimitations", cropDelimitation, "code"),
    treatments: records("treatments", treatment, "id"),
    fertilisations: records("fertilisations", fertilisation, "id"),
    fertilisationPlans: records("fertilisationPlans", fertilisationPlan, "id"),
    irrigations: records("irrigations", irrigation, "id"),
    parcels: records("parcels", parcel, "number"),
    soilAnalyses: records("soilAnalyses", soilAnalysis, "id"),
    cropChanges: optional(f, "cropChanges", cropChanges(catalogues)),
    sowings: records("sowings", sowing, "id"),
    harvests: records("harvests", harvest, "id"),
    fieldOperations: records("fieldOperations", fieldOperation, "id"),
    // The measures are the holding's, with no date of their own to check a
    // retired code against.
    preventiveMeasures: optional(
      f,
      "preventiveMeasures",
      codeListOf(99, MAX_ITEMS, (code, codePath) =>
        checkCode(ctx, catalogues, "preventiveMeasure", code, codePath, undefined),
      ),
    ),
    treatedSeedUses: records("treatedSeedUses", treatedSeedUse, "id"),
    postHarvestTreatments: records("postHarvestTreatments", postHarvestTreatment, "id"),
    premisesTreatments: records("premisesTreatments", premisesTreatment, "id"),
    soilCovers: records("soilCovers", soilCover, "id"),
    grazings: records("grazings", grazing, "id"),
    sales: records("sales", sale, "id"),
    energyUses: records("energyUses", energyUse, "id"),
  });
}
