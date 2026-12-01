import { describe, expect, it } from "vitest";
import { copy, fullLogbook, sparseLogbook } from "../../test/fixtures.ts";
import type { Issue } from "../issues.ts";
import { validateLogbook } from "../validate.ts";

type Records = Array<Record<string, unknown>>;
type Mutable = {
  preventiveMeasures: unknown[];
  treatedSeedUses: Records;
  postHarvestTreatments: Records;
  premisesTreatments: Records;
};

const full = (): Mutable => copy(fullLogbook) as unknown as Mutable;
const sparse = (): Mutable => copy(sparseLogbook) as unknown as Mutable;

/** The issues for an input, as `CODE at a.b.0`. */
const issues = (input: unknown, options?: Parameters<typeof validateLogbook>[1]): string[] =>
  validateLogbook(input, options).issues.map(
    (issue: Issue) => `${issue.code} at ${issue.path.join(".")}`,
  );

/** A list field of a record. */
const list = (record: Record<string, unknown> | undefined, field: string): Records =>
  (record as Record<string, unknown>)[field] as Records;

describe("preventive and cultural measures", () => {
  it("are codes, each given once", () => {
    const input = full();
    input.preventiveMeasures = [1, 1, 100, "2"];
    expect(issues(input)).toEqual([
      "DUPLICATE_ITEM at preventiveMeasures.1",
      "OUT_OF_RANGE at preventiveMeasures.2",
      "INVALID_TYPE at preventiveMeasures.3",
    ]);
  });

  it("are checked against the catalogue supplied, whatever its retirement dates", () => {
    const catalogues = { preventiveMeasure: [{ code: 1, retiredOn: "2020-01-01" }] };
    const input = { holding: fullLogbook.holding, preventiveMeasures: [1, 2] };
    expect(issues(input, { catalogues })).toEqual(["UNKNOWN_CODE at preventiveMeasures.1"]);
  });
});

describe("uses of treated seed", () => {
  it("need the treatment, the date, the crop and the quantity", () => {
    const input = sparse();
    input.treatedSeedUses[0] = { id: 40 };
    const result = validateLogbook(input);
    expect(
      result.issues.map((issue) => [issue.code, issue.path.join("."), issue.recordId]),
    ).toEqual([
      ["REQUIRED", "treatedSeedUses.0.date", 40],
      ["REQUIRED", "treatedSeedUses.0.treatment", 40],
      ["REQUIRED", "treatedSeedUses.0.crop", 40],
      ["REQUIRED", "treatedSeedUses.0.quantity", 40],
    ]);
  });

  it("leave the efficacy and the products optional, and a product's trade name too", () => {
    const input = full();
    delete input.treatedSeedUses[0]!["efficacy"];
    delete input.treatedSeedUses[0]!["products"];
    expect(issues(input)).toEqual([]);
  });

  it("need each product's type, quantity and unit, and take no dose", () => {
    const input = full();
    input.treatedSeedUses[0]!["products"] = [{ dose: 1 }];
    expect(issues(input)).toEqual([
      "UNKNOWN_FIELD at treatedSeedUses.0.products.0.dose",
      "REQUIRED at treatedSeedUses.0.products.0.type",
      "REQUIRED at treatedSeedUses.0.products.0.unit",
      "REQUIRED at treatedSeedUses.0.products.0.quantity",
    ]);
  });

  it("bound the lot, the quantity and the notes", () => {
    const input = full();
    Object.assign(input.treatedSeedUses[0]!, {
      lot: "x".repeat(11),
      quantity: 1_000_000,
      notes: "x".repeat(151),
      treatment: 10,
    });
    expect(issues(input)).toEqual([
      "OUT_OF_RANGE at treatedSeedUses.0.treatment",
      "INVALID_LENGTH at treatedSeedUses.0.lot",
      "OUT_OF_RANGE at treatedSeedUses.0.quantity",
      "INVALID_LENGTH at treatedSeedUses.0.notes",
    ]);
  });

  it("check their codes on the day of the use", () => {
    const catalogues = {
      seedTreatment: [{ code: 1 }],
      crop: [{ code: 10, retiredOn: "2026-10-18" }],
      productType: [{ code: 1 }],
      exceptionalAuthorisation: [],
      unit: [{ code: 7 }],
      efficacy: [],
    };
    const input = { holding: fullLogbook.holding, treatedSeedUses: fullLogbook.treatedSeedUses };
    expect(issues(input, { catalogues })).toEqual([
      "UNKNOWN_CODE at treatedSeedUses.0.treatment",
      "RETIRED_CODE at treatedSeedUses.0.crop",
      "UNKNOWN_CODE at treatedSeedUses.0.products.1.type",
      "UNKNOWN_CODE at treatedSeedUses.0.products.1.activeSubstance",
      "UNKNOWN_CODE at treatedSeedUses.0.products.1.unit",
      "UNKNOWN_CODE at treatedSeedUses.0.efficacy",
    ]);
  });
});

