import { describe, expect, it } from "vitest";
import { copy, fullLogbook, sparseLogbook } from "../../test/fixtures.ts";
import type { Issue } from "../issues.ts";
import { validateLogbook } from "../validate.ts";

type Records = Array<Record<string, unknown>>;
type Mutable = Record<
  | "cropChanges"
  | "sowings"
  | "harvests"
  | "fieldOperations"
  | "soilCovers"
  | "grazings"
  | "sales"
  | "energyUses",
  Records
>;

const full = (): Mutable => copy(fullLogbook) as unknown as Mutable;
const sparse = (): Mutable => copy(sparseLogbook) as unknown as Mutable;

/** The issues for an input, as `CODE at a.b.0`. */
const issues = (input: unknown, options?: Parameters<typeof validateLogbook>[1]): string[] =>
  validateLogbook(input, options).issues.map(
    (issue: Issue) => `${issue.code} at ${issue.path.join(".")}`,
  );

/** The first item of a list field of a record. */
const first = (record: Record<string, unknown> | undefined, field: string) => {
  const list = (record as Record<string, unknown>)[field] as Records;
  return list[0] as Record<string, unknown>;
};

describe("changes of crop", () => {
  it("refer to one crop delimitation, the register's or a declared one", () => {
    const input = full();
    input.cropChanges[0]!["declaredDgc"] = "1";
    delete input.cropChanges[1]!["declaredDgc"];
    expect(issues(input)).toEqual(["EXACTLY_ONE at cropChanges.0", "EXACTLY_ONE at cropChanges.1"]);
  });

  it("need their start, crop, variety and systems", () => {
    const input = sparse();
    input.cropChanges[0] = { dgc: "5" };
    expect(issues(input)).toEqual([
      "REQUIRED at cropChanges.0.from",
      "REQUIRED at cropChanges.0.crop",
      "REQUIRED at cropChanges.0.variety",
      "REQUIRED at cropChanges.0.croppingSystem",
      "REQUIRED at cropChanges.0.irrigated",
    ]);
  });

  it("can't end before they start", () => {
    const input = full();
    input.cropChanges[0]!["to"] = "2027-09-30";
    expect(issues(input)).toEqual(["DATE_ORDER at cropChanges.0.to"]);
  });

  it("report the same change given twice, and accept another change of the same delimitation", () => {
    const input = full();
    input.cropChanges.push(copy(input.cropChanges[1]!));
    expect(issues(input)).toEqual(["DUPLICATE_ITEM at cropChanges.2"]);
    input.cropChanges[2]!["from"] = "2028-10-01";
    expect(issues(input)).toEqual([]);
  });

  it("check their codes on the day the change starts", () => {
    const catalogues = {
      crop: [{ code: 10, retiredOn: "2027-10-01" }],
      variety: [{ code: 101 }],
      croppingSystem: [{ code: 1 }],
    };
    const input = { holding: fullLogbook.holding, cropChanges: fullLogbook.cropChanges };
    expect(issues(input, { catalogues })).toEqual([
      "RETIRED_CODE at cropChanges.0.crop",
      "UNKNOWN_CODE at cropChanges.0.croppingSystem",
      "RETIRED_CODE at cropChanges.1.crop",
      "UNKNOWN_CODE at cropChanges.1.croppingSystem",
    ]);
  });

  it("are a list", () => {
    expect(issues({ ...sparse(), cropChanges: {} })).toEqual(["INVALID_TYPE at cropChanges"]);
  });
});

