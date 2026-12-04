/**
 * The logbook as tables ([ADR 0006](../../docs/adr/0006-printable-logbook-as-html.md),
 * [ADR 0007](../../docs/adr/0007-csv-export.md)): which columns each kind of
 * record has, what each cell says and in what order the records come. The
 * HTML and CSV renderers only format these tables, and the CSV renderer also
 * those of {@link tabulateExports}. Text is unescaped here; each renderer
 * escapes it for its own format.
 */
import { type CatalogueName, type Catalogues, codeKey, readCatalogues } from "../catalogues.ts";
import type { Result } from "../issues.ts";
import type {
  ApplicatorEquipment,
  CoveredDgc,
  CropChange,
  CropDelimitation,
  DgcReference,
  DgcWithArea,
  EnergyUse,
  Equipment,
  Fertilisation,
  FertilisationPlan,
  FieldOperation,
  Grazing,
  Harvest,
  Irrigation,
  Logbook,
  Machinery,
  NutrientShare,
  OwnEquipment,
  Parcel,
  PostHarvestTreatment,
  PremisesTreatment,
  Sale,
  SoilAnalysis,
  SoilCover,
  Sowing,
  StaffMember,
  TreatedSeedUse,
  Treatment,
  TreatmentAdviser,
  TreatmentProduct,
  TreatmentTargets,
  WaterSource,
} from "../model.ts";
import { Context } from "../validate/context.ts";
import { type DgcLabels, readDgcLabels } from "./labels.ts";

/** One cell: its lines of text, unescaped. */
export type Cell = readonly string[];

/** One table of the logbook. */
export interface Table {
  /** A file name for the table, without extension, such as `tratamientos`. */
  readonly file: string;
  readonly title: string;
  readonly headers: readonly string[];
  readonly rows: readonly (readonly Cell[])[];
}

/** The whole logbook, as tables. */
export interface Tabulated {
  readonly title: string;
  readonly holdingTitle: string;
  /** The holding's fields, as name and value. */
  readonly holding: ReadonlyArray<readonly [string, string]>;
  readonly tables: readonly Table[];
}

/** Labels for printed and exported documents. Both are untrusted, and validated first. */
export interface LabelOptions {
  /**
   * Catalogue snapshots whose entries have a `label`, the same shape
   * {@link validateLogbook} takes. A code is printed with its label when the
   * snapshot gives one, and as the bare code otherwise.
   */
  readonly catalogues?: unknown;
  /** Descriptions of crop delimitations, such as `{ dgc: "5", label: "Pol. 5, par. 120: trigo blando" }`. */
  readonly dgcs?: unknown;
}

/** `2027-01-15` becomes `15/01/2027`. */
const date = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** A period, or a single day when it starts and ends on the same day. */
const period = (start: string, end: string): string =>
  start === end ? date(start) : `${date(start)} – ${date(end)}`;

/** A number with a decimal comma, as Spanish documents write it, and no grouping. */
const number = (value: number): string => String(value).replace(".", ",");

const yesNo = (value: boolean): string => (value ? "Sí" : "No");

/** The lines of one cell, leaving out what is absent. */
const lines = (items: ReadonlyArray<string | undefined>): Cell =>
  Object.freeze(items.filter((item): item is string => item !== undefined && item !== ""));

/** Prints catalogue codes with their labels, when the snapshot gives them. */
export class Labeller {
  readonly catalogues: Catalogues;
  readonly dgcLabels: DgcLabels;
  readonly declared: ReadonlyMap<string, CropDelimitation>;

  constructor(
    catalogues: Catalogues,
    dgcLabels: DgcLabels,
    declared: ReadonlyMap<string, CropDelimitation>,
  ) {
    this.catalogues = catalogues;
    this.dgcLabels = dgcLabels;
    this.declared = declared;
  }

  /** `label (code)`, or the code alone. Unescaped. */
  label(catalogue: CatalogueName, code: number | string): string {
    const label = this.catalogues.get(catalogue)?.get(codeKey(code))?.label;
    return label === undefined ? String(code) : `${label} (${code})`;
  }

  /** `label (code)`, or the code after a word that names it, for a code that is text. */
  named(catalogue: CatalogueName, code: string, word: string): string {
    const label = this.catalogues.get(catalogue)?.get(codeKey(code))?.label;
    return label === undefined ? `${word} ${code}` : `${label} (${code})`;
  }

  /** Like {@link Labeller.label}, for an optional code. */
  code(catalogue: CatalogueName, code: number | string | undefined): string | undefined {
    return code === undefined ? undefined : this.label(catalogue, code);
  }

  /**
   * A code and the record's own words for it (ADR 0012): `label (code)`,
   * with the snapshot's label first and the record's after it; the code
   * alone; or, without a code, the record's words. Unescaped.
   */
  coded(
    catalogue: CatalogueName,
    code: number | string | undefined,
    words: string | undefined,
  ): string | undefined {
    if (code === undefined) {
      return words;
    }
    const label = this.catalogues.get(catalogue)?.get(codeKey(code))?.label ?? words;
    return label === undefined ? String(code) : `${label} (${code})`;
  }

  codes(catalogue: CatalogueName, codes: readonly number[] | undefined): string[] {
    return (codes ?? []).map((code) => this.label(catalogue, code));
  }

