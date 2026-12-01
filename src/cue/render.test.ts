import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Ajv } from "ajv";
import { describe, expect, it } from "vitest";
import { copy, fullLogbook, minimalLogbook, sparseLogbook } from "../../test/fixtures.ts";
import type { ValidLogbook } from "../model.ts";
import { validateLogbook } from "../validate.ts";
import { renderCue } from "./render.ts";
import { CUE_VERSIONS, cueVersionForInterface, INTERFACE_VERSIONS } from "./versions.ts";

const SCHEMA_DIR = new URL("../../vendor/fega/cue-3.11.4/", import.meta.url);
const schemaBytes = readFileSync(new URL("BdcSix-DS-DisenoCUE_3.11.4.json", SCHEMA_DIR));

type SchemaNode = {
  $id?: string;
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  [key: string]: unknown;
};

/** FEGA's schema, with its nested `$id`s removed in memory: one of them is malformed. */
const schema = (() => {
  const parsed = JSON.parse(schemaBytes.toString("utf8")) as SchemaNode;
  const strip = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(strip);
    } else if (typeof node === "object" && node !== null) {
      delete (node as SchemaNode).$id;
      Object.values(node).forEach(strip);
    }
  };
  Object.values(parsed).forEach(strip);
  return parsed;
})();

const validateSchema = new Ajv({ allErrors: true, strict: false }).compile(schema);

const valid = (input: unknown): ValidLogbook => {
  const result = validateLogbook(input);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues));
  }
  return result.value;
};

const render = (input: unknown): string => {
  const result = renderCue(valid(input), { version: "3.11.4" });
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues));
  }
  return result.value.json;
};

/** Every key path in `value` that `node` doesn't declare. */
const undeclared = (value: unknown, node: SchemaNode | undefined, path = "$"): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => undeclared(item, node?.items, `${path}[${index}]`));
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, member]) =>
    node?.properties?.[key] === undefined
      ? [`${path}.${key}`]
      : undeclared(member, node.properties[key], `${path}.${key}`),
  );
};

/**
 * Every object whose keys aren't in the order the schema declares them, by
 * path. Keys the schema doesn't declare are for `undeclared` to report.
 */
const misordered = (value: unknown, node: SchemaNode | undefined, path = "$"): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => misordered(item, node?.items, `${path}[${index}]`));
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  const declared = Object.keys(node?.properties ?? {});
  const positions = Object.keys(value).map((key) => declared.indexOf(key));
  const inOrder = positions.every((position, index) => position > (positions[index - 1] ?? -1));
  return [
    ...(inOrder ? [] : [path]),
    ...Object.entries(value).flatMap(([key, member]) =>
      misordered(member, node?.properties?.[key], `${path}.${key}`),
    ),
  ];
};

/** The first activity of a block of the rendered full fixture. */
const activity = (input: unknown, block: string): Record<string, unknown> =>
  JSON.parse(render(input)).CUADERNO[0].ActividadesExplotacion[block][0];

/** What stops a logbook from being rendered, as `CODE at path (id)`. */
const stops = (input: unknown): string[] =>
  renderCue(valid(input), { version: "3.11.4" }).issues.map(
    (issue) => `${issue.code} at ${issue.path.join(".")} (${issue.recordId})`,
  );

type Records = Array<Record<string, unknown>>;
type Mutable = Record<"treatments" | "sowings" | "harvests" | "fieldOperations", Records>;
const full = (): Mutable => copy(fullLogbook) as unknown as Mutable;

describe("the vendored schema", () => {
  it("is byte for byte the file SOURCE.md describes", () => {
    const source = readFileSync(new URL("SOURCE.md", SCHEMA_DIR), "utf8");
    const digest = createHash("sha256").update(schemaBytes).digest("hex");
    expect(source).toContain(`SHA-256 \`${digest}\``);
    expect(schemaBytes.length).toBe(243_206);
  });

  it("rejects a document missing what it requires, so the checks below mean something", () => {
    expect(validateSchema({ CUADERNO: [{ CodigoRea: "ES000000000001" }] })).toBe(false);
  });
});