describe("sowings and plantings", () => {
  it("are one or the other", () => {
    const input = full();
    input.sowings[0]!["kind"] = "transplanting";
    expect(issues(input)).toEqual(["INVALID_FORMAT at sowings.0.kind"]);
  });

  it("need a planting's frame or its density", () => {
    const input = full();
    delete input.sowings[1]!["plantingFrame"];
    expect(issues(input)).toEqual([]);
    delete input.sowings[1]!["plantingDensity"];
    expect(issues(input)).toEqual(["AT_LEAST_ONE at sowings.1"]);
    input.sowings[1]!["kind"] = "sowing";
    expect(issues(input)).toEqual([]);
  });

  it("need the date material was acquired, and none for the holding's own", () => {
    const input = sparse();
    delete input.sowings[0]!["acquiredOn"];
    expect(issues(input)).toEqual(["REQUIRED at sowings.0.acquiredOn"]);
    input.sowings[0]!["materialAcquired"] = false;
    expect(issues(input)).toEqual([]);
  });

  it("need their kind, dates, material flags and a crop delimitation", () => {
    const input = sparse();
    input.sowings[0] = { id: 18 };
    const result = validateLogbook(input);
    expect(
      result.issues.map((issue) => [issue.code, issue.path.join("."), issue.recordId]),
    ).toEqual([
      ["REQUIRED", "sowings.0.start", 18],
      ["REQUIRED", "sowings.0.end", 18],
      ["REQUIRED", "sowings.0.kind", 18],
      ["REQUIRED", "sowings.0.materialAcquired", 18],
      ["REQUIRED", "sowings.0.materialTreated", 18],
      ["REQUIRED", "sowings.0.dgcs", 18],
    ]);
  });

  it("bound their amounts and text", () => {
    const input = full();
    Object.assign(input.sowings[0]!, {
      seedDose: 1_000_000,
      quantity: 1.234,
      beetUnits: -1,
      lot: "x".repeat(51),
      floodingDate: "2026-02-30",
    });
    Object.assign(input.sowings[1]!, {
      plantingFrame: "x".repeat(21),
      plantingDensity: 10_000_000,
    });
    expect(issues(input)).toEqual([
      "OUT_OF_RANGE at sowings.0.seedDose",
      "INVALID_DATE at sowings.0.floodingDate",
      "INVALID_LENGTH at sowings.0.lot",
      "TOO_MANY_DECIMALS at sowings.0.quantity",
      "OUT_OF_RANGE at sowings.0.beetUnits",
      "INVALID_LENGTH at sowings.1.plantingFrame",
      "OUT_OF_RANGE at sowings.1.plantingDensity",
    ]);
    input.sowings[1]!["plantingDensity"] = 9_999_999.99;
    expect(issues(input)).not.toContain("OUT_OF_RANGE at sowings.1.plantingDensity");
  });

  it("can't end before they start", () => {
    const input = full();
    input.sowings[0]!["end"] = "2026-10-19";
    expect(issues(input)).toEqual(["DATE_ORDER at sowings.0.end"]);
  });
});

describe("machinery", () => {
  it("gives every field of a machine", () => {
    const input = full();
    input.sowings[0]!["machinery"] = [{}];
    expect(issues(input)).toEqual([
      "REQUIRED at sowings.0.machinery.0.machineryTypeUne",
      "REQUIRED at sowings.0.machinery.0.powerUnit",
      "REQUIRED at sowings.0.machinery.0.energyType",
      "REQUIRED at sowings.0.machinery.0.power",
      "REQUIRED at sowings.0.machinery.0.repetitions",
      "REQUIRED at sowings.0.machinery.0.duration",
    ]);
  });

  it("bounds a machine's fields, and takes a duration with decimals", () => {
    const input = full();
    Object.assign(first(input.harvests[0], "machinery"), {
      machineryTypeUne: "x".repeat(13),
      power: 1_000_000,
      repetitions: 1000,
      duration: 0.75,
    });
    expect(issues(input)).toEqual([
      "INVALID_LENGTH at harvests.0.machinery.0.machineryTypeUne",
      "OUT_OF_RANGE at harvests.0.machinery.0.power",
      "OUT_OF_RANGE at harvests.0.machinery.0.repetitions",
    ]);
  });

  it("checks a machine's codes on the day the activity starts", () => {
    const catalogues = {
      machineryTypeUne: [{ code: "UNE-09" }],
      unit: [{ code: 9, retiredOn: "2026-10-05" }],
      energyType: [{ code: 2 }],
    };
    const input = { holding: fullLogbook.holding, fieldOperations: fullLogbook.fieldOperations };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at fieldOperations.0.machinery.0.machineryTypeUne",
      "RETIRED_CODE at fieldOperations.0.machinery.0.powerUnit",
      "UNKNOWN_CODE at fieldOperations.0.machinery.0.energyType",
    ]);
  });
});