  /** A crop delimitation, described by the application or, if declared here, by its SIGPAC reference. */
  dgc(reference: DgcReference): string {
    if ("dgc" in reference) {
      const base = this.dgcLabels.dgc.get(reference.dgc) ?? `DGC ${reference.dgc}`;
      return reference.cropRecord === undefined
        ? base
        : `${base} (cultivo del registro ${reference.cropRecord})`;
    }
    const label = this.dgcLabels.declaredDgc.get(reference.declaredDgc);
    if (label !== undefined) {
      return label;
    }
    const declared = this.declared.get(reference.declaredDgc);
    return declared === undefined
      ? `DGC propia ${reference.declaredDgc}`
      : `${sigpac(declared)}: ${this.crop(declared)}`;
  }

  /** A declared crop delimitation's crop and variety: Annex III, Part I, B.e. */
  crop(d: CropDelimitation): string {
    return [
      this.coded("crop", d.crop, d.cropLabel),
      this.coded("variety", d.variety, d.varietyLabel),
    ]
      .filter((part) => part !== undefined)
      .join(" / ");
  }

  /** A crop delimitation with the area concerned. */
  dgcWithArea(reference: DgcWithArea): string {
    const area = reference.area === undefined ? "" : `, ${number(reference.area)} ha`;
    return `${this.dgc(reference)}${area}`;
  }
}

const sigpacText = (s: CropDelimitation["sigpac"]): string =>
  `SIGPAC ${s.province}:${s.municipality}:${s.aggregate}:${s.zone}:${s.polygon}:${s.parcel}:${s.enclosure}`;

const sigpac = (d: CropDelimitation): string => {
  const s = d.sigpac;
  return `SIGPAC ${s.province}:${s.municipality}:${s.aggregate}:${s.zone}:${s.polygon}:${s.parcel}:${s.enclosure}`;
};

/** Compares two ISO dates, which sort as text. */
const compareDates = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Records in date order, then by identifier, leaving out deletion requests. */
const ordered = <T extends { readonly id: number; readonly deleted?: boolean }>(
  records: readonly T[] | undefined,
  dateOf: (record: T) => string,
): T[] =>
  (records ?? [])
    .filter((record) => record.deleted !== true)
    .sort((a, b) => compareDates(dateOf(a), dateOf(b)) || a.id - b.id);

const equipment = (
  e: (Equipment | ApplicatorEquipment) & { readonly reganip?: string; readonly regfer?: string },
): string =>
  e.roma !== undefined
    ? `ROMA ${e.roma}`
    : e.reganip !== undefined
      ? `REGANIP ${e.reganip}`
      : e.regfer !== undefined
        ? `REGFER ${e.regfer}`
        : `${e.unregisteredId}`;

const PROTECTED_AREA = { none: "No", partial: "Parcialmente", whole: "Totalmente" } as const;
const LAND_USE = { crop: "Cultivo", pasture: "Pastos", forestry: "Forestal" } as const;

function staffRow(m: StaffMember): Cell[] {
  return [
    lines([m.name]),
    lines([m.nif]),
    lines([m.ropo === undefined ? undefined : `ROPO ${m.ropo}`]),
    lines([m.qualification === "adviser" ? "Asesor" : "Usuario profesional"]),
  ];
}

const waterRow = (kind: string, w: WaterSource): Cell[] => [
  lines([kind]),
  lines([w.name]),
  lines([w.distance === undefined ? undefined : number(w.distance)]),
];

function ownEquipmentRow(e: OwnEquipment): Cell[] {
  return [
    lines([e.name]),
    lines([
      e.roma === undefined ? undefined : `ROMA ${e.roma}`,
      e.censusReference === undefined ? undefined : `Censo ${e.censusReference}`,
    ]),
    lines([e.acquiredOn === undefined ? undefined : date(e.acquiredOn)]),
    lines([e.lastInspectedOn === undefined ? undefined : date(e.lastInspectedOn)]),
  ];
}

function parcelRow(p: Parcel, l: Labeller): Cell[] {
  return [
    lines([`Parcela ${p.number}`]),
    lines([sigpacText(p.sigpac)]),
    lines([number(p.area)]),
    lines([
      l.label("sigpacUse", p.sigpacUse),
      LAND_USE[p.landUse],
      l.coded("crop", p.crop, p.cropLabel),
      l.coded("variety", p.variety, p.varietyLabel),
    ]),
    lines([
      p.irrigated ? "Regadío" : "Secano",
      l.coded("irrigationSystem", p.irrigationSystem, p.irrigationSystemLabel),
      p.protectedCultivation ? "Protegido" : "Al aire libre",
      p.protectionType,
    ]),
    lines([p.certification]),
  ];
}

const METALS = [
  ["Cd", "cadmium"],
  ["Cu", "copper"],
  ["Ni", "nickel"],
  ["Pb", "lead"],
  ["Zn", "zinc"],
  ["Hg", "mercury"],
  ["Cr", "chromium"],
] as const;

