import { describe, expect, expectTypeOf, it } from "vitest";
import { copy, fullLogbook, minimalLogbook, wordedLogbook } from "../test/fixtures.ts";
import { renderCue } from "./cue/render.ts";
import type { Issue, Result } from "./issues.ts";
import type { PrintableLogbook, ValidLogbook } from "./model.ts";
import { renderLogbookCsv } from "./print/csv.ts";
import { renderLogbookHtml } from "./print/html.ts";
import { VALIDATION_TARGETS, type ValidationTarget } from "./targets.ts";
import { type LogbookFor, validateLogbook } from "./validate.ts";

type Json = Record<string, unknown>;

/**
 * A copy of a fixture with each dotted path, such as `treatments.0.notes`,
 * set to its value, or deleted when the value is undefined.
 */
const edited = (fixture: unknown, edits: Readonly<Record<string, unknown>>): unknown => {
  const input = copy(fixture) as Json;
  for (const [path, value] of Object.entries(edits)) {
    const keys = path.split(".");
    const last = keys.pop() as string;
    const node = keys.reduce<Json>((parent, key) => parent[key] as Json, input);
    if (value === undefined) {
      delete node[last];
    } else {
      node[last] = value;
    }
  }
  return input;
};

/** The issues for an input and a target, as `CODE at a.b.0 (target)`. */
const issues = (input: unknown, target?: ValidationTarget): string[] =>
  validateLogbook(input, target === undefined ? {} : { target }).issues.map(
    (issue: Issue) => `${issue.code} at ${issue.path.join(".")} (${issue.target ?? "model"})`,
  );

const printable = (input: unknown): PrintableLogbook => {
  const result = validateLogbook(input, { target: "annex-iii" });
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues));
  }
  return result.value;
};

const printed = (logbook: ValidLogbook | PrintableLogbook, options = {}): string => {
  const result = renderLogbookHtml(logbook, options);
  return result.ok ? result.value.html : "";
};

/** Each value only the CUE needs, which Annex III, Part I doesn't ask for. */
const cueOnly = (applicators: readonly string[]): Readonly<Record<string, undefined>> => ({
  ...Object.fromEntries(applicators.map((path) => [`${path}.equipment.manual`, undefined])),
  "fertilisations.0.application.sewageSludge": undefined,
  "fertilisations.0.fertigation.quantity": undefined,
  "fertilisations.0.fertigation.nitrogenDose": undefined,
  "fertilisations.0.fertigation.phosphorusDose": undefined,
  "treatedSeedUses.0.quantity": undefined,
  "postHarvestTreatments.0.quantity": undefined,
});

describe("validation targets", () => {
  it("lists the CUE target first, as the default", () => {
    expect(VALIDATION_TARGETS).toEqual(["cue-3.11.4", "annex-iii"]);
  });

  it("validates for CUE 3.11.4 by default, as 0.2.0 did", () => {
    expect(validateLogbook(wordedLogbook)).toEqual(
      validateLogbook(wordedLogbook, { target: "cue-3.11.4" }),
    );
    expect(validateLogbook(fullLogbook, {}).ok).toBe(true);
  });

  it("types the result by target", () => {
    const cue = validateLogbook(fullLogbook);
    const annex = validateLogbook(wordedLogbook, { target: "annex-iii" });
    if (cue.ok && annex.ok) {
      expectTypeOf(cue.value).toEqualTypeOf<ValidLogbook>();
      expectTypeOf(annex.value).toEqualTypeOf<PrintableLogbook>();
      // @ts-expect-error: a printable logbook doesn't render as CUE.
      renderCue(annex.value, { version: "3.11.4" });
    }
    const target = "annex-iii" as ValidationTarget;
    expectTypeOf(validateLogbook(fullLogbook, { target })).toEqualTypeOf<
      Result<ValidLogbook | PrintableLogbook>
    >();
    expectTypeOf(validateLogbook(fullLogbook, { catalogues: {} })).toEqualTypeOf<
      Result<ValidLogbook>
    >();
    expectTypeOf<LogbookFor<"annex-iii">>().toEqualTypeOf<PrintableLogbook>();
    expectTypeOf<LogbookFor<"cue-3.11.4">>().toEqualTypeOf<ValidLogbook>();
  });

  it("rejects an unknown target", () => {
    const result = validateLogbook(fullLogbook, {
      target: "cue-9" as unknown as ValidationTarget,
    });
    expect(result.issues).toEqual([
      {
        code: "UNSUPPORTED_VERSION",
        path: ["options", "target"],
        message: 'Expected "cue-3.11.4" or "annex-iii".',
      },
    ]);
  });
});