describe("renderCue, version 3.11.4", () => {
  it.each([
    ["the full fixture", fullLogbook],
    ["the minimal fixture", minimalLogbook],
    ["the sparse fixture", sparseLogbook],
  ])("writes %s as a document FEGA's schema accepts", (_name, fixture) => {
    const document = JSON.parse(render(fixture));
    const ok = validateSchema(document);
    expect(validateSchema.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
    expect(undeclared(document, schema)).toEqual([]);
    expect(misordered(document, schema)).toEqual([]);
  });

  it("would notice a key out of the schema's order, or one it doesn't declare", () => {
    const document = { CUADERNO: [{ CodigoRea: "ES000000000001", CAExplotacion: "07", Otro: 1 }] };
    expect(misordered(document, schema)).toEqual(["$.CUADERNO[0]"]);
    expect(undeclared(document, schema)).toEqual(["$.CUADERNO[0].Otro"]);
  });

  it("writes a deletion, a removal of a cover and a dryland delimitation", () => {
    const input = copy(fullLogbook) as unknown as {
      treatments: Array<Record<string, unknown>>;
      cropDelimitations: Array<Record<string, unknown>>;
    };
    input.treatments[0]!["deleted"] = true;
    input.treatments[0]!["coverActivity"] = "removal";
    input.cropDelimitations[0]!["irrigated"] = false;
    const document = JSON.parse(render(input));
    expect(validateSchema(document)).toBe(true);
    const notebook = document.CUADERNO[0];
    expect(notebook.ActividadesExplotacion.TratamFito[0]).toMatchObject({
      Borrar: true,
      Actividad: 1,
    });
    expect(notebook.DatosExplotacion.AltaDGC[0].SistemaExplotacion).toBe("S");
  });

  it("writes the holding, dates and codes as the CUE expects", () => {
    const json = render(fullLogbook);
    const notebook = JSON.parse(json).CUADERNO[0];
    expect(Object.keys(notebook)).toEqual([
      "CodigoSIEX",
      "CAExplotacion",
      "IdTitular",
      "IdCuaderno",
      "UnidadGestora",
      "CodigoRea",
      "DatosExplotacion",
      "ActividadesExplotacion",
    ]);
    const treatment = notebook.ActividadesExplotacion.TratamFito[0];
    expect(treatment).toMatchObject({
      IdAjenaTratamFito: 1,
      FechaInicio: "04/03/2027",
      HoraTratamiento: "08:30:00",
      Actividad: 0,
      Justificaciones: [{ JustAct: 1 }],
      ProblematicaFito: { Enfermedades: { TipoEnfermedad: [11] } },
    });
    expect(Object.keys(notebook.DatosExplotacion)).toEqual(["AltaDGC", "CambioCultivoDGC"]);
    expect(Object.keys(notebook.ActividadesExplotacion)).toEqual([
      "Cosecha",
      "SiembraPlantacion",
      "TratamFito",
      "Fertilizacion",
      "PlanAbonado",
      "Analitica",
      "LaboresCulturales",
      "Riego",
    ]);
  });

  it("writes 16-digit codes exactly", () => {
    const json = render(fullLogbook);
    expect(json).toContain('"CodigoDGCAjena":9007199254740993');
    expect(json).toContain('"CodigoDGC":1234567890123456');
  });

  it("leaves out the trade name, which the CUE has no field for", () => {
    expect(render(fullLogbook)).not.toContain("Fungicida Ejemplo");
  });

  it("gives the same bytes for the same logbook, whatever the input's key order", () => {
    const reordered = Object.fromEntries(Object.entries(copy(fullLogbook)).reverse());
    expect(render(reordered)).toBe(render(fullLogbook));
  });

  it("leaves out empty optional lists and blocks", () => {
    const json = render(minimalLogbook);
    expect(json).toBe(
      '{"CUADERNO":[{"CAExplotacion":"13","IdTitular":"X9000001D","UnidadGestora":"X9000001D","CodigoRea":"ES000000000003"}]}',
    );
    const input = copy(fullLogbook) as unknown as { treatments: Array<Record<string, unknown>> };
    input.treatments[0]!["targets"] = { pests: [12], diseases: [] };
    const treatment = JSON.parse(render(input)).CUADERNO[0].ActividadesExplotacion.TratamFito[0];
    expect(treatment.ProblematicaFito).toEqual({ ArtropodosGasteropodos: { TipoPlaga: [12] } });
  });

  it("reports what the version requires that the model leaves optional", () => {
    const input = copy(fullLogbook) as unknown as {
      fertilisations: Array<Record<string, unknown>>;
    };
    delete input.fertilisations[0]!["goodPractices"];
    const result = renderCue(valid(input), { version: "3.11.4" });
    expect(result.ok).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "REQUIRED_BY_TARGET",
        path: ["fertilisations", 0, "goodPractices"],
        recordId: 2,
      }),
    ]);
  });

  it("writes laboratory soil analyses, and leaves out data from maps", () => {
    const notebook = JSON.parse(render(fullLogbook)).CUADERNO[0];
    expect(notebook.ActividadesExplotacion.Analitica).toEqual([
      {
        IdAjenaAna: 5,
        MaterialAnalizado: 1,
        Fecha: "01/09/2026",
        Laboratorio: "Laboratorio Ficticio de Suelos",
        Nif: "B90000001",
        NumBoletin: "BOL-2026-0001",
        TiposAnalisis: [{ TipoAnalisis: 1 }],
        TiposSustancias: [{ TipoSustancia: 2 }],
        ParametrosSuelo: {
          MateriaOrganica: 1.6,
          Arena: 30,
          Limo: 40,
          Arcilla: 30,
          Ph: 7.85,
          FosforoAsimilable: 18.4,
          PotasioAsimilable: 245,
          NitrogenoTotal: 0.11,
          Conductividad: 0.35,
        },
        DGCs: [{ CodigoDGC: 1234567890123456, CodigoCultivo: 77 }],
      },
    ]);
    expect(render(fullLogbook)).not.toContain("Cadmio");
    const sparse = JSON.parse(render(sparseLogbook)).CUADERNO[0].ActividadesExplotacion.Analitica;
    expect(sparse).toEqual([{ IdAjenaAna: 15, MaterialAnalizado: 1, Fecha: "01/10/2026" }]);
  });

  it("reports an analysis without the material the version requires", () => {
    const input = copy(sparseLogbook) as unknown as {
      soilAnalyses: Array<Record<string, unknown>>;
    };
    delete input.soilAnalyses[0]!["material"];
    const result = renderCue(valid(input), { version: "3.11.4" });
    expect(
      result.issues.map((issue) => [issue.code, issue.path.join("."), issue.recordId]),
    ).toEqual([["REQUIRED_BY_TARGET", "soilAnalyses.0.material", 15]]);
    input.soilAnalyses[0]!["source"] = "map";
    expect(renderCue(valid(input), { version: "3.11.4" }).ok).toBe(true);
  });

  it("reports fertiliser equipment the schema can't accept", () => {
    const input = copy(fullLogbook) as unknown as {
      fertilisations: Array<Record<string, unknown>>;
    };
    input.fertilisations[0]!["equipment"] = { regfer: "REGFER-0002" };
    const result = renderCue(valid(input), { version: "3.11.4" });
    expect(result.issues.map((issue) => [issue.code, issue.path.join(".")])).toEqual([
      ["NOT_REPRESENTABLE", "fertilisations.0.equipment.regfer"],
    ]);
  });

  it("writes changes of crop after the delimitations the holding declares", () => {
    const notebook = JSON.parse(render(fullLogbook)).CUADERNO[0];
    expect(notebook.DatosExplotacion.CambioCultivoDGC).toEqual([
      {
        CodigoDGC: 1234567890123456,
        CodigoCultivo: 77,
        FechaInicio: "01/10/2027",
        FechaFin: "30/09/2028",
        Cultivo: 10,
        Variedad: 101,
        SistemaExplotacion: "R",
        SistCultivo: 2,
      },
      {
        // JSON.parse rounds the fixture's 9007199254740993, which the text holds exactly.
        CodigoDGCAjena: 9007199254740992,
        FechaInicio: "01/10/2027",
        Cultivo: 10,
        Variedad: 101,
        SistemaExplotacion: "S",
        SistCultivo: 2,
      },
    ]);
    expect(render(fullLogbook)).toContain(
      '{"CodigoDGCAjena":9007199254740993,"FechaInicio":"01/10/2027"',
    );
    const changesOnly = { holding: minimalLogbook.holding, cropChanges: sparseLogbook.cropChanges };
    expect(JSON.parse(render(changesOnly)).CUADERNO[0].DatosExplotacion).toEqual({
      CambioCultivoDGC: [
        {
          CodigoDGC: 5,
          FechaInicio: "01/10/2027",
          Cultivo: 3,
          Variedad: 300,
          SistemaExplotacion: "S",
          SistCultivo: 1,
        },
      ],
    });
  });

  it("writes a sowing and a planting", () => {
    const sowings = JSON.parse(render(fullLogbook)).CUADERNO[0].ActividadesExplotacion
      .SiembraPlantacion;
    expect(sowings).toEqual([
      {
        IdAjenaSiembraPlant: 7,
        Borrar: false,
        SiembraPlantacion: 1,
        FechaInicio: "20/10/2026",
        FechaFin: "22/10/2026",
        SiembraDirecta: true,
        DosisSiembra: 180.5,
        FechaInundacion: "05/11/2026",
        MaterialTratado: true,
        MaterialAdquirido: true,
        FechaAdquisicion: "15/09/2026",
        NumLote: "LOTE-2026-001",
        Resiembra: true,
        DGCs: [
          { CodigoDGC: 1234567890123456, CodigoCultivo: 77, SuperficieCultivada: 12.5 },
          { CodigoDGCAjena: 9007199254740992 },
        ],
        Cantidad: 2256.25,
        UnidadesRemolacha: 1.5,
        Maquinaria: [
          {
            TipoMaquinariaUNE: "UNE-01",
            PotenciaMaquinaria: 150.5,
            UnidadesMedida: 9,
            TipoEnergia: 1,
            NumRepeticiones: 2,
            Duracion: 3,
          },
        ],
      },
      {
        IdAjenaSiembraPlant: 8,
        SiembraPlantacion: 0,
        FechaInicio: "10/11/2026",
        FechaFin: "12/11/2026",
        MaterialTratado: false,
        MaterialAdquirido: true,
        FechaAdquisicion: "02/11/2026",
        DGCs: [{ CodigoDGCAjena: 9007199254740992, SuperficieCultivada: 2.75 }],
        Cantidad: 0,
        MarcoPlantacion: "6 x 4",
        DensidadPlantacion: 416.67,
      },
    ]);
  });

  it("writes a harvest and a mowing", () => {
    expect(activity(fullLogbook, "Cosecha")).toEqual({
      IdAjenaCosecha: 9,
      Borrar: false,
      CosechaSiega: 1,
      FechaInicio: "10/07/2027",
      FechaFin: "12/07/2027",
      Cantidad: 41250.5,
      Unidad: 3,
      DGCs: [
        {
          CodigoDGC: 1234567890123456,
          CodigoCultivo: 77,
          ProductoCosechado: 30,
          Superficie: 12.5,
          Cubiertas: [{ TipoCobertura: 2 }],
        },
        {
          CodigoDGCAjena: 9007199254740992,
          Cubiertas: [{ TipoCobertura: 2 }, { TipoCobertura: 3 }],
        },
      ],
      FinalidadCosecha: [{ IdFinalidad: 1 }],
      DestinoRestoVeg: [{ IdDestinoRest: 2 }],
      SemillasSiembra: true,
      Plantas: false,
      SinCosechado: false,
      DepositadoSuelo: true,
      Maquinaria: [
        {
          TipoMaquinariaUNE: "UNE-01",
          PotenciaMaquinaria: 150.5,
          UnidadesMedida: 9,
          TipoEnergia: 1,
          NumRepeticiones: 2,
          Duracion: 3,
        },
      ],
    });
    expect(activity(sparseLogbook, "Cosecha")).toEqual({
      IdAjenaCosecha: 16,
      CosechaSiega: 0,
      FechaInicio: "20/06/2027",
      FechaFin: "20/06/2027",
      DGCs: [{ CodigoDGC: 5 }],
      SemillasSiembra: false,
      Plantas: false,
      SinCosechado: true,
      DepositadoSuelo: false,
    });
  });

  it("writes a field operation", () => {
    expect(activity(fullLogbook, "LaboresCulturales")).toEqual({
      IdAjenaLabor: 20,
      Borrar: false,
      FechaInicio: "05/10/2026",
      FechaFin: "06/10/2026",
      TipoLabor: 4,
      DepositadoSueloDesb: true,
      DepositadoSueloPoda: false,
      Maquinaria: [
        {
          TipoMaquinariaUNE: "UNE-01",
          PotenciaMaquinaria: 150.5,
          UnidadesMedida: 9,
          TipoEnergia: 1,
          NumRepeticiones: 2,
          Duracion: 3,
        },
      ],
      DGCs: [
        {
          CodigoDGC: 1234567890123456,
          CodigoCultivo: 77,
          Superficie: 12.5,
          Cubiertas: [{ TipoCobertura: 2 }],
        },
        { CodigoDGCAjena: 9007199254740992 },
      ],
    });
    expect(activity(sparseLogbook, "LaboresCulturales")).toEqual({
      IdAjenaLabor: 17,
      FechaInicio: "10/11/2026",
      FechaFin: "10/11/2026",
      TipoLabor: 1,
      DGCs: [{ CodigoDGC: 5 }],
    });
  });

  it("reports a sowing without the seed quantity or the acquisition date the schema requires", () => {
    const input = full();
    delete input.sowings[0]!["quantity"];
    Object.assign(input.sowings[1]!, { materialAcquired: false, acquiredOn: undefined });
    expect(stops(input)).toEqual([
      "REQUIRED_BY_TARGET at sowings.0.quantity (7)",
      "REQUIRED_BY_TARGET at sowings.1.acquiredOn (8)",
    ]);
  });

  it("reports a machine's duration the schema can't hold, and identical machines", () => {
    const input = full();
    const machine = (input.harvests[0]!["machinery"] as Records)[0]!;
    (input.sowings[0]!["machinery"] as Records)[0]!["duration"] = 0.75;
    (input.harvests[0]!["machinery"] as Records).push(copy(machine), { ...machine, power: 90 });
    (input.fieldOperations[0]!["machinery"] as Records)[0]!["duration"] = 1.5;
    expect(stops(input)).toEqual([
      "NOT_REPRESENTABLE at sowings.0.machinery.0.duration (7)",
      "NOT_REPRESENTABLE at harvests.0.machinery.1 (9)",
      "NOT_REPRESENTABLE at fieldOperations.0.machinery.0.duration (20)",
    ]);
  });

  it("reports crop delimitations with and without a soil cover in one activity", () => {
    const input = full();
    delete (input.treatments[0]!["dgcs"] as Records)[1]!["covers"];
    (input.harvests[0]!["dgcs"] as Records)[1]!["covers"] = [];
    expect(stops(input)).toEqual([
      "NOT_REPRESENTABLE at treatments.0.dgcs (1)",
      "NOT_REPRESENTABLE at harvests.0.dgcs (9)",
    ]);
    for (const dgc of input.treatments[0]!["dgcs"] as Records) {
      delete dgc["covers"];
    }
    delete (input.harvests[0]!["dgcs"] as Records)[0]!["covers"];
    expect(stops(input)).toEqual([]);
  });

  it("refuses a version it can't render", () => {
    const result = renderCue(valid(minimalLogbook), { version: "9.9.9" as "3.11.4" });
    expect(result.issues.map((issue) => issue.code)).toEqual(["UNSUPPORTED_VERSION"]);
  });
});

describe("cueVersionForInterface", () => {
  it("maps each interface version read to the document it carries", () => {
    expect(cueVersionForInterface("4.10.0")).toEqual({ ok: true, value: "3.11.4", issues: [] });
    expect(cueVersionForInterface("3.11.4")).toEqual({ ok: true, value: "3.11.4", issues: [] });
    for (const version of Object.values(INTERFACE_VERSIONS)) {
      expect(CUE_VERSIONS).toContain(version);
    }
  });

  it("never guesses an interface version it hasn't read", () => {
    for (const version of ["4.11.0", "5.9.0", "3.11.3", "toString", "__proto__", ""]) {
      const result = cueVersionForInterface(version);
      expect(result.ok).toBe(false);
      expect(result.issues.map((issue) => issue.code)).toEqual(["UNSUPPORTED_VERSION"]);
    }
  });
});