describe("harvests and mowings", () => {
  it("are one or the other", () => {
    const input = full();
    input.harvests[0]!["kind"] = "gleaning";
    expect(issues(input)).toEqual(["INVALID_FORMAT at harvests.0.kind"]);
  });

  it("need their kind, dates, a crop delimitation and what was obtained", () => {
    const input = sparse();
    input.harvests[0] = { id: 16 };
    expect(issues(input)).toEqual([
      "REQUIRED at harvests.0.start",
      "REQUIRED at harvests.0.end",
      "REQUIRED at harvests.0.kind",
      "REQUIRED at harvests.0.dgcs",
      "REQUIRED at harvests.0.seedsObtained",
      "REQUIRED at harvests.0.plantsObtained",
      "REQUIRED at harvests.0.leftUnharvested",
      "REQUIRED at harvests.0.residuesLeftOnSoil",
    ]);
  });

  it("hold each purpose, destination and cover once", () => {
    const input = full();
    Object.assign(input.harvests[0]!, { purposes: [1, 1], residueDestinations: [2, 100] });
    first(input.harvests[0], "dgcs")["covers"] = [2, 2];
    expect(issues(input)).toEqual([
      "DUPLICATE_ITEM at harvests.0.dgcs.0.covers.1",
      "DUPLICATE_ITEM at harvests.0.purposes.1",
      "OUT_OF_RANGE at harvests.0.residueDestinations.1",
    ]);
  });

  it("check their codes against the catalogues supplied", () => {
    const catalogues = {
      unit: [],
      plantProduct: [],
      coverType: [{ code: 2 }],
      harvestPurpose: [],
      cropResidueDestination: [],
    };
    const input = { holding: fullLogbook.holding, harvests: fullLogbook.harvests };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at harvests.0.unit",
      "UNKNOWN_CODE at harvests.0.dgcs.0.product",
      "UNKNOWN_CODE at harvests.0.dgcs.1.covers.1",
      "UNKNOWN_CODE at harvests.0.purposes.0",
      "UNKNOWN_CODE at harvests.0.residueDestinations.0",
      "UNKNOWN_CODE at harvests.0.machinery.0.powerUnit",
    ]);
  });
});

describe("field operations", () => {
  it("need their dates, type and a crop delimitation", () => {
    const input = sparse();
    input.fieldOperations[0] = { id: 17 };
    expect(issues(input)).toEqual([
      "REQUIRED at fieldOperations.0.start",
      "REQUIRED at fieldOperations.0.end",
      "REQUIRED at fieldOperations.0.type",
      "REQUIRED at fieldOperations.0.dgcs",
    ]);
  });

  it("check the type and the covers against the catalogues supplied", () => {
    const catalogues = { fieldOperationType: [{ code: 1 }], coverType: [] };
    const input = { holding: fullLogbook.holding, fieldOperations: fullLogbook.fieldOperations };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at fieldOperations.0.type",
      "UNKNOWN_CODE at fieldOperations.0.dgcs.0.covers.0",
    ]);
  });

  it("refer to each crop delimitation once", () => {
    const input = full();
    const dgcs = input.fieldOperations[0]!["dgcs"] as Records;
    dgcs.push({ declaredDgc: "9007199254740993", area: 1 });
    expect(issues(input)).toEqual(["DUPLICATE_ITEM at fieldOperations.0.dgcs.2"]);
  });
});

describe("soil covers", () => {
  it("need the date they were established and a crop delimitation", () => {
    const input = sparse();
    input.soilCovers[0] = { id: 43, dgcs: [] };
    expect(issues(input)).toEqual([
      "REQUIRED at soilCovers.0.establishedOn",
      "AT_LEAST_ONE at soilCovers.0.dgcs",
    ]);
  });

  it("bound their widths, and take a crop delimitation without an area", () => {
    const input = full();
    Object.assign(input.soilCovers[0]!, { width: 1_000_000, freeCanopyWidth: 1.234, type: 100 });
    first(input.soilCovers[0], "dgcs")["area"] = 1;
    expect(issues(input)).toEqual([
      "OUT_OF_RANGE at soilCovers.0.type",
      "OUT_OF_RANGE at soilCovers.0.width",
      "TOO_MANY_DECIMALS at soilCovers.0.freeCanopyWidth",
      "UNKNOWN_FIELD at soilCovers.0.dgcs.0.area",
    ]);
  });

  it("check the cover type on the day it was established", () => {
    const catalogues = { coverType: [{ code: 2, retiredOn: "2026-10-01" }] };
    const input = { holding: fullLogbook.holding, soilCovers: fullLogbook.soilCovers };
    expect(issues(input, { catalogues })).toEqual(["RETIRED_CODE at soilCovers.0.type"]);
  });
});