describe("the annex-iii target", () => {
  it("accepts a logbook with words and register numbers, and no FEGA catalogue code", () => {
    const result = validateLogbook(wordedLogbook, { target: "annex-iii" });
    expect(result.issues).toEqual([]);
    expect(result.ok && Object.isFrozen(result.value)).toBe(true);
  });

  it("accepts a logbook valid for the CUE that also holds what Annex III asks for", () => {
    expect(issues(fullLogbook, "annex-iii")).toEqual([]);
  });

  it("prints the words a record holds where it has no code", async () => {
    const html = printed(printable(wordedLogbook), {
      dgcs: [{ dgc: "7001", label: "Pol. 12, par. 46, rec. 1: melocotonero Catherine" }],
    });
    for (const words of [
      "<title>Cuaderno de explotación ES000000000006</title>",
      "SIGPAC 30:030:0:0:12:45:2: Melocotonero / Catherine",
      "Pulgón verde del melocotonero (MYZUPE)",
      "Insecticida Inventado 10 EC (nº de registro ES-00901)",
      "Dosis: 0,5 l/ha",
      "<td>Buena</td>",
      "Otra medida: Trampeo masivo",
      "50 trampas/ha",
      "Abono inorgánico NPK",
      "N total: 15 %",
      "Fertirrigación: Goteo",
      "200 kg/ha",
      "N nítrico: 1,5 mg/l",
      "30 m³/ha",
      "Melocotón, 2000 kg",
      "300 m³",
    ]) {
      expect(html).toContain(words);
    }
    await expect(html).toMatchFileSnapshot("./print/__snapshots__/worded-logbook.html");
  });

  it("exports the words as CSV", () => {
    const result = renderLogbookCsv(printable(wordedLogbook));
    const file = (name: string): string =>
      (result.ok ? result.value.files : []).find((f) => f.name === name)?.csv ?? "";
    expect(file("tratamientos.csv")).toContain('"Pulgón verde del melocotonero (MYZUPE)"');
    expect(file("riego.csv")).toContain('"Goteo";"30 m³/ha"');
    expect(file("parcelas.csv")).toContain('"FY | Cultivo | Melocotonero | Catherine"');
  });

  it("titles a logbook without a REA code by the holding's name", () => {
    const input = edited(wordedLogbook, { "holding.reaCode": undefined });
    expect(printed(printable(input))).toContain(
      "<title>Cuaderno de explotación Huerta La Inventada</title>",
    );
  });

  it("requires what Annex III, Part I, A asks of the holding, and its parcels", () => {
    expect(issues(minimalLogbook, "annex-iii")).toEqual([
      "REQUIRED at holding.name (annex-iii)",
      "REQUIRED at holding.address (annex-iii)",
      "REQUIRED at holding.holderName (annex-iii)",
      "REQUIRED at holding.protectedArea (annex-iii)",
      "REQUIRED at parcels (annex-iii)",
    ]);
    expect(issues(edited(wordedLogbook, { parcels: [] }), "annex-iii")).toEqual([
      "AT_LEAST_ONE at parcels (annex-iii)",
    ]);
  });

  it("requires each value it prints as a code or in words", () => {
    const input = edited(wordedLogbook, {
      "cropDelimitations.0.cropLabel": undefined,
      "cropDelimitations.0.varietyLabel": undefined,
      "treatments.0.efficacyLabel": undefined,
      "treatments.0.products.0.unitLabel": undefined,
      "treatments.0.targets": { labels: [] },
      "treatments.1.otherMeasure.label": undefined,
      "treatedSeedUses.0.cropLabel": undefined,
      "postHarvestTreatments.0.productLabel": undefined,
      "fertilisations.0.material.typeLabel": undefined,
      "fertilisations.0.material.macronutrients.0.label": undefined,
      "fertilisations.0.application.typeLabel": undefined,
      "fertilisations.0.application.methodLabel": undefined,
      "fertilisations.0.application.unitLabel": undefined,
      "fertilisations.0.fertigation.irrigationSystemLabel": undefined,
      "fertilisations.0.fertigation.unitLabel": undefined,
      "fertilisations.0.fertigation.nitrogenUnitLabel": undefined,
      "fertilisations.0.fertigation.phosphorusUnitLabel": undefined,
      "irrigations.0.unitLabel": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([
      "AT_LEAST_ONE at cropDelimitations.0.crop (annex-iii)",
      "AT_LEAST_ONE at cropDelimitations.0.variety (annex-iii)",
      "AT_LEAST_ONE at treatments.0.efficacy (annex-iii)",
      "AT_LEAST_ONE at treatments.0.products.0.unit (annex-iii)",
      "AT_LEAST_ONE at treatments.0.targets (annex-iii)",
      "AT_LEAST_ONE at treatments.1.otherMeasure.type (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.material.type (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.material.macronutrients.0.type (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.application.type (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.application.method (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.application.unit (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.fertigation.irrigationSystem (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.fertigation.unit (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.fertigation.nitrogenUnit (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.fertigation.phosphorusUnit (annex-iii)",
      "AT_LEAST_ONE at irrigations.0.unit (annex-iii)",
      "AT_LEAST_ONE at treatedSeedUses.0.crop (annex-iii)",
      "AT_LEAST_ONE at postHarvestTreatments.0.product (annex-iii)",
    ]);
  });

  it("names the codes and the words a target of problems takes", () => {
    const input = edited(wordedLogbook, { "treatments.0.targets": {} });
    expect(validateLogbook(input, { target: "annex-iii" }).issues).toEqual([
      {
        code: "AT_LEAST_ONE",
        path: ["treatments", 0, "targets"],
        recordId: 501,
        target: "annex-iii",
        message:
          "RD 1311/2012, Annex III, Part I requires at least one of: diseases, pests, weeds, regulators, labels.",
      },
    ]);
  });

  it("requires a product's registration number, or its exceptional authorisation", () => {
    const input = edited(wordedLogbook, {
      "treatments.0.products.0.registrationNumber": undefined,
      "postHarvestTreatments.0.products.0.registrationNumber": undefined,
      "treatedSeedUses.0.products.0.tradeName": undefined,
      "treatedSeedUses.0.products.0.registrationNumber": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([
      "AT_LEAST_ONE at treatments.0.products.0.registrationNumber (annex-iii)",
      "AT_LEAST_ONE at treatedSeedUses.0.products.0.tradeName (annex-iii)",
      "AT_LEAST_ONE at postHarvestTreatments.0.products.0.registrationNumber (annex-iii)",
    ]);
    const authorised = edited(wordedLogbook, {
      "treatments.0.products.0.registrationNumber": undefined,
      "treatments.0.products.0.activeSubstance": 123,
    });
    expect(issues(authorised, "annex-iii")).toEqual([]);
  });

  it("prints a seed product known only by its registration number or authorisation", () => {
    const input = edited(wordedLogbook, { "treatedSeedUses.0.products.0.tradeName": undefined });
    expect(printed(printable(input))).toContain("<td>nº de registro ES-00902</td>");
    const authorised = edited(input, {
      "treatedSeedUses.0.products.0.registrationNumber": undefined,
      "treatedSeedUses.0.products.0.activeSubstance": 123,
    });
    expect(printed(printable(authorised))).toContain("<td>Autorización excepcional 123</td>");
  });

  it("requires the product used on treated seed", () => {
    expect(
      issues(edited(wordedLogbook, { "treatedSeedUses.0.products": undefined }), "annex-iii"),
    ).toEqual(["REQUIRED at treatedSeedUses.0.products (annex-iii)"]);
    expect(
      issues(edited(wordedLogbook, { "treatedSeedUses.0.products": [] }), "annex-iii"),
    ).toEqual(["AT_LEAST_ONE at treatedSeedUses.0.products (model)"]);
  });

  it("requires the area treated or fertilised, in hectares", () => {
    const input = edited(wordedLogbook, {
      "treatments.1.dgcs.0.area": undefined,
      "fertilisations.0.dgcs.0.area": undefined,
      "irrigations.0.dgcs.0.area": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([
      "REQUIRED at treatments.1.dgcs.0.area (annex-iii)",
      "REQUIRED at fertilisations.0.dgcs.0.area (annex-iii)",
    ]);
    expect(issues(edited(fullLogbook, { "treatments.0.dgcs.0.area": undefined }))).toEqual([]);
  });

  it("requires a fertilisation's material and how it was applied", () => {
    const input = edited(wordedLogbook, {
      "fertilisations.0.material": undefined,
      "fertilisations.0.application": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([
      "REQUIRED at fertilisations.0.material (annex-iii)",
      "REQUIRED at fertilisations.0.application (annex-iii)",
    ]);
  });

  it("leaves out what only the CUE needs, and prints without it", () => {
    const input = edited(wordedLogbook, {
      ...cueOnly(["treatments.0.applicators.0", "treatments.1.applicators.0"]),
      // Without its value, a unit's words aren't required either.
      "fertilisations.0.fertigation.unitLabel": undefined,
      "fertilisations.0.fertigation.nitrogenUnitLabel": undefined,
      "fertilisations.0.fertigation.phosphorusUnitLabel": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([]);
    const html = printed(printable(input));
    expect(printed(printable(wordedLogbook))).toMatch(/>40 kg<.*>Melocotón, 2000 kg</s);
    expect(html).toMatch(/>Melocotón</);
    expect(html).not.toMatch(/ kg<|Agua:|N nítrico|P₂O₅:|aplicación manual/);
    expect(renderLogbookCsv(printable(input)).ok).toBe(true);
  });

  it("requires a fertigation's unit wherever its value is given", () => {
    const input = edited(wordedLogbook, {
      "fertilisations.0.fertigation.unitLabel": undefined,
      "fertilisations.0.fertigation.nitrogenUnitLabel": undefined,
      "fertilisations.0.fertigation.phosphorusDose": undefined,
      "fertilisations.0.fertigation.phosphorusUnitLabel": undefined,
    });
    expect(issues(input, "annex-iii")).toEqual([
      "AT_LEAST_ONE at fertilisations.0.fertigation.unit (annex-iii)",
      "AT_LEAST_ONE at fertilisations.0.fertigation.nitrogenUnit (annex-iii)",
    ]);
  });

  it("checks the words like any other text", () => {
    const input = edited(wordedLogbook, {
      "cropDelimitations.0.cropLabel": "x".repeat(151),
      "cropDelimitations.0.varietyLabel": `Catherine${String.fromCodePoint(0x202e)}`,
      "treatments.0.targets": { labels: ["", 7] },
    });
    expect(issues(input, "annex-iii")).toEqual([
      "INVALID_LENGTH at cropDelimitations.0.cropLabel (model)",
      "INVALID_CHARACTER at cropDelimitations.0.varietyLabel (model)",
      "INVALID_LENGTH at treatments.0.targets.labels.0 (model)",
      "INVALID_TYPE at treatments.0.targets.labels.1 (model)",
      "AT_LEAST_ONE at treatments.0.targets (annex-iii)",
    ]);
  });

  it("reports an irrigation system in words on a dryland parcel", () => {
    const input = edited(wordedLogbook, { "parcels.0.irrigated": false });
    expect(issues(input, "annex-iii")).toEqual(["CONFLICT at parcels.0.irrigationSystem (model)"]);
  });
});

describe("the cue-3.11.4 target", () => {
  it("names each FEGA catalogue code the worded logbook lacks", () => {
    expect(issues(wordedLogbook, "cue-3.11.4")).toEqual([
      "REQUIRED at holding.payingAgency (cue-3.11.4)",
      "REQUIRED at holding.managingUnitNif (cue-3.11.4)",
      "REQUIRED at cropDelimitations.0.crop (cue-3.11.4)",
      "REQUIRED at cropDelimitations.0.variety (cue-3.11.4)",
      "REQUIRED at cropDelimitations.0.croppingSystem (cue-3.11.4)",
      "REQUIRED at treatments.0.justifications (cue-3.11.4)",
      "REQUIRED at treatments.0.efficacy (cue-3.11.4)",
      "REQUIRED at treatments.0.products.0.type (cue-3.11.4)",
      "REQUIRED at treatments.0.products.0.unit (cue-3.11.4)",
      "AT_LEAST_ONE at treatments.0.targets (cue-3.11.4)",
      "REQUIRED at treatments.1.justifications (cue-3.11.4)",
      "REQUIRED at treatments.1.efficacy (cue-3.11.4)",
      "REQUIRED at treatments.1.otherMeasure.type (cue-3.11.4)",
      "AT_LEAST_ONE at treatments.1.targets (cue-3.11.4)",
      "REQUIRED at fertilisations.0.material.type (cue-3.11.4)",
      "REQUIRED at fertilisations.0.material.macronutrients.0.type (cue-3.11.4)",
      "REQUIRED at fertilisations.0.material.macronutrients.1.type (cue-3.11.4)",
      "REQUIRED at fertilisations.0.application.type (cue-3.11.4)",
      "REQUIRED at fertilisations.0.application.method (cue-3.11.4)",
      "REQUIRED at fertilisations.0.application.unit (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.irrigationSystem (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.unit (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.nitrogenUnit (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.phosphorusUnit (cue-3.11.4)",
      "REQUIRED at fertilisationPlans.0.previousCrop (cue-3.11.4)",
      "REQUIRED at irrigations.0.system (cue-3.11.4)",
      "REQUIRED at irrigations.0.unit (cue-3.11.4)",
      "REQUIRED at treatedSeedUses.0.treatment (cue-3.11.4)",
      "REQUIRED at treatedSeedUses.0.crop (cue-3.11.4)",
      "REQUIRED at treatedSeedUses.0.products.0.type (cue-3.11.4)",
      "REQUIRED at treatedSeedUses.0.products.0.unit (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.product (cue-3.11.4)",
      "AT_LEAST_ONE at postHarvestTreatments.0.targets (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.justifications (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.products.0.type (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.products.0.unit (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.efficacy (cue-3.11.4)",
      "AT_LEAST_ONE at premisesTreatments.0.targets (cue-3.11.4)",
      "REQUIRED at premisesTreatments.0.justifications (cue-3.11.4)",
      "REQUIRED at premisesTreatments.0.products.0.type (cue-3.11.4)",
      "REQUIRED at premisesTreatments.0.products.0.unit (cue-3.11.4)",
      "REQUIRED at premisesTreatments.0.efficacy (cue-3.11.4)",
    ]);
  });

  it("still requires what only the CUE needs", () => {
    const input = edited(
      fullLogbook,
      cueOnly(["treatments.0.applicators.0", "treatments.0.applicators.1"]),
    );
    expect(issues(input, "cue-3.11.4")).toEqual([
      "REQUIRED at treatments.0.applicators.0.equipment.manual (cue-3.11.4)",
      "REQUIRED at treatments.0.applicators.1.equipment.manual (cue-3.11.4)",
      "REQUIRED at fertilisations.0.application.sewageSludge (cue-3.11.4)",
      "AT_LEAST_ONE at fertilisations.0.fertigation (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.nitrogenDose (cue-3.11.4)",
      "REQUIRED at fertilisations.0.fertigation.phosphorusDose (cue-3.11.4)",
      "REQUIRED at treatedSeedUses.0.quantity (cue-3.11.4)",
      "REQUIRED at postHarvestTreatments.0.quantity (cue-3.11.4)",
    ]);
  });

  it("says in each message which target requires the field", () => {
    const found = validateLogbook(wordedLogbook).issues;
    expect(found[0]).toEqual({
      code: "REQUIRED",
      path: ["holding", "payingAgency"],
      target: "cue-3.11.4",
      message: "CUE 3.11.4 requires this field.",
    });
    expect(found[2]).toMatchObject({
      path: ["cropDelimitations", 0, "crop"],
      message: "CUE 3.11.4 requires this catalogue code.",
    });
    expect(found.find((issue) => issue.code === "AT_LEAST_ONE")?.message).toBe(
      "CUE 3.11.4 requires at least one of: diseases, pests, weeds, regulators.",
    );
  });

  it("accepts words beside the codes, and leaves them out of the CUE document", () => {
    const labelled = edited(fullLogbook, {
      "cropDelimitations.0.cropLabel": "Trigo",
      "treatments.0.efficacyLabel": "Buena",
      "treatments.0.targets.labels": ["Mildiu"],
    });
    const render = (input: unknown): string => {
      const result = validateLogbook(input);
      const cue = result.ok ? renderCue(result.value, { version: "3.11.4" }) : undefined;
      return cue?.ok ? cue.value.json : "";
    };
    expect(render(labelled)).not.toBe("");
    expect(render(labelled)).toBe(render(fullLogbook));
  });

  it("prints the snapshot's label before the record's words", () => {
    const labelled = edited(fullLogbook, {
      "cropDelimitations.0.cropLabel": "Trigo",
      "cropDelimitations.0.varietyLabel": "Variedad propia",
    });
    const result = validateLogbook(labelled);
    const html = result.ok
      ? printed(result.value, { catalogues: { crop: [{ code: 1, label: "Trigo blando" }] } })
      : "";
    expect(html).toContain("SIGPAC 47:186:0:0:5:120:3: Trigo blando (1) / Variedad propia (101)");
  });
});

describe("renderCue", () => {
  it("names the target on the issues of what CUE 3.11.4 requires", () => {
    const input = edited(fullLogbook, { "fertilisations.0.goodPractices": undefined });
    const valid = validateLogbook(input);
    const result = valid.ok ? renderCue(valid.value, { version: "3.11.4" }) : undefined;
    expect(result?.issues).toEqual([
      expect.objectContaining({
        code: "REQUIRED_BY_TARGET",
        path: ["fertilisations", 0, "goodPractices"],
        target: "cue-3.11.4",
      }),
    ]);
  });

  it("refuses a logbook validated for annex-iii, even past the type system", () => {
    const valid = validateLogbook(fullLogbook, { target: "annex-iii" });
    expect(valid.ok).toBe(true);
    const result = renderCue((valid.ok ? valid.value : undefined) as unknown as ValidLogbook, {
      version: "3.11.4",
    });
    expect(result).toEqual({
      ok: false,
      issues: [
        {
          code: "REQUIRED_BY_TARGET",
          path: [],
          target: "cue-3.11.4",
          message:
            "This logbook was validated for the annex-iii target. Validate it for cue-3.11.4 to render the CUE document.",
        },
      ],
    });
  });

  it("renders the same records validated for the CUE", () => {
    const valid = validateLogbook(fullLogbook);
    expect(valid.ok && renderCue(valid.value, { version: "3.11.4" }).ok).toBe(true);
  });
});