function soilRow(a: SoilAnalysis, l: Labeller): Cell[] {
  const metal = (symbol: string, value: number | undefined): string | undefined =>
    value === undefined ? undefined : `${symbol}: ${number(value)}`;
  const percent = (name: string, value: number | undefined): string | undefined =>
    value === undefined ? undefined : `${name}: ${number(value)} %`;
  return [
    lines([date(a.date)]),
    lines(
      a.source === "map"
        ? ["Mapas o registros provinciales"]
        : [
            "Análisis",
            l.code("analysedMaterial", a.material),
            a.laboratory,
            a.laboratoryNif === undefined ? undefined : `NIF ${a.laboratoryNif}`,
            a.reportNumber === undefined ? undefined : `Boletín ${a.reportNumber}`,
          ],
    ),
    lines((a.dgcs ?? []).map((dgc) => l.dgc(dgc))),
    lines([a.ph === undefined ? undefined : number(a.ph)]),
    lines([a.organicMatter === undefined ? undefined : number(a.organicMatter)]),
    lines([a.phosphorus === undefined ? undefined : number(a.phosphorus)]),
    lines([a.potassium === undefined ? undefined : number(a.potassium)]),
    lines([
      percent("N total", a.nitrogen),
      percent("Arena", a.sand),
      percent("Limo", a.silt),
      percent("Arcilla", a.clay),
      a.conductivity === undefined ? undefined : `Conductividad: ${number(a.conductivity)} dS/m`,
      ...l.codes("analysisType", a.analysisTypes),
      ...l.codes("analysedSubstance", a.substances),
    ]),
    lines(METALS.map(([symbol, name]) => metal(symbol, a.heavyMetals?.[name]))),
  ];
}

function holdingRows(h: Logbook["holding"], l: Labeller): ReadonlyArray<readonly [string, string]> {
  const rows: Array<readonly [string, string | undefined]> = [
    ["Nombre de la explotación", h.name],
    ["Dirección", h.address],
    ["Código REA", h.reaCode],
    ["Código SIEX", h.siexCode],
    ["Titular", h.holderName],
    ["NIF del titular", h.holderNif],
    ["NIF de la unidad gestora", h.managingUnitNif],
    // Identifiers are written with a word that names them, so a spreadsheet
    // never reads one as a number (ADR 0007).
    [
      "Organismo pagador",
      h.payingAgency === undefined ? undefined : l.named("payingAgency", h.payingAgency, "Código"),
    ],
    [
      "Entidad de asesoramiento",
      h.advisoryEntity === undefined
        ? undefined
        : [h.advisoryEntity.name, h.advisoryEntity.registration].filter(Boolean).join(", "),
    ],
    [
      "En zonas protegidas (art. 35)",
      h.protectedArea === undefined ? undefined : PROTECTED_AREA[h.protectedArea],
    ],
  ];
  return rows.filter((row): row is readonly [string, string] => row[1] !== undefined);
}

function delimitationsTable(records: readonly CropDelimitation[], l: Labeller): Table {
  return {
    file: "parcelas-declaradas",
    title: "Parcelas declaradas por la explotación",
    headers: [
      "Código",
      "Referencia SIGPAC",
      "Referencia catastral",
      "Superficie (ha)",
      "Cultivo y variedad",
      "Sistema de cultivo",
      "Vigencia",
    ],
    rows: records
      .filter((d) => d.deleted !== true)
      .map((d) => [
        lines([`DGC propia ${d.code}`]),
        lines([sigpac(d)]),
        lines([d.cadastralReference]),
        lines([d.area === undefined ? undefined : number(d.area)]),
        lines([
          l.coded("crop", d.crop, d.cropLabel),
          l.coded("variety", d.variety, d.varietyLabel),
        ]),
        lines([d.irrigated ? "Regadío" : "Secano", l.code("croppingSystem", d.croppingSystem)]),
        lines([d.to === undefined ? `Desde ${date(d.from)}` : period(d.from, d.to)]),
      ]),
  };
}

/** The problems a treatment targets, of whichever kinds its record has, then those in words. */
const targetLines = (l: Labeller, t: TreatmentTargets): string[] => [
  ...l.codes("disease", t.diseases),
  ...l.codes("pest", t.pests),
  ...l.codes("weed", t.weeds),
  ...l.codes("growthRegulator", t.regulators),
  ...(t.labels ?? []),
];

/** Who applied a treatment, and who advised it. */
const peopleLines = (
  applicators: ReadonlyArray<{ readonly ropo: string }>,
  adviser: TreatmentAdviser | undefined,
): Array<string | undefined> => [
  ...applicators.map((a) => `Aplicador: ROPO ${a.ropo}`),
  adviser === undefined
    ? undefined
    : `Asesor: ROPO ${adviser.ropo}${adviser.date === undefined ? "" : `, ${date(adviser.date)}`}`,
];

/** A product by its trade name, with its registration number or its exceptional authorisation. */
const productName = (
  l: Labeller,
  p: Pick<TreatmentProduct, "registrationNumber" | "activeSubstance" | "type"> & {
    readonly tradeName?: string;
  },
): string => {
  const detail =
    p.registrationNumber !== undefined
      ? `nº de registro ${p.registrationNumber}`
      : l.code("exceptionalAuthorisation", p.activeSubstance);
  // Seed bought already treated may come with no trade name, and a record
  // validated for Annex III with no product type. Validation guarantees at
  // least one of: a trade name, a product type, a registration number or an
  // exceptional authorisation.
  const name =
    p.tradeName ??
    (p.type === undefined ? undefined : `Producto de tipo ${l.label("productType", p.type)}`);
  if (name === undefined) {
    // Known only by its registration number or exceptional authorisation.
    return p.registrationNumber === undefined ? `Autorización excepcional ${detail}` : `${detail}`;
  }
  return detail === undefined ? name : `${name} (${detail})`;
};