describe("post-harvest treatments", () => {
  it("need everything a treatment needs, but for the land", () => {
    const input = sparse();
    input.postHarvestTreatments[0] = { id: 41 };
    expect(issues(input)).toEqual([
      "REQUIRED at postHarvestTreatments.0.date",
      "REQUIRED at postHarvestTreatments.0.product",
      "REQUIRED at postHarvestTreatments.0.quantity",
      "REQUIRED at postHarvestTreatments.0.targets",
      "REQUIRED at postHarvestTreatments.0.justifications",
      "REQUIRED at postHarvestTreatments.0.products",
      "REQUIRED at postHarvestTreatments.0.applicators",
      "REQUIRED at postHarvestTreatments.0.efficacy",
    ]);
  });

  it("need at least one target, justification, product and applicator", () => {
    const input = full();
    Object.assign(input.postHarvestTreatments[0]!, {
      targets: {},
      justifications: [],
      products: [],
      applicators: [],
    });
    expect(issues(input)).toEqual([
      "AT_LEAST_ONE at postHarvestTreatments.0.targets",
      "AT_LEAST_ONE at postHarvestTreatments.0.justifications",
      "AT_LEAST_ONE at postHarvestTreatments.0.products",
      "AT_LEAST_ONE at postHarvestTreatments.0.applicators",
    ]);
  });

  it("target diseases, pests and regulators, and no weeds", () => {
    const input = full();
    input.postHarvestTreatments[0]!["targets"] = { weeds: [13], regulators: [14] };
    expect(issues(input)).toEqual(["UNKNOWN_FIELD at postHarvestTreatments.0.targets.weeds"]);
  });

  it("need each product's trade name and quantity, and take no dose", () => {
    const input = full();
    input.postHarvestTreatments[0]!["products"] = [{ type: 1, dose: 1, unit: 7 }];
    expect(issues(input)).toEqual([
      "UNKNOWN_FIELD at postHarvestTreatments.0.products.0.dose",
      "REQUIRED at postHarvestTreatments.0.products.0.tradeName",
      "REQUIRED at postHarvestTreatments.0.products.0.quantity",
    ]);
  });

  it("identify the equipment by exactly one registration, and take no field of a sprayer", () => {
    const input = full();
    const applicators = list(input.postHarvestTreatments[0], "applicators");
    applicators[0]!["equipment"] = { roma: "ROMA-000001", reganip: "REG-000001" };
    applicators[1]!["equipment"] = { own: true };
    applicators[2] = { equipment: { reganip: "REG-000001", manual: false } };
    expect(issues(input)).toEqual([
      "EXACTLY_ONE at postHarvestTreatments.0.applicators.0.equipment",
      "EXACTLY_ONE at postHarvestTreatments.0.applicators.1.equipment",
      "REQUIRED at postHarvestTreatments.0.applicators.2.ropo",
      "UNKNOWN_FIELD at postHarvestTreatments.0.applicators.2.equipment.manual",
    ]);
  });

  it("check their codes on the day of the treatment", () => {
    const catalogues = {
      plantProduct: [{ code: 30, retiredOn: "2027-07-20" }],
      disease: [{ code: 11, retiredOn: "2027-07-21" }],
      pest: [],
      growthRegulator: [],
      justification: [],
      efficacy: [],
    };
    const input = {
      holding: fullLogbook.holding,
      postHarvestTreatments: fullLogbook.postHarvestTreatments,
    };
    expect(issues(input, { catalogues })).toEqual([
      "RETIRED_CODE at postHarvestTreatments.0.product",
      "UNKNOWN_CODE at postHarvestTreatments.0.targets.pests.0",
      "UNKNOWN_CODE at postHarvestTreatments.0.targets.regulators.0",
      "UNKNOWN_CODE at postHarvestTreatments.0.justifications.0",
      "UNKNOWN_CODE at postHarvestTreatments.0.efficacy",
    ]);
  });
});