describe("grazings", () => {
  it("need their dates, whose animals grazed and a crop delimitation", () => {
    const input = sparse();
    input.grazings[0] = { id: 44 };
    expect(issues(input)).toEqual([
      "REQUIRED at grazings.0.start",
      "REQUIRED at grazings.0.end",
      "REQUIRED at grazings.0.thirdPartyAnimals",
      "REQUIRED at grazings.0.ownAnimals",
      "REQUIRED at grazings.0.dgcs",
    ]);
  });

  it("are by the holding's animals, by others' or by both, never by none", () => {
    const input = full();
    input.grazings[0]!["thirdPartyAnimals"] = false;
    expect(issues(input)).toEqual(["AT_LEAST_ONE at grazings.0"]);
    input.grazings[0]!["ownAnimals"] = true;
    expect(issues(input)).toEqual([]);
    input.grazings[0]!["thirdPartyAnimals"] = true;
    expect(issues(input)).toEqual([]);
  });

  it("need each herd's farm, count and species", () => {
    const input = full();
    input.grazings[0]!["animals"] = [{}, { rega: "x".repeat(15), count: 1.5, species: 10 }];
    expect(issues(input)).toEqual([
      "REQUIRED at grazings.0.animals.0.species",
      "REQUIRED at grazings.0.animals.0.rega",
      "REQUIRED at grazings.0.animals.0.count",
      "OUT_OF_RANGE at grazings.0.animals.1.species",
      "INVALID_LENGTH at grazings.0.animals.1.rega",
      "INVALID_TYPE at grazings.0.animals.1.count",
    ]);
  });

  it("check the species and the covers against the catalogues supplied", () => {
    const catalogues = { animalSpecies: [], coverType: [{ code: 2 }] };
    const input = { holding: fullLogbook.holding, grazings: fullLogbook.grazings };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at grazings.0.animals.0.species",
      "UNKNOWN_CODE at grazings.0.dgcs.1.covers.0",
    ]);
  });
});

describe("sales", () => {
  it("need their dates, product, quantity and unit", () => {
    const input = sparse();
    input.sales[0] = { id: 45 };
    expect(issues(input)).toEqual([
      "REQUIRED at sales.0.start",
      "REQUIRED at sales.0.end",
      "REQUIRED at sales.0.product",
      "REQUIRED at sales.0.unit",
      "REQUIRED at sales.0.quantity",
    ]);
  });

  it("are of the marketed harvest or direct, and bound their quantity", () => {
    const input = full();
    Object.assign(input.sales[0]!, { kind: "wholesale", quantity: 99_999_999.99 });
    input.sales[1]!["quantity"] = 100_000_000;
    expect(issues(input)).toEqual([
      "INVALID_FORMAT at sales.0.kind",
      "OUT_OF_RANGE at sales.1.quantity",
    ]);
  });

  it("check the product and the unit on the day the sale starts", () => {
    const catalogues = { plantProduct: [{ code: 30, retiredOn: "2027-07-16" }], unit: [] };
    const input = { holding: fullLogbook.holding, sales: fullLogbook.sales };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at sales.0.unit",
      "RETIRED_CODE at sales.1.product",
      "UNKNOWN_CODE at sales.1.unit",
    ]);
  });
});

describe("energy uses", () => {
  it("need only their identifier", () => {
    const input = sparse();
    input.energyUses[0] = {};
    expect(issues(input)).toEqual(["REQUIRED at energyUses.0.id"]);
  });

  it("can't end before they start, and bound their amounts", () => {
    const input = full();
    Object.assign(input.energyUses[0]!, {
      end: "2026-12-31",
      energyType: 1000,
      quantity: 1_000_000,
      unit: 1000,
    });
    expect(issues(input)).toEqual([
      "DATE_ORDER at energyUses.0.end",
      "OUT_OF_RANGE at energyUses.0.energyType",
      "OUT_OF_RANGE at energyUses.0.unit",
      "OUT_OF_RANGE at energyUses.0.quantity",
    ]);
  });

  it("check their codes on the day they start or, without one, end", () => {
    const catalogues = {
      crop: [{ code: 10, retiredOn: "2027-03-01" }],
      energyType: [],
      unit: [{ code: 6 }],
    };
    const use = { ...fullLogbook.energyUses[0], start: undefined };
    const input = { holding: fullLogbook.holding, energyUses: [use, { id: 38, crop: 10 }] };
    expect(issues(input, { catalogues })).toEqual([
      "RETIRED_CODE at energyUses.0.crop",
      "UNKNOWN_CODE at energyUses.0.energyType",
    ]);
  });
});

describe("identifiers", () => {
  it("are unique within each kind of record, and free across kinds", () => {
    const input = full();
    input.sowings[1]!["id"] = 7;
    input.harvests.push({ ...copy(input.harvests[0]!), id: 9 });
    input.fieldOperations.push({ ...copy(input.fieldOperations[0]!), id: 7 });
    expect(issues(input)).toEqual([
      "DUPLICATE_ID at sowings.1.id",
      "DUPLICATE_ID at harvests.1.id",
    ]);
  });
});