/** A value and its unit, by code or in words. */
const withUnit = (
  l: Labeller,
  value: number,
  unit: number | undefined,
  unitLabel: string | undefined,
): string => [number(value), l.coded("unit", unit, unitLabel)].filter(Boolean).join(" ");

/** A product's dose or quantity. Validation guarantees it has one, and not both. */
const productAmount = (
  l: Labeller,
  p: Pick<TreatmentProduct, "dose" | "quantity" | "unit" | "unitLabel">,
) =>
  p.dose === undefined
    ? `Cantidad: ${withUnit(l, p.quantity as number, p.unit, p.unitLabel)}`
    : `Dosis: ${withUnit(l, p.dose, p.unit, p.unitLabel)}`;

/** Why a treatment was applied, one justification per line. */
const justificationLines = (l: Labeller, justifications: readonly number[] | undefined): string[] =>
  l.codes("justification", justifications).map((j) => `Justificación: ${j}`);

function treatmentRow(t: Treatment, l: Labeller): Cell[] {
  const targets = targetLines(l, t.targets);
  const people = peopleLines(t.applicators, t.adviser);
  const products = [
    ...(t.products ?? []).map((p) => productName(l, p)),
    t.otherMeasure === undefined
      ? undefined
      : `Otra medida: ${l.coded("protectionMeasure", t.otherMeasure.type, t.otherMeasure.label)}`,
  ];
  const amounts = [
    ...(t.products ?? []).map((p) => productAmount(l, p)),
    t.otherMeasure?.quantity === undefined
      ? undefined
      : withUnit(l, t.otherMeasure.quantity, t.otherMeasure.unit, t.otherMeasure.unitLabel),
  ];
  const equipmentLines = t.applicators.map(
    (a) => `${equipment(a.equipment)}${a.equipment.manual ? ", aplicación manual" : ""}`,
  );
  const notes = [
    ...justificationLines(l, t.justifications),
    t.dryingDate === undefined ? undefined : `Fecha seca: ${date(t.dryingDate)}`,
    t.notes,
  ];
  return [
    lines([period(t.start, t.end), t.time]),
    lines(t.dgcs.map((dgc) => l.dgc(dgc))),
    lines(targets),
    lines(people),
    lines(t.dgcs.map((dgc) => (dgc.area === undefined ? "Toda la DGC" : `${number(dgc.area)} ha`))),
    lines(products),
    lines(equipmentLines),
    lines(amounts),
    lines([l.coded("efficacy", t.efficacy, t.efficacyLabel)]),
    lines(notes),
  ];
}

function treatedSeedRow(u: TreatedSeedUse, l: Labeller): Cell[] {
  return [
    lines([date(u.date)]),
    lines([l.coded("crop", u.crop, u.cropLabel)]),
    lines([l.coded("seedTreatment", u.treatment, u.treatmentLabel)]),
    lines([
      u.lot === undefined ? undefined : `Lote ${u.lot}`,
      u.quantity === undefined ? undefined : `${number(u.quantity)} kg`,
    ]),
    lines((u.products ?? []).map((p) => productName(l, p))),
    lines((u.products ?? []).map((p) => productAmount(l, p))),
    lines([l.coded("efficacy", u.efficacy, u.efficacyLabel)]),
    lines([u.notes]),
  ];
}

function postHarvestRow(t: PostHarvestTreatment, l: Labeller): Cell[] {
  return [
    lines([date(t.date)]),
    lines([
      [
        l.coded("plantProduct", t.product, t.productLabel),
        t.quantity === undefined ? undefined : `${number(t.quantity)} kg`,
      ]
        .filter(Boolean)
        .join(", "),
    ]),
    lines(targetLines(l, t.targets)),
    lines(peopleLines(t.applicators, t.adviser)),
    lines(t.products.map((p) => productName(l, p))),
    lines(t.applicators.map((a) => equipment(a.equipment))),
    lines(t.products.map((p) => productAmount(l, p))),
    lines([l.coded("efficacy", t.efficacy, t.efficacyLabel)]),
    lines([...justificationLines(l, t.justifications), t.notes]),
  ];
}

function premisesRow(t: PremisesTreatment, l: Labeller): Cell[] {
  return [
    lines([date(t.date)]),
    lines(t.buildings.map((b) => `Edificación ${b.building}`)),
    lines(targetLines(l, t.targets)),
    lines(peopleLines(t.applicators, t.adviser)),
    lines(
      t.buildings.map((b) =>
        b.volume === undefined ? "Toda la edificación" : withUnit(l, b.volume, b.unit, b.unitLabel),
      ),
    ),
    lines(t.products.map((p) => productName(l, p))),
    lines(t.applicators.map((a) => equipment(a.equipment))),
    lines(t.products.map((p) => productAmount(l, p))),
    lines([l.coded("efficacy", t.efficacy, t.efficacyLabel)]),
    lines([...justificationLines(l, t.justifications), t.notes]),
  ];
}

const shares = (
  l: Labeller,
  catalogue: CatalogueName,
  list: readonly NutrientShare[] | undefined,
): string[] =>
  (list ?? []).map((share) =>
    share.percent === undefined
      ? `${l.coded(catalogue, share.type, share.label)}`
      : `${l.coded(catalogue, share.type, share.label)}: ${number(share.percent)} %`,
  );