describe("treatments of buildings", () => {
  it("need a building, the date and everything a treatment needs", () => {
    const input = sparse();
    input.premisesTreatments[0] = { id: 42, buildings: [] };
    expect(issues(input)).toEqual([
      "REQUIRED at premisesTreatments.0.date",
      "AT_LEAST_ONE at premisesTreatments.0.buildings",
      "REQUIRED at premisesTreatments.0.targets",
      "REQUIRED at premisesTreatments.0.justifications",
      "REQUIRED at premisesTreatments.0.products",
      "REQUIRED at premisesTreatments.0.applicators",
      "REQUIRED at premisesTreatments.0.efficacy",
    ]);
  });

  it("identify each building, and bound the volume treated", () => {
    const input = full();
    input.premisesTreatments[0]!["buildings"] = [
      { volume: 1_000_000 },
      { building: 10_000_000_000, unit: 100 },
    ];
    expect(issues(input)).toEqual([
      "REQUIRED at premisesTreatments.0.buildings.0.building",
      "OUT_OF_RANGE at premisesTreatments.0.buildings.0.volume",
      "OUT_OF_RANGE at premisesTreatments.0.buildings.1.unit",
      "OUT_OF_RANGE at premisesTreatments.0.buildings.1.building",
    ]);
  });

  it("target diseases and pests only, and give each product a dose or a quantity", () => {
    const input = full();
    input.premisesTreatments[0]!["targets"] = { regulators: [14], pests: [12] };
    const products = list(input.premisesTreatments[0], "products");
    products[0]!["quantity"] = 1;
    delete products[1]!["quantity"];
    expect(issues(input)).toEqual([
      "UNKNOWN_FIELD at premisesTreatments.0.targets.regulators",
      "EXACTLY_ONE at premisesTreatments.0.products.0",
      "EXACTLY_ONE at premisesTreatments.0.products.1",
    ]);
  });

  it("check their codes on the day of the treatment", () => {
    const catalogues = { unit: [{ code: 5, retiredOn: "2027-06-15" }, { code: 7 }], pest: [] };
    const input = {
      holding: fullLogbook.holding,
      premisesTreatments: fullLogbook.premisesTreatments,
    };
    expect(issues(input, { catalogues })).toEqual([
      "RETIRED_CODE at premisesTreatments.0.buildings.0.unit",
      "UNKNOWN_CODE at premisesTreatments.0.targets.pests.0",
      "UNKNOWN_CODE at premisesTreatments.0.products.1.unit",
    ]);
  });
});

describe("identifiers of treatments away from the land", () => {
  it("are unique within each kind of record", () => {
    const input = full();
    for (const kind of [
      "treatedSeedUses",
      "postHarvestTreatments",
      "premisesTreatments",
    ] as const) {
      input[kind].push(copy(input[kind][0]!));
    }
    expect(issues(input)).toEqual([
      "DUPLICATE_ID at treatedSeedUses.1.id",
      "DUPLICATE_ID at postHarvestTreatments.1.id",
      "DUPLICATE_ID at premisesTreatments.1.id",
    ]);
  });
});
