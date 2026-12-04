/**
 * The CUE document, version 3.11.4, of Anexo VI "Interfaz Único Común"
 * (FEGA). Keys are written in the order of the official schema, which
 * `vendor/fega/cue-3.11.4/` holds, and only keys the schema declares.
 */
import type { Issue, PathSegment } from "../issues.ts";
import { type JsonValue, rawInteger, writeJson } from "../json.ts";
import type {
  Applicator,
  CoveredDgc,
  CropChange,
  CropDelimitation,
  DgcReference,
  DgcWithArea,
  EnergyUse,
  Fertigation,
  Fertilisation,
  FertilisationPlan,
  FertiliserEquipment,
  FieldOperation,
  Grazing,
  Harvest,
  Irrigation,
  Logbook,
  Machinery,
  NutrientShare,
  PostHarvestTreatment,
  PremisesTreatment,
  Sale,
  SoilAnalysis,
  SoilCover,
  Sowing,
  TreatedSeedUse,
  Treatment,
  TreatmentAdviser,
  TreatmentDgc,
  TreatmentEquipment,
  TreatmentProduct,
  TreatmentTargets,
} from "../model.ts";

type JsonObject = { readonly [key: string]: JsonValue };

/** Builds an object in the given key order, leaving out absent values and empty lists. */
const object = (entries: ReadonlyArray<readonly [string, JsonValue | undefined]>): JsonObject => {
  const out: Record<string, JsonValue> = {};
  for (const [key, value] of entries) {
    if (value !== undefined && !(Array.isArray(value) && value.length === 0)) {
      out[key] = value;
    }
  }
  return out;
};