function fertilisationRow(f: Fertilisation, l: Labeller): Cell[] {
  const m = f.material;
  const a = f.application;
  const g = f.fertigation;
  const supplier = [
    m?.supplierName,
    m?.rega === undefined ? undefined : `REGA ${m.rega}`,
    m?.supplierNif === undefined ? undefined : `NIF ${m.supplierNif}`,
    m?.nima === undefined ? undefined : `NIMA ${m.nima}`,
  ];
  const water =
    g === undefined
      ? []
      : [
          g.quantity === undefined
            ? undefined
            : `Agua: ${withUnit(l, g.quantity, g.unit, g.unitLabel)}`,
          g.dose === undefined
            ? undefined
            : `Dosis de riego: ${withUnit(l, g.dose, g.unit, g.unitLabel)}`,
          g.nitrogenDose === undefined
            ? undefined
            : `N nítrico: ${withUnit(l, g.nitrogenDose, g.nitrogenUnit, g.nitrogenUnitLabel)}`,
          g.phosphorusDose === undefined
            ? undefined
            : `P₂O₅: ${withUnit(l, g.phosphorusDose, g.phosphorusUnit, g.phosphorusUnitLabel)}`,
        ];
  return [
    lines([period(f.start, f.end)]),
    lines(f.dgcs.map((dgc) => l.dgcWithArea(dgc))),
    lines([l.coded("fertilisationType", a?.type, a?.typeLabel)]),
    lines([
      l.coded("fertiliserMaterial", m?.type, m?.typeLabel),
      l.code("fertiliserMaterialDetail", m?.detail),
      a?.productName,
    ]),
    lines(supplier),
    lines([
      l.coded("fertiliserApplicationMethod", a?.method, a?.methodLabel),
      g === undefined
        ? undefined
        : `Fertirrigación: ${l.coded("irrigationSystem", g.irrigationSystem, g.irrigationSystemLabel)}`,
    ]),
    lines([f.equipment === undefined ? undefined : equipment(f.equipment)]),
    lines([
      ...shares(l, "macronutrient", m?.macronutrients),
      ...shares(l, "micronutrient", m?.micronutrients),
    ]),
    lines([
      a?.sewageSludge === true ? "Lodos de depuración" : undefined,
      ...shares(l, "heavyMetal", m?.heavyMetals),
    ]),
    lines([a === undefined ? undefined : withUnit(l, a.dose, a.unit, a.unitLabel)]),
    lines([a?.serviceCompany === undefined ? undefined : `REGFER ${a.serviceCompany}`]),
    lines(water),
  ];
}

function irrigationRow(r: Irrigation, l: Labeller): Cell[] {
  return [
    lines([period(r.start, r.end)]),
    lines(r.dgcs.map((dgc) => l.dgcWithArea(dgc))),
    lines([l.coded("irrigationSystem", r.system, r.systemLabel)]),
    lines([withUnit(l, r.quantity, r.unit, r.unitLabel)]),
    lines(l.codes("waterOrigin", r.waterOrigins)),
    lines([
      r.meter === undefined ? undefined : `Contador ${r.meter}`,
      l.code("energyType", r.energyType),
    ]),
    lines(l.codes("irrigationGoodPractice", r.goodPractices)),
  ];
}

function planRow(p: FertilisationPlan, l: Labeller): Cell[] {
  return [
    lines([date(p.generatedOn)]),
    lines(p.dgcs.map((dgc) => l.dgc(dgc))),
    lines([l.coded("crop", p.previousCrop, p.previousCropLabel)]),
    lines([number(p.yieldTarget)]),
    lines([number(p.nitrogenNeed)]),
    lines([number(p.phosphorusNeed)]),
    lines([number(p.potassiumNeed)]),
    lines([yesNo(p.toolUsed)]),
  ];
}

/** A crop delimitation with the area concerned and the soil covers on it. */
const coveredDgc = (l: Labeller, dgc: CoveredDgc): string => {
  const covers = l.codes("coverType", dgc.covers);
  return covers.length === 0
    ? l.dgcWithArea(dgc)
    : `${l.dgcWithArea(dgc)}; cubierta: ${covers.join(", ")}`;
};

/** The machines used in an activity, one per line. */
const machineryLines = (l: Labeller, list: readonly Machinery[] | undefined): string[] =>
  (list ?? []).map(
    (m) =>
      `${l.named("machineryTypeUne", m.machineryTypeUne, "UNE")}: ${number(m.power)} ${l.label("unit", m.powerUnit)}, ${l.label("energyType", m.energyType)}, ${m.repetitions} × ${number(m.duration)} h/ha`,
  );

const amount = (name: string, value: number | undefined, unit = ""): string | undefined =>
  value === undefined ? undefined : `${name}: ${number(value)}${unit}`;

const flag = (name: string, value: boolean | undefined): string | undefined =>
  value === undefined ? undefined : `${name}: ${yesNo(value)}`;

function cropChangeRow(c: CropChange, l: Labeller): Cell[] {
  return [
    lines([l.dgc(c)]),
    lines([c.to === undefined ? `Desde ${date(c.from)}` : period(c.from, c.to)]),
    lines([l.code("crop", c.crop), l.code("variety", c.variety)]),
    lines([c.irrigated ? "Regadío" : "Secano", l.code("croppingSystem", c.croppingSystem)]),
  ];
}

