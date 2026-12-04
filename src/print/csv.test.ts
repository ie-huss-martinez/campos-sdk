import { describe, expect, it } from "vitest";
import { copy, fullLogbook, minimalLogbook, sparseLogbook } from "../../test/fixtures.ts";
import type { ValidLogbook } from "../model.ts";
import { validateLogbook } from "../validate.ts";
import { csvField, type RenderCsvOptions, renderLogbookCsv } from "./csv.ts";

const BOM = "\uFEFF";

const valid = (input: unknown): ValidLogbook => {
  const result = validateLogbook(input);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues));
  }
  return result.value;
};

/** The files of an export, by name. */
const files = (input: unknown, options?: RenderCsvOptions): Record<string, string> => {
  const result = renderLogbookCsv(valid(input), options);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues));
  }
  return Object.fromEntries(result.value.files.map((file) => [file.name, file.csv]));
};

describe("renderLogbookCsv", () => {
  it("writes one file for the holding and one per table", () => {
    expect(Object.keys(files(fullLogbook))).toEqual([
      "explotacion.csv",
      "personal.csv",
      "agua-consumo-humano.csv",
      "equipos-propios.csv",
      "parcelas.csv",
      "parcelas-declaradas.csv",
      "suelo.csv",
      "tratamientos.csv",
      "semilla-tratada.csv",
      "tratamientos-postcosecha.csv",
      "tratamientos-edificaciones.csv",
      "fertilizacion.csv",
      "riego.csv",
      "plan-de-abonado.csv",
      "medidas-preventivas.csv",
      "cambios-de-cultivo.csv",
      "siembra.csv",
      "labores.csv",
      "cosecha.csv",
      "cubierta.csv",
      "pastoreo.csv",
      "ventas.csv",
      "energia.csv",
    ]);
    expect(Object.keys(files(minimalLogbook))).not.toContain("parcelas-declaradas.csv");
  });

  it("writes UTF-8 with a byte order mark, semicolons, quotes and CRLF", () => {
    const holding = files(minimalLogbook)["explotacion.csv"];
    expect(holding).toBe(
      `${BOM}"Campo";"Valor"\r\n"Código REA";"ES000000000003"\r\n"NIF del titular";"X9000001D"\r\n"NIF de la unidad gestora";"X9000001D"\r\n"Organismo pagador";"Código 13"\r\n`,
    );
  });

  it("writes the same cells as the printed logbook, lines joined with a bar", () => {
    const treatments = files(fullLogbook, {
      catalogues: { disease: [{ code: 11, label: "Mildiu" }] },
    })["tratamientos.csv"];
    const [header, row] = (treatments ?? "").slice(1).split("\r\n");
    expect(header?.split(";")[0]).toBe('"a. Fecha"');
    expect(row).toContain('"04/03/2027 | 08:30:00"');
    expect(row).toContain('"Mildiu (11) | 12 | 13 | 14"');
    expect(row).toContain('"Dosis: 0,75 7 | Cantidad: 1,5 8 | 10 5"');
  });

  it("exports the crop activities the printed logbook leaves out", () => {
    const exported = files(fullLogbook, {
      catalogues: {
        fieldOperationType: [{ code: 4, label: "Poda" }],
        machineryTypeUne: [{ code: "UNE-01", label: "Tractor" }],
      },
    });
    const rows = (name: string): string[] => (exported[name] ?? "").slice(1).split("\r\n");
    expect(rows("cambios-de-cultivo.csv")).toEqual([
      '"Parcela";"Vigencia";"Cultivo y variedad";"Sistema de cultivo"',
      '"DGC 1234567890123456 (cultivo del registro 77)";"01/10/2027 – 30/09/2028";"10 | 101";"Regadío | 2"',
      '"SIGPAC 47:186:0:0:5:120:3: 1 / 101";"Desde 01/10/2027";"10 | 101";"Secano | 2"',
      "",
    ]);
    expect(rows("siembra.csv")).toEqual([
      '"Fecha";"Tipo";"Parcela y superficie";"Material vegetal";"Origen del material";"Fecha de inundación";"Maquinaria"',
      '"20/10/2026 – 22/10/2026";"Siembra | Siembra directa | Resiembra";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha | SIGPAC 47:186:0:0:5:120:3: 1 / 101";"Semilla: 2256,25 kg | Dosis de siembra: 180,5 | Unidades de siembra de remolacha: 1,5";"Tratado: Sí | Adquirido: Sí | Fecha de adquisición: 15/09/2026 | Lote LOTE-2026-001";"05/11/2026";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
      '"10/11/2026 – 12/11/2026";"Plantación";"SIGPAC 47:186:0:0:5:120:3: 1 / 101, 2,75 ha";"Semilla: 0 kg | Marco de plantación: 6 x 4 | Densidad: 416,67 plantas/ha";"Tratado: No | Adquirido: Sí | Fecha de adquisición: 02/11/2026";"";""',
      "",
    ]);
    expect(rows("labores.csv")).toEqual([
      '"Fecha";"Parcela y superficie";"Labor";"Restos";"Maquinaria"',
      '"05/10/2026 – 06/10/2026";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha; cubierta: 2 | SIGPAC 47:186:0:0:5:120:3: 1 / 101";"Poda (4)";"Restos de desbroce depositados en el suelo: Sí | Restos de poda depositados en el suelo: No";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
      "",
    ]);
    expect(rows("cosecha.csv")).toEqual([
      '"Fecha";"Tipo";"Parcela, superficie y producto";"Cantidad";"Finalidad";"Restos vegetales";"Material obtenido";"Maquinaria"',
      '"10/07/2027 – 12/07/2027";"Cosecha o recolección";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha; cubierta: 2; producto: 30 | SIGPAC 47:186:0:0:5:120:3: 1 / 101; cubierta: 2, 3";"41250,5 3";"1";"2 | Restos segados depositados en el suelo: Sí";"Semillas para siembra: Sí | Plantas o plantones para plantación: No";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
      "",
    ]);
  });

  it("exports sparse crop activities, the holding's own seed and a harvest with no unit", () => {
    const input = copy(sparseLogbook) as unknown as Record<
      "harvests" | "sowings",
      Array<Record<string, unknown>>
    >;
    input.harvests.push({ ...input.harvests[0], id: 19, quantity: 12.5, leftUnharvested: false });
    input.sowings.push({
      ...input.sowings[0],
      id: 21,
      materialAcquired: false,
      acquiredOn: undefined,
    });
    const exported = files(input);
    const rows = (name: string): string[] => (exported[name] ?? "").slice(1).split("\r\n");
    expect(rows("cambios-de-cultivo.csv")[1]).toBe(
      '"DGC 5";"Desde 01/10/2027";"3 | 300";"Secano | 1"',
    );
    expect(rows("siembra.csv").slice(1, 3)).toEqual([
      '"15/11/2026";"Siembra";"DGC 5";"Semilla: 150 kg";"Tratado: No | Adquirido: Sí | Fecha de adquisición: 01/11/2026";"";""',
      '"15/11/2026";"Siembra";"DGC 5";"Semilla: 150 kg";"Tratado: No | Adquirido: No";"";""',
    ]);
    expect(rows("labores.csv")[1]).toBe('"10/11/2026";"DGC 5";"1";"";""');
    expect(rows("cosecha.csv").slice(1, 3)).toEqual([
      '"20/06/2027";"Siega | Sin cosechado por razones medioambientales";"DGC 5";"";"";"Restos segados depositados en el suelo: No";"Semillas para siembra: No | Plantas o plantones para plantación: No";""',
      '"20/06/2027";"Siega";"DGC 5";"12,5";"";"Restos segados depositados en el suelo: No";"Semillas para siembra: No | Plantas o plantones para plantación: No";""',
    ]);
  });

  it("orders changes of crop by date, then as given, and names a machine without a label", () => {
    const input = copy(fullLogbook) as unknown as Record<
      "cropChanges" | "fieldOperations",
      Array<Record<string, unknown>>
    >;
    input.cropChanges.unshift({ ...input.cropChanges[0], from: "2028-10-01", to: "2029-09-30" });
    input.cropChanges.push({ ...input.cropChanges[0], from: "2027-01-01", to: "2027-09-30" });
    input.fieldOperations.unshift({ ...input.fieldOperations[0], id: 22, start: "2026-10-06" });
    const exported = files(input);
    const column = (name: string, at: number): Array<string | undefined> =>
      (exported[name] ?? "")
        .slice(1)
        .split("\r\n")
        .map((row) => row.split(";")[at]);
    expect(column("cambios-de-cultivo.csv", 1)).toEqual([
      '"Vigencia"',
      '"01/01/2027 – 30/09/2027"',
      '"01/10/2027 – 30/09/2028"',
      '"Desde 01/10/2027"',
      '"01/10/2028 – 30/09/2029"',
      undefined,
    ]);
    expect(column("labores.csv", 0)).toEqual([
      '"Fecha"',
      '"05/10/2026 – 06/10/2026"',
      '"06/10/2026"',
      "",
    ]);
    expect(exported["labores.csv"]).toContain('"UNE UNE-01: 150,5 9, 1, 2 × 3 h/ha"');
  });

  it("exports section B's treatments away from the land, as the printed logbook has them", () => {
    const exported = files(fullLogbook, {
      catalogues: {
        seedTreatment: [{ code: 2, label: "Tratada en la explotación" }],
        plantProduct: [{ code: 30, label: "Trigo en grano" }],
        productType: [{ code: 3, label: "Autorización excepcional" }],
      },
    });
    const rows = (name: string): string[] => (exported[name] ?? "").slice(1).split("\r\n");
    expect(rows("semilla-tratada.csv")).toEqual([
      '"a. Fecha";"e. Cultivo";"Tratamiento de la semilla";"Lote y cantidad de semilla";"g. Producto";"i. Cantidad";"j. Eficacia";"k. Observaciones"',
      '"18/10/2026";"10";"Tratada en la explotación (2)";"Lote L-0001 | 2256,25 kg";"Fungicida de Semilla Ejemplo (nº de registro ES-00002) | Producto de tipo Autorización excepcional (3) (123)";"Cantidad: 4,5 7 | Cantidad: 1 8";"2";"Semilla tratada en la explotación."',
      "",
    ]);
    expect(rows("tratamientos-postcosecha.csv")).toEqual([
      '"a. Fecha";"Producto vegetal tratado";"c. Plaga o problema";"d. Aplicador y asesor";"g. Producto";"h. Equipo";"i. Cantidad";"j. Eficacia";"k. Observaciones"',
      '"20/07/2027";"Trigo en grano (30), 41250,5 kg";"11 | 12 | 14";"Aplicador: ROPO 0000000000001S | Aplicador: ROPO 0000000000002S | Aplicador: ROPO 0000000000003S | Asesor: ROPO 0000000000004A, 19/07/2027";"Conservante Ejemplo (nº de registro ES-00003) | Producto excepcional de almacén (123)";"ROMA ROMA-000001 | Nebulizador 1 | REGANIP REG-000001";"Cantidad: 2,5 7 | Cantidad: 1 8";"2";"Justificación: 1 | Almacén 1."',
      "",
    ]);
    expect(rows("tratamientos-edificaciones.csv")).toEqual([
      '"a. Fecha";"b. Local tratado";"c. Plaga o problema";"d. Aplicador y asesor";"f. Volumen tratado";"g. Producto";"h. Equipo";"i. Cantidad";"j. Eficacia";"k. Observaciones"',
      '"15/06/2027";"Edificación 1001 | Edificación 1002";"11 | 12";"Aplicador: ROPO 0000000000001S | Asesor: ROPO 0000000000004A";"850,5 5 | Toda la edificación";"Insecticida de Almacén Ejemplo (nº de registro ES-00004) | Producto excepcional de almacén (123)";"Nebulizador 1";"Dosis: 0,05 7 | Cantidad: 2 8";"2";"Justificación: 1 | Antes de la cosecha."',
      "",
    ]);
  });

  it("exports the preventive measures, covers, grazings, sales and energy", () => {
    const exported = files(fullLogbook, {
      catalogues: {
        preventiveMeasure: [{ code: 1, label: "Rotación de cultivos" }],
        animalSpecies: [{ code: 2, label: "Ovino" }],
      },
    });
    const rows = (name: string): string[] => (exported[name] ?? "").slice(1).split("\r\n");
    expect(rows("medidas-preventivas.csv")).toEqual([
      '"Medida preventiva o cultural"',
      '"Rotación de cultivos (1)"',
      '"2"',
      "",
    ]);
    expect(rows("cubierta.csv")).toEqual([
      '"Fecha de establecimiento";"Parcela";"Tipo de cobertura";"Anchura de la cubierta (m)";"Anchura libre de la proyección de copa (m)"',
      '"01/10/2026";"DGC 1234567890123456 (cultivo del registro 77) | SIGPAC 47:186:0:0:5:120:3: 1 / 101";"2";"2,5";"1,75"',
      "",
    ]);
    expect(rows("pastoreo.csv")).toEqual([
      '"Fecha";"Parcela y superficie";"Animales";"Ganado"',
      '"01/08/2027 – 15/08/2027";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha; cubierta: 2 | SIGPAC 47:186:0:0:5:120:3: 1 / 101; cubierta: 3";"Propios: No | De terceros: Sí";"REGA ES000000000099: 120 × Ovino (2)"',
      "",
    ]);
    expect(rows("ventas.csv")).toEqual([
      '"Fecha";"Producto vegetal";"Tipo de venta";"Cantidad"',
      '"15/07/2027 – 16/07/2027";"30";"Cosecha comercializada";"41250,5 3"',
      '"18/07/2027";"30";"Venta directa";"150 3"',
      "",
    ]);
    expect(rows("energia.csv")).toEqual([
      '"Fecha";"Cultivo";"Tipo de energía";"Cantidad"',
      '"01/01/2027 – 30/06/2027";"10";"2";"1250,75 6"',
      "",
    ]);
  });

  it("exports sparse records of the same kinds, and energy with any of its dates", () => {
    const input = copy(sparseLogbook) as unknown as { energyUses: Array<Record<string, unknown>> };
    input.energyUses.push(
      { id: 47, end: "2027-03-31", unit: 6 },
      { id: 48, start: "2027-02-01", quantity: 10 },
    );
    const exported = files(input);
    const rows = (name: string): string[] => (exported[name] ?? "").slice(1).split("\r\n");
    expect(rows("semilla-tratada.csv")[1]).toBe('"01/11/2026";"3";"1";"150 kg";"";"";"1";""');
    expect(rows("tratamientos-postcosecha.csv")[1]).toBe(
      '"01/07/2027";"30, 1000 kg";"20";"Aplicador: ROPO 0000000000005S";"Producto Ejemplo";"ROMA ROMA-000003";"Cantidad: 1 7";"1";"Justificación: 2"',
    );
    expect(rows("tratamientos-edificaciones.csv")[1]).toBe(
      '"01/05/2027";"Edificación 1003";"20";"Aplicador: ROPO 0000000000005S";"Toda la edificación";"Producto Ejemplo";"Mochila";"Dosis: 1 7";"1";"Justificación: 2"',
    );
    expect(rows("medidas-preventivas.csv")).toEqual(['"Medida preventiva o cultural"', ""]);
    expect(rows("cubierta.csv")[1]).toBe('"01/11/2026";"DGC 5";"";"";""');
    expect(rows("pastoreo.csv")[1]).toBe(
      '"01/05/2027 – 31/05/2027";"DGC 5";"Propios: Sí | De terceros: No";""',
    );
    expect(rows("ventas.csv")[1]).toBe('"01/07/2027";"30";"";"100 3"');
    expect(rows("energia.csv").slice(1)).toEqual([
      '"";"";"";""',
      '"Desde 01/02/2027";"";"";"10"',
      '"Hasta 31/03/2027";"";"";"6"',
      "",
    ]);
  });

  it("orders each kind of record by date, then by identifier", () => {
    const input = copy(fullLogbook) as unknown as Record<string, Array<Record<string, unknown>>>;
    const earlier = (kind: string, change: Record<string, unknown>): void => {
      const list = input[kind] as Array<Record<string, unknown>>;
      list.push({ ...list[0], id: 99, ...change }, { ...list[0], id: 98 });
    };
    earlier("treatedSeedUses", { date: "2026-01-01" });
    earlier("postHarvestTreatments", { date: "2027-01-01" });
    earlier("premisesTreatments", { date: "2027-01-01" });
    earlier("soilCovers", { establishedOn: "2026-01-01" });
    earlier("grazings", { start: "2027-01-01" });
    const exported = files(input);
    const dates = (name: string): Array<string | undefined> =>
      (exported[name] ?? "")
        .slice(1)
        .split("\r\n")
        .slice(1, 4)
        .map((row) => row.split(";")[0]);
    expect(dates("semilla-tratada.csv")).toEqual(['"01/01/2026"', '"18/10/2026"', '"18/10/2026"']);
    expect(dates("tratamientos-postcosecha.csv")).toEqual([
      '"01/01/2027"',
      '"20/07/2027"',
      '"20/07/2027"',
    ]);
    expect(dates("tratamientos-edificaciones.csv")).toEqual([
      '"01/01/2027"',
      '"15/06/2027"',
      '"15/06/2027"',
    ]);
    expect(dates("cubierta.csv")).toEqual(['"01/01/2026"', '"01/10/2026"', '"01/10/2026"']);
    expect(dates("pastoreo.csv")).toEqual([
      '"01/01/2027 – 15/08/2027"',
      '"01/08/2027 – 15/08/2027"',
      '"01/08/2027 – 15/08/2027"',
    ]);
  });

  it("writes only the header of a table with no records", () => {
    expect(files(minimalLogbook)["riego.csv"]).toBe(
      `${BOM}"Fecha";"Parcela y superficie";"Sistema de riego";"Agua aplicada";"Origen del agua";"Contador y energía";"Buenas prácticas"\r\n`,
    );
  });

  it("keeps text a spreadsheet would run as a formula as text", () => {
    const input = copy(fullLogbook) as unknown as {
      holding: Record<string, unknown>;
      treatments: Array<Record<string, unknown> & { products: Array<Record<string, unknown>> }>;
    };
    input.holding["name"] = '=HYPERLINK("http://x","clic")';
    input.holding["address"] = "@SUM(1)";
    input.treatments[0]!.products[0]!["tradeName"] = "-Fungicida";
    const output = files(input);
    expect(output["explotacion.csv"]).toContain(`"'=HYPERLINK(""http://x"",""clic"")"`);
    expect(output["explotacion.csv"]).toContain(`"'@SUM(1)"`);
    expect(output["tratamientos.csv"]).toContain(`"'-Fungicida (nº de registro ES-00001) | `);
  });

  it("never writes an identifier a spreadsheet would read as a number", () => {
    const fields = (csv: string): string[] =>
      [...csv.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => (match[1] ?? "").replaceAll('""', '"'));
    for (const [name, csv] of Object.entries(files(fullLogbook))) {
      for (const field of fields(csv)) {
        expect([name, field]).not.toEqual([name, expect.stringMatching(/^(0\d+|\d{16,})$/)]);
      }
    }
    const output = files(fullLogbook);
    expect(output["parcelas-declaradas.csv"]).toContain('"DGC propia 9007199254740993"');
    expect(output["explotacion.csv"]).toContain('"Organismo pagador";"Código 07"');
    expect(output["riego.csv"]).toContain('"Contador CONT-0002 | 3"');
    expect(
      files(fullLogbook, {
        catalogues: { payingAgency: [{ code: "07", label: "Castilla y León" }] },
      })["explotacion.csv"],
    ).toContain('"Castilla y León (07)"');
  });

  it("gives the same bytes for the same input", () => {
    expect(files(fullLogbook)).toEqual(files(copy(fullLogbook)));
  });

  it("validates the labels, as untrusted input", () => {
    const result = renderLogbookCsv(valid(fullLogbook), { dgcs: "x" });
    expect(result.issues.map((issue) => `${issue.code} at ${issue.path.join(".")}`)).toEqual([
      "INVALID_TYPE at options.dgcs",
    ]);
  });
});

describe("csvField", () => {
  it.each([
    ["plain", '"plain"'],
    ['say "hi"; bye', '"say ""hi""; bye"'],
    ["=1+1", `"'=1+1"`],
    ["+34 600", `"'+34 600"`],
    ["-1", `"'-1"`],
    ["@cmd", `"'@cmd"`],
    ["  =1", `"'  =1"`],
    ["\uFF1D1", `"'\uFF1D1"`],
    ["\uFF201", `"'\uFF201"`],
    ["a=1", '"a=1"'],
    ["Pol. 5 - par. 1", '"Pol. 5 - par. 1"'],
  ])("writes %j as %s", (value, expected) => {
    expect(csvField(value)).toBe(expected);
  });
});