/** `2027-01-15` becomes `15/01/2027`. */
const cueDate = (iso: string | undefined): string | undefined =>
  iso === undefined ? undefined : `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const raw = (digits: string | undefined): JsonValue | undefined =>
  digits === undefined ? undefined : rawInteger(digits);

const codes = (key: string, list: readonly number[] | undefined): JsonValue[] | undefined =>
  list?.map((code) => ({ [key]: code }));

/** `CodigoDGC`, `CodigoDGCAjena` and `CodigoCultivo`. */
const dgcKeys = (dgc: DgcReference): ReadonlyArray<readonly [string, JsonValue | undefined]> =>
  "dgc" in dgc
    ? [
        ["CodigoDGC", raw(dgc.dgc)],
        ["CodigoCultivo", raw(dgc.cropRecord)],
      ]
    : [["CodigoDGCAjena", raw(dgc.declaredDgc)]];

const dgcWithArea = (dgc: DgcWithArea): JsonObject =>
  object([...dgcKeys(dgc), ["Superficie", dgc.area]]);

const cropDelimitation = (d: CropDelimitation): JsonObject =>
  object([
    ["CodigoDGCAjena", rawInteger(d.code)],
    ["Borrar", d.deleted],
    ["ReferenciaCatastral", d.cadastralReference],
    ["Provincia", d.sigpac.province],
    ["Municipio", d.sigpac.municipality],
    ["Agregado", d.sigpac.aggregate],
    ["Zona", d.sigpac.zone],
    ["Poligono", d.sigpac.polygon],
    ["Parcela", d.sigpac.parcel],
    ["Recinto", d.sigpac.enclosure],
    ["Orden", d.order],
    ["Superficie", d.area],
    ["FechaAltaSuperficie", cueDate(d.areaFrom)],
    ["FechaBajaSuperficie", cueDate(d.areaTo)],
    ["FechaInicio", cueDate(d.from)],
    ["FechaFin", cueDate(d.to)],
    ["Cultivo", d.crop],
    ["Variedad", d.variety],
    ["SistemaExplotacion", d.irrigated ? "R" : "S"],
    ["SistCultivo", d.croppingSystem],
  ]);

const treatmentDgc = (dgc: TreatmentDgc): JsonObject =>
  object([
    ...dgcKeys(dgc),
    ["Superficie", dgc.area],
    ["EstadoFenologico", dgc.phenologicalStage],
    ["HuertaVivero", codes("Producto", dgc.nurseryProducts)],
    ["Cubiertas", codes("TipoCobertura", dgc.covers)],
  ]);

const listObject = (key: string, list: readonly number[] | undefined): JsonObject | undefined =>
  list === undefined || list.length === 0 ? undefined : { [key]: list };

/** `ProblematicaFito`, with the kinds of problem the block takes, which the model already limits. */
const targets = (t: TreatmentTargets): JsonObject =>
  object([
    ["Enfermedades", listObject("TipoEnfermedad", t.diseases)],
    ["ArtropodosGasteropodos", listObject("TipoPlaga", t.pests)],
    ["MalasHierbas", listObject("TipoMalaHierba", t.weeds)],
    ["ReguladoresOtros", listObject("TipoRegulador", t.regulators)],
  ]);

const treatmentEquipment = (e: TreatmentEquipment): JsonObject =>
  object([
    ["NumROMA", e.roma],
    ["NumREGANIP", e.reganip],
    ["EquipoPropio", e.own],
    ["IdEquipoAplicador", e.unregisteredId],
    ["PotenciaMaquinaria", e.power],
    ["UnidadesMedida", e.powerUnit],
    ["AplicacionManual", e.manual],
    ["TipoMaquinariaUNE", e.machineryTypeUne],
    ["TipoEnergia", e.energyType],
    ["NumRepeticiones", e.repetitions],
    ["Duracion", e.duration],
  ]);

const treatment = (t: Treatment): JsonObject =>
  object([
    ["IdAjenaTratamFito", t.id],
    ["Borrar", t.deleted],
    ["FechaInicio", cueDate(t.start)],
    ["FechaFin", cueDate(t.end)],
    ["HoraTratamiento", t.time],
    ["FechaSeca", cueDate(t.dryingDate)],
    [
      "Actividad",
      t.coverActivity === undefined ? undefined : t.coverActivity === "maintenance" ? 0 : 1,
    ],
    ["DGCs", t.dgcs.map(treatmentDgc)],
    ["ProblematicaFito", targets(t.targets)],
    ["Justificaciones", codes("JustAct", t.justifications)],
    [
      "OtrasActuacionesFito",
      t.otherMeasure === undefined
        ? undefined
        : object([
            ["TipoMedida", t.otherMeasure.type],
            ["Cantidad", t.otherMeasure.quantity],
            ["Unidad", t.otherMeasure.unit],
            ["NumRegistroMDF", t.otherMeasure.mdfRegistration],
            ["BuenasPracticas", t.otherMeasure.goodPractice],
          ]),
    ],
    [
      "ProductosFito",
      t.products?.map((p) =>
        object([
          ["TipoProducto", p.type],
          ["NumRegistro", p.registrationNumber],
          ["MateriaActiva", p.activeSubstance],
          ["Dosis", p.dose],
          ["Cantidad", p.quantity],
          ["Unidad", p.unit],
        ]),
      ),
    ],
    [
      "IdentificadorAplicador",
      t.applicators.map((a) =>
        object([
          ["AplicadorEmpresa", { NumROPO: a.ropo }],
          ["EquipoAplicador", treatmentEquipment(a.equipment)],
        ]),
      ),
    ],
    [
      "AsesorValidacion",
      t.adviser === undefined
        ? undefined
        : object([
            ["NumROPO", t.adviser.ropo],
            ["Confirmacion", t.adviser.confirmed],
            ["Fecha", cueDate(t.adviser.date)],
            ["Validacion", t.adviser.validated],
            ["Observaciones", t.adviser.notes],
            ["Contrato", t.adviser.contract],
          ]),
    ],
    ["Eficacia", t.efficacy],
    ["Observaciones", t.notes],
  ]);

const shares = (key: string, list: readonly NutrientShare[] | undefined): JsonValue[] | undefined =>
  list?.map((share) =>
    object([
      [key, share.type],
      ["Porcentaje", share.percent],
    ]),
  );

const fertiliserEquipment = (e: FertiliserEquipment): JsonObject =>
  object([
    ["NumROMA", e.roma],
    ["NumREGFER", e.regfer],
    ["EquipoPropio", e.own],
    ["IdEquipoAplicador", e.unregisteredId],
    ["PotenciaMaquinaria", e.power],
    ["UnidadesMedida", e.powerUnit],
    ["TipoMaquinariaUNE", e.machineryTypeUne],
    ["TipoEnergia", e.energyType],
    ["NumRepeticiones", e.repetitions],
    ["Duracion", e.duration],
  ]);

const fertigation = (f: Fertigation): JsonObject =>
  object([
    ["SistemaRiego", f.irrigationSystem],
    ["Cantidad", f.quantity],
    ["Unidad", f.unit],
    ["Dosis", f.dose],
    ["OrigenAgua", codes("IdOrigenAgua", f.waterOrigins)],
    ["NumContador", f.meter],
    ["DosisN", f.nitrogenDose],
    ["UnidadDosisN", f.nitrogenUnit],
    ["DosisP", f.phosphorusDose],
    ["UnidadDosisP", f.phosphorusUnit],
    ["TipoEnergia", f.energyType],
  ]);

const fertilisation = (f: Fertilisation): JsonObject =>
  object([
    ["IdAjenaFerti", f.id],
    ["Borrar", f.deleted],
    ["FechaInicio", cueDate(f.start)],
    ["FechaFin", cueDate(f.end)],
    ["GestionSostInsu", f.sustainableInputManagement],
    ["BuenasPracticas", codes("TipoBPF", f.goodPractices)],
    [
      "MaterialFertilizante",
      f.material === undefined
        ? undefined
        : object([
            ["Material", f.material.type],
            ["DetalleMaterial", f.material.detail],
            ["EmpresaSuministradora", f.material.supplierName],
            ["NifEmpresa", f.material.supplierNif],
            ["REGA", f.material.rega],
            ["NIMA", f.material.nima],
            ["TratamientoEstiercoles", f.material.manureTreatment],
            ["Macronutrientes", shares("TipoMacroN", f.material.macronutrients)],
            ["MetalesPesados", shares("TipoMetalP", f.material.heavyMetals)],
            ["Micronutrientes", shares("TipoMicroN", f.material.micronutrients)],
            ["Densidad", f.material.density],
            ["UnidadesMedida", f.material.densityUnit],
          ]),
    ],
    [
      "AplicacionMaterialFertilizante",
      f.application === undefined
        ? undefined
        : object([
            ["NombreProducto", f.application.productName],
            ["AplicacionLodos", f.application.sewageSludge],
            ["TipoFertilizacion", f.application.type],
            ["MetodoFertilizacion", f.application.method],
            ["Dosis", f.application.dose],
            ["Unidad", f.application.unit],
            ["EmpresaServicios", f.application.serviceCompany],
          ]),
    ],
    ["EquipoAplicador", f.equipment === undefined ? undefined : fertiliserEquipment(f.equipment)],
    ["BuenasPracticasRiego", codes("TipoBPR", f.irrigationGoodPractices)],
    ["Fertirrigacion", f.fertigation === undefined ? undefined : fertigation(f.fertigation)],
    ["DGCs", f.dgcs.map(dgcWithArea)],
  ]);

const fertilisationPlan = (p: FertilisationPlan): JsonObject =>
  object([
    ["IdAjenaPlan", p.id],
    ["Borrar", p.deleted],
    ["NecesidadUFN", p.nitrogenNeed],
    ["NecesidadUFP2O5", p.phosphorusNeed],
    ["NecesidadUFK2O", p.potassiumNeed],
    ["ObjetivoProduccion", p.yieldTarget],
    ["CultivoPrecedente", p.previousCrop],
    ["Herramienta", p.toolUsed],
    ["FechaGeneracion", cueDate(p.generatedOn)],
    ["DGCs", p.dgcs.map((dgc) => object(dgcKeys(dgc)))],
  ]);

const soilAnalysis = (a: SoilAnalysis): JsonObject => {
  const parameters = object([
    ["MateriaOrganica", a.organicMatter],
    ["Arena", a.sand],
    ["Limo", a.silt],
    ["Arcilla", a.clay],
    ["Ph", a.ph],
    ["FosforoAsimilable", a.phosphorus],
    ["PotasioAsimilable", a.potassium],
    ["NitrogenoTotal", a.nitrogen],
    ["Conductividad", a.conductivity],
  ]);
  return object([
    ["IdAjenaAna", a.id],
    ["Borrar", a.deleted],
    ["MaterialAnalizado", a.material],
    ["Fecha", cueDate(a.date)],
    ["Laboratorio", a.laboratory],
    ["Nif", a.laboratoryNif],
    ["NumBoletin", a.reportNumber],
    ["TiposAnalisis", codes("TipoAnalisis", a.analysisTypes)],
    ["TiposSustancias", codes("TipoSustancia", a.substances)],
    ["ParametrosSuelo", Object.keys(parameters).length === 0 ? undefined : parameters],
    ["DGCs", a.dgcs?.map((dgc) => object(dgcKeys(dgc)))],
  ]);
};

/** Laboratory analyses only: data from maps or registers isn't an activity. */
const analyses = (logbook: Logbook): readonly SoilAnalysis[] =>
  (logbook.soilAnalyses ?? []).filter((a) => a.source === "laboratory");

const irrigation = (r: Irrigation): JsonObject =>
  object([
    ["IdAjenaRiego", r.id],
    ["Borrar", r.deleted],
    ["FechaInicio", cueDate(r.start)],
    ["FechaFin", cueDate(r.end)],
    ["SistemaRiego", r.system],
    ["Cantidad", r.quantity],
    ["UnidadMedida", r.unit],
    ["OrigenAgua", codes("IdOrigenAgua", r.waterOrigins)],
    ["TipoEnergia", r.energyType],
    ["NumContador", r.meter],
    ["BuenasPracticasRiego", codes("TipoBPR", r.goodPractices)],
    ["DGCs", r.dgcs.map(dgcWithArea)],
  ]);

const cropChange = (c: CropChange): JsonObject =>
  object([
    ...dgcKeys(c),
    ["FechaInicio", cueDate(c.from)],
    ["FechaFin", cueDate(c.to)],
    ["Cultivo", c.crop],
    ["Variedad", c.variety],
    ["SistemaExplotacion", c.irrigated ? "R" : "S"],
    ["SistCultivo", c.croppingSystem],
  ]);

const machine = (m: Machinery): JsonObject =>
  object([
    ["TipoMaquinariaUNE", m.machineryTypeUne],
    ["PotenciaMaquinaria", m.power],
    ["UnidadesMedida", m.powerUnit],
    ["TipoEnergia", m.energyType],
    ["NumRepeticiones", m.repetitions],
    ["Duracion", m.duration],
  ]);

const coveredDgc = (dgc: CoveredDgc): JsonObject =>
  object([
    ...dgcKeys(dgc),
    ["Superficie", dgc.area],
    ["Cubiertas", codes("TipoCobertura", dgc.covers)],
  ]);

const sowing = (s: Sowing): JsonObject =>
  object([
    ["IdAjenaSiembraPlant", s.id],
    ["Borrar", s.deleted],
    ["SiembraPlantacion", s.kind === "sowing" ? 1 : 0],
    ["FechaInicio", cueDate(s.start)],
    ["FechaFin", cueDate(s.end)],
    ["SiembraDirecta", s.directSowing],
    ["DosisSiembra", s.seedDose],
    ["FechaInundacion", cueDate(s.floodingDate)],
    ["MaterialTratado", s.materialTreated],
    ["MaterialAdquirido", s.materialAcquired],
    ["FechaAdquisicion", cueDate(s.acquiredOn)],
    ["NumLote", s.lot],
    ["Resiembra", s.reseeding],
    ["DGCs", s.dgcs.map((dgc) => object([...dgcKeys(dgc), ["SuperficieCultivada", dgc.area]]))],
    ["Cantidad", s.quantity],
    ["MarcoPlantacion", s.plantingFrame],
    ["DensidadPlantacion", s.plantingDensity],
    ["UnidadesRemolacha", s.beetUnits],
    ["Maquinaria", s.machinery?.map(machine)],
  ]);

const harvest = (h: Harvest): JsonObject =>
  object([
    ["IdAjenaCosecha", h.id],
    ["Borrar", h.deleted],
    ["CosechaSiega", h.kind === "harvest" ? 1 : 0],
    ["FechaInicio", cueDate(h.start)],
    ["FechaFin", cueDate(h.end)],
    ["Cantidad", h.quantity],
    ["Unidad", h.unit],
    [
      "DGCs",
      h.dgcs.map((dgc) =>
        object([
          ...dgcKeys(dgc),
          ["ProductoCosechado", dgc.product],
          ["Superficie", dgc.area],
          ["Cubiertas", codes("TipoCobertura", dgc.covers)],
        ]),
      ),
    ],
    ["FinalidadCosecha", codes("IdFinalidad", h.purposes)],
    ["DestinoRestoVeg", codes("IdDestinoRest", h.residueDestinations)],
    ["SemillasSiembra", h.seedsObtained],
    ["Plantas", h.plantsObtained],
    ["SinCosechado", h.leftUnharvested],
    ["DepositadoSuelo", h.residuesLeftOnSoil],
    ["Maquinaria", h.machinery?.map(machine)],
  ]);

const fieldOperation = (o: FieldOperation): JsonObject =>
  object([
    ["IdAjenaLabor", o.id],
    ["Borrar", o.deleted],
    ["FechaInicio", cueDate(o.start)],
    ["FechaFin", cueDate(o.end)],
    ["TipoLabor", o.type],
    ["DepositadoSueloDesb", o.clearingResiduesLeftOnSoil],
    ["DepositadoSueloPoda", o.pruningResiduesLeftOnSoil],
    ["Maquinaria", o.machinery?.map(machine)],
    ["DGCs", o.dgcs.map(coveredDgc)],
  ]);

/** A product of a treatment away from the land, or of treated seed. */
const product = (p: Omit<TreatmentProduct, "tradeName">): JsonObject =>
  object([
    ["TipoProducto", p.type],
    ["NumRegistro", p.registrationNumber],
    ["MateriaActiva", p.activeSubstance],
    ["Dosis", p.dose],
    ["Cantidad", p.quantity],
    ["Unidad", p.unit],
  ]);

const applicator = (a: Applicator): JsonObject =>
  object([
    ["AplicadorEmpresa", { NumROPO: a.ropo }],
    [
      "EquipoAplicador",
      object([
        ["NumROMA", a.equipment.roma],
        ["NumREGANIP", a.equipment.reganip],
        ["EquipoPropio", a.equipment.own],
        ["IdEquipoAplicador", a.equipment.unregisteredId],
      ]),
    ],
  ]);

/** `AsesorValidacion` away from the land: the same fields as a treatment's, in another order. */
const adviser = (a: TreatmentAdviser | undefined): JsonObject | undefined =>
  a === undefined
    ? undefined
    : object([
        ["NumROPO", a.ropo],
        ["Fecha", cueDate(a.date)],
        ["Validacion", a.validated],
        ["Observaciones", a.notes],
        ["Confirmacion", a.confirmed],
        ["Contrato", a.contract],
      ]);

const treatedSeedUse = (u: TreatedSeedUse): JsonObject =>
  object([
    ["IdAjenaSemillaTrat", u.id],
    ["Borrar", u.deleted],
    ["Tratamiento", u.treatment],
    ["Fecha", cueDate(u.date)],
    ["Producto", u.crop],
    ["NumeroLote", u.lot],
    ["Cantidad", u.quantity],
    ["ProductosFito", u.products?.map(product)],
    ["Eficacia", u.efficacy],
    ["Observaciones", u.notes],
  ]);

const postHarvestTreatment = (t: PostHarvestTreatment): JsonObject =>
  object([
    ["IdAjenaTratamPostco", t.id],
    ["Borrar", t.deleted],
    ["FechaActuacion", cueDate(t.date)],
    ["ProductoVegetal", t.product],
    ["Cantidad", t.quantity],
    ["ProblematicaFito", targets(t.targets)],
    ["Justificaciones", codes("JustAct", t.justifications)],
    ["ProductosFito", t.products.map(product)],
    ["IdentificadorAplicador", t.applicators.map(applicator)],
    ["AsesorValidacion", adviser(t.adviser)],
    ["Eficacia", t.efficacy],
    ["Observaciones", t.notes],
  ]);

const premisesTreatment = (t: PremisesTreatment): JsonObject =>
  object([
    ["IdAjenaTratamEdif", t.id],
    ["Borrar", t.deleted],
    [
      "Edificaciones",
      t.buildings.map((b) =>
        object([
          ["IdEdificacion", b.building],
          ["Volumen", b.volume],
          ["Unidad", b.unit],
        ]),
      ),
    ],
    ["FechaActuacion", cueDate(t.date)],
    ["ProblematicaFito", targets(t.targets)],
    ["Justificaciones", codes("JustAct", t.justifications)],
    ["ProductosFito", t.products.map(product)],
    ["IdentificadorAplicador", t.applicators.map(applicator)],
    ["AsesorValidacion", adviser(t.adviser)],
    ["Eficacia", t.efficacy],
    ["Observaciones", t.notes],
  ]);

const soilCover = (c: SoilCover): JsonObject =>
  object([
    ["IdAjenaCubierta", c.id],
    ["Borrar", c.deleted],
    ["FecEstablecimientoCub", cueDate(c.establishedOn)],
    ["AnchuraCubierta", c.width],
    ["AnchuraLibreProy", c.freeCanopyWidth],
    ["TipoCobertura", c.type],
    ["DGCs", c.dgcs.map((dgc) => object(dgcKeys(dgc)))],
  ]);

const grazing = (g: Grazing): JsonObject =>
  object([
    ["IdAjenaPastoreo", g.id],
    ["Borrar", g.deleted],
    ["FechaInicio", cueDate(g.start)],
    ["FechaFin", cueDate(g.end)],
    ["AnimalesTerceros", g.thirdPartyAnimals],
    ["AnimalesPropios", g.ownAnimals],
    [
      "Animales",
      g.animals?.map((a) =>
        object([
          ["REGA", a.rega],
          ["Numero", a.count],
          ["Especie", a.species],
        ]),
      ),
    ],
    ["DGCs", g.dgcs.map(coveredDgc)],
  ]);

const sale = (v: Sale): JsonObject =>
  object([
    ["IdAjenaVenta", v.id],
    ["Borrar", v.deleted],
    ["FechaInicio", cueDate(v.start)],
    ["FechaFin", cueDate(v.end)],
    ["ProductoVegetal", v.product],
    ["TipoVenta", v.kind === undefined ? undefined : v.kind === "marketed" ? 1 : 0],
    ["Cantidad", v.quantity],
    ["Unidad", v.unit],
  ]);

const energyUse = (e: EnergyUse): JsonObject =>
  object([
    ["IdAjenaEnergia", e.id],
    ["Borrar", e.deleted],
    ["FechaInicio", cueDate(e.start)],
    ["FechaFin", cueDate(e.end)],
    ["Cultivo", e.crop],
    ["TipoEnergia", e.energyType],
    ["Cantidad", e.quantity],
    ["Unidad", e.unit],
  ]);

/** What version 3.11.4 requires, or can't hold, beyond the model's own rules. */
function targetIssues(logbook: Logbook): Issue[] {
  const issues: Issue[] = [];
  const report = (
    code: Issue["code"],
    path: readonly PathSegment[],
    recordId: number,
    message: string,
  ): void => {
    issues.push(
      Object.freeze({
        code,
        path: Object.freeze([...path]),
        recordId,
        target: "cue-3.11.4",
        message,
      }),
    );
  };
  logbook.fertilisations?.forEach((f, index) => {
    const path = ["fertilisations", index];
    if (f.goodPractices === undefined || f.goodPractices.length === 0) {
      report(
        "REQUIRED_BY_TARGET",
        [...path, "goodPractices"],
        f.id,
        "CUE 3.11.4 requires at least one fertilisation good practice (BuenasPracticas).",
      );
    }
    if (f.equipment?.regfer !== undefined) {
      // The schema's oneOf for this block names NumREGANIP, which the block
      // doesn't define, so equipment identified only by REGFER fails it
      // (vendor/fega/cue-3.11.4/SOURCE.md).
      report(
        "NOT_REPRESENTABLE",
        [...path, "equipment", "regfer"],
        f.id,
        "CUE 3.11.4's schema can't accept fertiliser equipment identified by its REGFER registration; identify it by ROMA or by unregisteredId.",
      );
    }
  });
  // The descriptor forbids, in one activity, crop delimitations with a soil
  // cover beside others without one.
  const mixedCovers = (
    kind: string,
    index: number,
    recordId: number,
    dgcs: ReadonlyArray<{ readonly covers?: readonly number[] }>,
  ): void => {
    const covered = dgcs.filter((dgc) => (dgc.covers?.length ?? 0) > 0).length;
    if (covered > 0 && covered < dgcs.length) {
      report(
        "NOT_REPRESENTABLE",
        [kind, index, "dgcs"],
        recordId,
        "CUE 3.11.4 can't hold, in one activity, crop delimitations with a soil cover and others without; record them as two activities.",
      );
    }
  };
  // The schema forbids, in some lists, two items that are written the same.
  const identical = (
    path: readonly PathSegment[],
    recordId: number,
    written: readonly JsonObject[] | undefined,
    message: string,
  ): void => {
    const seen = new Set<string>();
    written?.forEach((item, at) => {
      const text = writeJson(item);
      if (seen.has(text)) {
        report("NOT_REPRESENTABLE", [...path, at], recordId, message);
      }
      seen.add(text);
    });
  };
  // The schema types a machine's duration as a whole number, though the
  // descriptor gives it two decimals.
  const machinery = (
    kind: string,
    index: number,
    recordId: number,
    list: readonly Machinery[] | undefined,
  ): void => {
    list?.forEach((m, at) => {
      if (!Number.isInteger(m.duration)) {
        report(
          "NOT_REPRESENTABLE",
          [kind, index, "machinery", at, "duration"],
          recordId,
          "CUE 3.11.4's schema takes a machine's duration only as a whole number.",
        );
      }
    });
    identical(
      [kind, index, "machinery"],
      recordId,
      list?.map(machine),
      "CUE 3.11.4's schema can't hold two identical machines in one activity; add the repetitions to one of them.",
    );
  };
  // Two products that differ only in their trade name are written the same.
  const products = (
    kind: string,
    index: number,
    recordId: number,
    list: ReadonlyArray<Omit<TreatmentProduct, "tradeName">> | undefined,
  ): void =>
    identical(
      [kind, index, "products"],
      recordId,
      list?.map(product),
      "CUE 3.11.4's schema can't hold two products written the same in one activity; add their quantities.",
    );
  logbook.treatments?.forEach((t, index) => {
    mixedCovers("treatments", index, t.id, t.dgcs);
  });
  logbook.sowings?.forEach((s, index) => {
    const path = ["sowings", index];
    if (s.quantity === undefined) {
      report(
        "REQUIRED_BY_TARGET",
        [...path, "quantity"],
        s.id,
        "CUE 3.11.4's schema requires the kilograms of seed (Cantidad) of a sowing or planting.",
      );
    }
    if (s.acquiredOn === undefined) {
      // UNVERIFIED: what to send for material that wasn't acquired. The
      // schema requires the field and gives it no type; nothing official
      // says which value stands for "not acquired", so none is written.
      report(
        "REQUIRED_BY_TARGET",
        [...path, "acquiredOn"],
        s.id,
        "CUE 3.11.4's schema requires the acquisition date (FechaAdquisicion) of a sowing's or planting's material, even when it wasn't acquired.",
      );
    }
    machinery("sowings", index, s.id, s.machinery);
  });
  logbook.harvests?.forEach((h, index) => {
    mixedCovers("harvests", index, h.id, h.dgcs);
    machinery("harvests", index, h.id, h.machinery);
  });
  logbook.fieldOperations?.forEach((o, index) => {
    machinery("fieldOperations", index, o.id, o.machinery);
  });
  logbook.treatedSeedUses?.forEach((u, index) => {
    if (u.efficacy === undefined) {
      report(
        "REQUIRED_BY_TARGET",
        ["treatedSeedUses", index, "efficacy"],
        u.id,
        "CUE 3.11.4's schema requires the efficacy (Eficacia) of a use of treated seed.",
      );
    }
    products("treatedSeedUses", index, u.id, u.products);
  });
  logbook.postHarvestTreatments?.forEach((t, index) => {
    products("postHarvestTreatments", index, t.id, t.products);
  });
  logbook.premisesTreatments?.forEach((t, index) => {
    products("premisesTreatments", index, t.id, t.products);
  });
  logbook.grazings?.forEach((g, index) => {
    mixedCovers("grazings", index, g.id, g.dgcs);
  });
  logbook.soilAnalyses?.forEach((a, index) => {
    if (a.source === "laboratory" && a.material === undefined) {
      report(
        "REQUIRED_BY_TARGET",
        ["soilAnalyses", index, "material"],
        a.id,
        "CUE 3.11.4 requires the analysed material (MaterialAnalizado) of an analysis.",
      );
    }
  });
  return issues;
}

/** Renders a validated logbook as a CUE 3.11.4 document, or returns what stops it. */
export function renderCue3114(logbook: Logbook): {
  readonly json: string;
  readonly issues: readonly Issue[];
} {
  const issues = targetIssues(logbook);
  if (issues.length > 0) {
    return { json: "", issues };
  }
  const h = logbook.holding;
  const holdingData = object([
    ["MedidaPreventivaCultural", codes("IdMedidaPreventCultural", logbook.preventiveMeasures)],
    ["AltaDGC", logbook.cropDelimitations?.map(cropDelimitation)],
    ["CambioCultivoDGC", logbook.cropChanges?.map(cropChange)],
  ]);
  const activities = object([
    ["EnergiaUtilizada", logbook.energyUses?.map(energyUse)],
    ["TratamientosPostCosecha", logbook.postHarvestTreatments?.map(postHarvestTreatment)],
    ["TratamientosEdifInstalaciones", logbook.premisesTreatments?.map(premisesTreatment)],
    ["Cosecha", logbook.harvests?.map(harvest)],
    ["SiembraPlantacion", logbook.sowings?.map(sowing)],
    ["UsoSemillaTratada", logbook.treatedSeedUses?.map(treatedSeedUse)],
    ["TratamFito", logbook.treatments?.map(treatment)],
    ["Fertilizacion", logbook.fertilisations?.map(fertilisation)],
    ["PlanAbonado", logbook.fertilisationPlans?.map(fertilisationPlan)],
    ["DatosCubierta", logbook.soilCovers?.map(soilCover)],
    ["Pastoreo", logbook.grazings?.map(grazing)],
    ["Analitica", analyses(logbook).map(soilAnalysis)],
    ["ComercializacionVD", logbook.sales?.map(sale)],
    ["LaboresCulturales", logbook.fieldOperations?.map(fieldOperation)],
    ["Riego", logbook.irrigations?.map(irrigation)],
  ]);
  const notebook = object([
    ["CodigoSIEX", h.siexCode],
    ["CAExplotacion", h.payingAgency],
    ["IdTitular", h.holderNif],
    ["IdCuaderno", h.notebookId],
    ["UnidadGestora", h.managingUnitNif],
    ["CodigoRea", h.reaCode],
    ["DatosExplotacion", Object.keys(holdingData).length === 0 ? undefined : holdingData],
    ["ActividadesExplotacion", Object.keys(activities).length === 0 ? undefined : activities],
  ]);
  return { json: writeJson({ CUADERNO: [notebook] }), issues };
}