function sowingRow(s: Sowing, l: Labeller): Cell[] {
  return [
    lines([period(s.start, s.end)]),
    lines([
      s.kind === "sowing" ? "Siembra" : "Plantación",
      s.directSowing === true ? "Siembra directa" : undefined,
      s.reseeding === true ? "Resiembra" : undefined,
    ]),
    lines(s.dgcs.map((dgc) => l.dgcWithArea(dgc))),
    lines([
      amount("Semilla", s.quantity, " kg"),
      amount("Dosis de siembra", s.seedDose),
      amount("Unidades de siembra de remolacha", s.beetUnits),
      s.plantingFrame === undefined ? undefined : `Marco de plantación: ${s.plantingFrame}`,
      amount("Densidad", s.plantingDensity, " plantas/ha"),
    ]),
    lines([
      flag("Tratado", s.materialTreated),
      flag("Adquirido", s.materialAcquired),
      s.acquiredOn === undefined ? undefined : `Fecha de adquisición: ${date(s.acquiredOn)}`,
      s.lot === undefined ? undefined : `Lote ${s.lot}`,
    ]),
    lines([s.floodingDate === undefined ? undefined : date(s.floodingDate)]),
    lines(machineryLines(l, s.machinery)),
  ];
}

function harvestRow(h: Harvest, l: Labeller): Cell[] {
  return [
    lines([period(h.start, h.end)]),
    lines([
      h.kind === "harvest" ? "Cosecha o recolección" : "Siega",
      h.leftUnharvested ? "Sin cosechado por razones medioambientales" : undefined,
    ]),
    lines(
      h.dgcs.map((dgc) =>
        dgc.product === undefined
          ? coveredDgc(l, dgc)
          : `${coveredDgc(l, dgc)}; producto: ${l.label("plantProduct", dgc.product)}`,
      ),
    ),
    lines([
      h.quantity === undefined
        ? undefined
        : [number(h.quantity), l.code("unit", h.unit)].filter(Boolean).join(" "),
    ]),
    lines(l.codes("harvestPurpose", h.purposes)),
    lines([
      ...l.codes("cropResidueDestination", h.residueDestinations),
      flag("Restos segados depositados en el suelo", h.residuesLeftOnSoil),
    ]),
    lines([
      flag("Semillas para siembra", h.seedsObtained),
      flag("Plantas o plantones para plantación", h.plantsObtained),
    ]),
    lines(machineryLines(l, h.machinery)),
  ];
}

function fieldOperationRow(o: FieldOperation, l: Labeller): Cell[] {
  return [
    lines([period(o.start, o.end)]),
    lines(o.dgcs.map((dgc) => coveredDgc(l, dgc))),
    lines([l.code("fieldOperationType", o.type)]),
    lines([
      flag("Restos de desbroce depositados en el suelo", o.clearingResiduesLeftOnSoil),
      flag("Restos de poda depositados en el suelo", o.pruningResiduesLeftOnSoil),
    ]),
    lines(machineryLines(l, o.machinery)),
  ];
}

function soilCoverRow(c: SoilCover, l: Labeller): Cell[] {
  return [
    lines([date(c.establishedOn)]),
    lines(c.dgcs.map((dgc) => l.dgc(dgc))),
    lines([l.code("coverType", c.type)]),
    lines([c.width === undefined ? undefined : number(c.width)]),
    lines([c.freeCanopyWidth === undefined ? undefined : number(c.freeCanopyWidth)]),
  ];
}

function grazingRow(g: Grazing, l: Labeller): Cell[] {
  return [
    lines([period(g.start, g.end)]),
    lines(g.dgcs.map((dgc) => coveredDgc(l, dgc))),
    lines([flag("Propios", g.ownAnimals), flag("De terceros", g.thirdPartyAnimals)]),
    lines(
      (g.animals ?? []).map(
        (a) => `REGA ${a.rega}: ${a.count} × ${l.label("animalSpecies", a.species)}`,
      ),
    ),
  ];
}

const SALE_KIND = { marketed: "Cosecha comercializada", direct: "Venta directa" } as const;

function saleRow(v: Sale, l: Labeller): Cell[] {
  return [
    lines([period(v.start, v.end)]),
    lines([l.code("plantProduct", v.product)]),
    lines([v.kind === undefined ? undefined : SALE_KIND[v.kind]]),
    lines([`${number(v.quantity)} ${l.label("unit", v.unit)}`]),
  ];
}

/** The date an energy use is ordered and checked by: its start or, without one, its end. */
const energyDate = (e: EnergyUse): string => e.start ?? e.end ?? "";

function energyRow(e: EnergyUse, l: Labeller): Cell[] {
  return [
    lines([
      e.start !== undefined && e.end !== undefined
        ? period(e.start, e.end)
        : e.start !== undefined
          ? `Desde ${date(e.start)}`
          : e.end === undefined
            ? undefined
            : `Hasta ${date(e.end)}`,
    ]),
    lines([l.code("crop", e.crop)]),
    lines([l.code("energyType", e.energyType)]),
    lines([
      e.quantity === undefined
        ? l.code("unit", e.unit)
        : [number(e.quantity), l.code("unit", e.unit)].filter(Boolean).join(" "),
    ]),
  ];
}

