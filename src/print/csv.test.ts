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
      "fertilizacion.csv",
      "riego.csv",
      "plan-de-abonado.csv",
      "cambios-de-cultivo.csv",
      "siembra.csv",
      "labores.csv",
      "cosecha.csv",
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
      '"SIGPAC 47:186:0:0:5:120:3: 1";"Desde 01/10/2027";"10 | 101";"Secano | 2"',
      "",
    ]);
    expect(rows("siembra.csv")).toEqual([
      '"Fecha";"Tipo";"Parcela y superficie";"Material vegetal";"Origen del material";"Fecha de inundación";"Maquinaria"',
      '"20/10/2026 – 22/10/2026";"Siembra | Siembra directa | Resiembra";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha | SIGPAC 47:186:0:0:5:120:3: 1";"Semilla: 2256,25 kg | Dosis de siembra: 180,5 | Unidades de siembra de remolacha: 1,5";"Tratado: Sí | Adquirido: Sí | Fecha de adquisición: 15/09/2026 | Lote LOTE-2026-001";"05/11/2026";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
      '"10/11/2026 – 12/11/2026";"Plantación";"SIGPAC 47:186:0:0:5:120:3: 1, 2,75 ha";"Semilla: 0 kg | Marco de plantación: 6 x 4 | Densidad: 416,67 plantas/ha";"Tratado: No | Adquirido: Sí | Fecha de adquisición: 02/11/2026";"";""',
      "",
    ]);
    expect(rows("labores.csv")).toEqual([
      '"Fecha";"Parcela y superficie";"Labor";"Restos";"Maquinaria"',
      '"05/10/2026 – 06/10/2026";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha; cubierta: 2 | SIGPAC 47:186:0:0:5:120:3: 1";"Poda (4)";"Restos de desbroce depositados en el suelo: Sí | Restos de poda depositados en el suelo: No";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
      "",
    ]);
    expect(rows("cosecha.csv")).toEqual([
      '"Fecha";"Tipo";"Parcela, superficie y producto";"Cantidad";"Finalidad";"Restos vegetales";"Material obtenido";"Maquinaria"',
      '"10/07/2027 – 12/07/2027";"Cosecha o recolección";"DGC 1234567890123456 (cultivo del registro 77), 12,5 ha; cubierta: 2; producto: 30 | SIGPAC 47:186:0:0:5:120:3: 1; cubierta: 2, 3";"41250,5 3";"1";"2 | Restos segados depositados en el suelo: Sí";"Semillas para siembra: Sí | Plantas o plantones para plantación: No";"Tractor (UNE-01): 150,5 9, 1, 2 × 3 h/ha"',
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