/**
 * The tables of what the CUE document holds and RD 1311/2012, Annex III,
 * Part I doesn't ask for. They are exported as CSV, and aren't part of the
 * printed logbook ([ADR 0010](../../docs/adr/0010-crop-activities.md)).
 */
export function tabulateExports(logbook: Logbook, l: Labeller): Table[] {
  const table = (
    file: string,
    title: string,
    headers: readonly string[],
    rows: readonly (readonly Cell[])[],
  ): Table => ({ file, title, headers, rows });
  // Changes of crop have no identifier: by date, then in the order given,
  // which a sort keeps for equal dates.
  const changes = [...(logbook.cropChanges ?? [])].sort((a, b) => compareDates(a.from, b.from));
  return [
    table(
      "medidas-preventivas",
      "Medidas preventivas y culturales (gestión integrada de plagas)",
      ["Medida preventiva o cultural"],
      (logbook.preventiveMeasures ?? []).map((code) => [
        lines([l.label("preventiveMeasure", code)]),
      ]),
    ),
    table(
      "cambios-de-cultivo",
      "Cambios de cultivo",
      ["Parcela", "Vigencia", "Cultivo y variedad", "Sistema de cultivo"],
      changes.map((change) => cropChangeRow(change, l)),
    ),
    table(
      "siembra",
      "Siembra y plantación",
      [
        "Fecha",
        "Tipo",
        "Parcela y superficie",
        "Material vegetal",
        "Origen del material",
        "Fecha de inundación",
        "Maquinaria",
      ],
      ordered(logbook.sowings, (s) => s.start).map((s) => sowingRow(s, l)),
    ),
    table(
      "labores",
      "Labores culturales",
      ["Fecha", "Parcela y superficie", "Labor", "Restos", "Maquinaria"],
      ordered(logbook.fieldOperations, (o) => o.start).map((o) => fieldOperationRow(o, l)),
    ),
    table(
      "cosecha",
      "Cosecha, recolección y siega",
      [
        "Fecha",
        "Tipo",
        "Parcela, superficie y producto",
        "Cantidad",
        "Finalidad",
        "Restos vegetales",
        "Material obtenido",
        "Maquinaria",
      ],
      ordered(logbook.harvests, (h) => h.start).map((h) => harvestRow(h, l)),
    ),
    table(
      "cubierta",
      "Cubierta del suelo",
      [
        "Fecha de establecimiento",
        "Parcela",
        "Tipo de cobertura",
        "Anchura de la cubierta (m)",
        "Anchura libre de la proyección de copa (m)",
      ],
      ordered(logbook.soilCovers, (c) => c.establishedOn).map((c) => soilCoverRow(c, l)),
    ),
    table(
      "pastoreo",
      "Pastoreo",
      ["Fecha", "Parcela y superficie", "Animales", "Ganado"],
      ordered(logbook.grazings, (g) => g.start).map((g) => grazingRow(g, l)),
    ),
    table(
      "ventas",
      "Cosecha comercializada y venta directa",
      ["Fecha", "Producto vegetal", "Tipo de venta", "Cantidad"],
      ordered(logbook.sales, (v) => v.start).map((v) => saleRow(v, l)),
    ),
    table(
      "energia",
      "Energía utilizada",
      ["Fecha", "Cultivo", "Tipo de energía", "Cantidad"],
      ordered(logbook.energyUses, energyDate).map((e) => energyRow(e, l)),
    ),
  ];
}

/**
 * The printed logbook as tables: the holding, then one table per kind of
 * record that Annex III, Part I asks for.
 */
export function tabulate(logbook: Logbook, l: Labeller): Tabulated {
  const table = (
    file: string,
    title: string,
    headers: readonly string[],
    rows: readonly (readonly Cell[])[],
  ): Table => ({ file, title, headers, rows });
  const tables: Table[] = [
    table(
      "tratamientos",
      "B. Tratamientos fitosanitarios",
      [
        "a. Fecha",
        "b. Parcela y cultivo (e)",
        "c. Plaga o problema",
        "d. Aplicador y asesor",
        "f. Superficie tratada",
        "g. Producto o medida",
        "h. Equipo",
        "i. Cantidad",
        "j. Eficacia",
        "k. Observaciones",
      ],
      ordered(logbook.treatments, (t) => t.start).map((t) => treatmentRow(t, l)),
    ),
    table(
      "semilla-tratada",
      "B. Uso de semilla tratada",
      [
        "a. Fecha",
        "e. Cultivo",
        "Tratamiento de la semilla",
        "Lote y cantidad de semilla",
        "g. Producto",
        "i. Cantidad",
        "j. Eficacia",
        "k. Observaciones",
      ],
      ordered(logbook.treatedSeedUses, (u) => u.date).map((u) => treatedSeedRow(u, l)),
    ),
    table(
      "tratamientos-postcosecha",
      "B. Tratamientos postcosecha",
      [
        "a. Fecha",
        "Producto vegetal tratado",
        "c. Plaga o problema",
        "d. Aplicador y asesor",
        "g. Producto",
        "h. Equipo",
        "i. Cantidad",
        "j. Eficacia",
        "k. Observaciones",
      ],
      ordered(logbook.postHarvestTreatments, (t) => t.date).map((t) => postHarvestRow(t, l)),
    ),
    table(
      "tratamientos-edificaciones",
      "B. Tratamientos de edificaciones e instalaciones",
      [
        "a. Fecha",
        "b. Local tratado",
        "c. Plaga o problema",
        "d. Aplicador y asesor",
        "f. Volumen tratado",
        "g. Producto",
        "h. Equipo",
        "i. Cantidad",
        "j. Eficacia",
        "k. Observaciones",
      ],
      ordered(logbook.premisesTreatments, (t) => t.date).map((t) => premisesRow(t, l)),
    ),
    table(
      "fertilizacion",
      "C. Fertilización",
      [
        "a. Fecha",
        "b. Superficie",
        "c. Tipo de tratamiento",
        "d. Material",
        "e. Suministrador",
        "f. Forma de aplicación",
        "g. Máquina",
        "h. Valor agronómico",
        "i. Metales pesados",
        "j. Dosis",
        "k. Empresa de servicios",
        "l. Agua de riego",
      ],
      ordered(logbook.fertilisations, (f) => f.start).map((f) => fertilisationRow(f, l)),
    ),
    table(
      "riego",
      "C. Riego",
      [
        "Fecha",
        "Parcela y superficie",
        "Sistema de riego",
        "Agua aplicada",
        "Origen del agua",
        "Contador y energía",
        "Buenas prácticas",
      ],
      ordered(logbook.irrigations, (r) => r.start).map((r) => irrigationRow(r, l)),
    ),
    table(
      "plan-de-abonado",
      "Plan de abonado",
      [
        "Fecha",
        "Parcela",
        "Cultivo precedente",
        "Objetivo de producción (kg/ha)",
        "N (UF/ha)",
        "P₂O₅ (UF/ha)",
        "K₂O (UF/ha)",
        "Herramienta",
      ],
      ordered(logbook.fertilisationPlans, (p) => p.generatedOn).map((p) => planRow(p, l)),
    ),
  ];
  const h = logbook.holding;
  const delimitations = logbook.cropDelimitations ?? [];
  const partA: Table[] = [
    table(
      "personal",
      "A.1.c. Personal propio con carné de usuario profesional o asesor",
      ["Nombre", "NIF", "ROPO", "Condición"],
      (h.staff ?? []).map(staffRow),
    ),
    table(
      "agua-consumo-humano",
      "A.1.f y g. Agua para consumo humano",
      ["Tipo", "Nombre", "Distancia, fuera de la parcela (m)"],
      [
        ...(h.waterBodies ?? []).map((w) => waterRow("Masa de agua (art. 33.a)", w)),
        ...(h.abstractionPoints ?? []).map((w) => waterRow("Punto de captación (art. 33.b)", w)),
      ],
    ),
    table(
      "equipos-propios",
      "A.1.h. Equipos de aplicación propios",
      ["Equipo", "Registro o censo", "Fecha de adquisición", "Última inspección"],
      (h.ownEquipment ?? []).map(ownEquipmentRow),
    ),
    table(
      "parcelas",
      "A.2. Parcelas",
      [
        "a. Número",
        "b. Referencia SIGPAC",
        "c. Superficie (ha)",
        "d. Uso SIGPAC, aprovechamiento y cultivo",
        "e. Sistema de cultivo",
        "f. Certificación",
      ],
      [...(logbook.parcels ?? [])].sort((a, b) => a.number - b.number).map((p) => parcelRow(p, l)),
    ),
    ...(delimitations.length > 0 ? [delimitationsTable(delimitations, l)] : []),
    table(
      "suelo",
      "A.3. Características del suelo",
      [
        "Fecha",
        "Origen",
        "Parcela",
        "pH",
        "Materia orgánica (%)",
        "Fósforo asimilable (ppm)",
        "Potasio asimilable (ppm)",
        "Otros parámetros",
        "Metales pesados (mg/kg)",
      ],
      ordered(logbook.soilAnalyses, (a) => a.date).map((a) => soilRow(a, l)),
    ),
  ];
  tables.unshift(...partA);
  return {
    // Validation for either target guarantees one: the REA code for the CUE,
    // the holding's name for Annex III.
    title: `Cuaderno de explotación ${logbook.holding.reaCode ?? logbook.holding.name}`,
    holdingTitle: "A. Datos generales de la explotación",
    holding: holdingRows(logbook.holding, l),
    tables,
  };
}

/** Validates the label options and builds the labeller for a logbook. */
export function readLabeller(logbook: Logbook, options: LabelOptions): Result<Labeller> {
  const ctx = new Context();
  const snapshot = options.catalogues;
  const dgcs = options.dgcs;
  const catalogues =
    snapshot === undefined ? new Map() : readCatalogues(ctx, snapshot, ["options", "catalogues"]);
  const dgcLabels =
    dgcs === undefined
      ? { dgc: new Map(), declaredDgc: new Map() }
      : readDgcLabels(ctx, dgcs, ["options", "dgcs"]);
  if (ctx.issues.length > 0) {
    return { ok: false, issues: Object.freeze([...ctx.issues]) };
  }
  const declared = new Map((logbook.cropDelimitations ?? []).map((d) => [d.code, d] as const));
  return { ok: true, value: new Labeller(catalogues, dgcLabels, declared), issues: [] };
}
