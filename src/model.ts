/**
 * The logbook model ([ADR 0002](../docs/adr/0002-scope-and-architecture.md)):
 * the library's own description of a holding's logbook, independent of any
 * version of the CUE document. Every value is plain data. Dates are local
 * calendar days, `YYYY-MM-DD`, and times are local times of day, `HH:MM:SS`.
 *
 * Codes from an official catalogue are numbers, as the catalogues define
 * them. Identifiers that can be longer than a JavaScript number holds
 * exactly, such as a crop delimitation's code, are decimal digits in text.
 *
 * A field the CUE document needs and RD 1311/2012, Annex III, Part I doesn't
 * is optional here, and says "CUE 3.11.4 requires it": validating for the
 * `cue-3.11.4` target requires it. A code the printed logbook shows has a
 * twin, `<field>Label`, for its words, so a record without FEGA's catalogue
 * numbers can still be printed: validating for the `annex-iii` target takes
 * either (ADR 0012). The printout prefers the label of the catalogue snapshot
 * it is given, then the record's own words.
 *
 * Each field's documentation names the official field it corresponds to in
 * the CUE document and, for codes, the catalogue it comes from, as Anexo VI's
 * descriptor names it.
 */

declare const validated: unique symbol;

/**
 * A logbook that {@link validateLogbook} accepted for the CUE target,
 * `cue-3.11.4`, the default. Only validation produces one, so a renderer
 * never sees unchecked data. Every renderer takes it.
 */
export type ValidLogbook = Logbook & { readonly [validated]: "cue-3.11.4" };

/**
 * A logbook that {@link validateLogbook} accepted for the `annex-iii` target:
 * it holds what RD 1311/2012, Annex III, Part I requires, possibly without
 * FEGA's catalogue numbers. It can be printed and exported as CSV, not
 * rendered as a CUE document.
 */
export type PrintableLogbook = Logbook & { readonly [validated]: "annex-iii" };

/** A holding's logbook: the holding, and what was done on its land. */
export interface Logbook {
  readonly holding: Holding;
  /** Crop delimitations the holding declares itself (`AltaDGC`). */
  readonly cropDelimitations?: readonly CropDelimitation[];
  /** Plant-protection treatments (`TratamFito`). */
  readonly treatments?: readonly Treatment[];
  /** Fertiliser applications (`Fertilizacion`). */
  readonly fertilisations?: readonly Fertilisation[];
  /** Fertilisation plans (`PlanAbonado`). */
  readonly fertilisationPlans?: readonly FertilisationPlan[];
  /** Irrigations (`Riego`). */
  readonly irrigations?: readonly Irrigation[];
  /** The holding's parcels: RD 1311/2012, Annex III, Part I, A.2. Not part of the CUE document. */
  readonly parcels?: readonly Parcel[];
  /** Soil data, from analyses or provincial maps: Annex III, Part I, A.3. Analyses are `Analitica` in the CUE document. */
  readonly soilAnalyses?: readonly SoilAnalysis[];
  /** Changes of crop on a crop delimitation (`CambioCultivoDGC`). */
  readonly cropChanges?: readonly CropChange[];
  /** Sowings and plantings (`SiembraPlantacion`). */
  readonly sowings?: readonly Sowing[];
  /** Harvests and mowings (`Cosecha`). */
  readonly harvests?: readonly Harvest[];
  /** Field operations, such as tillage, pruning and clearing (`LaboresCulturales`). */
  readonly fieldOperations?: readonly FieldOperation[];
  /**
   * The preventive and cultural measures the holding takes for integrated
   * pest management (`MedidaPreventivaCultural.IdMedidaPreventCultural`).
   * Catalogue `preventiveMeasure`.
   */
  readonly preventiveMeasures?: readonly number[];
  /** Uses of treated seed (`UsoSemillaTratada`): RD 1311/2012, Annex III, Part I, B, e. */
  readonly treatedSeedUses?: readonly TreatedSeedUse[];
  /** Treatments of harvested plant products (`TratamientosPostCosecha`). */
  readonly postHarvestTreatments?: readonly PostHarvestTreatment[];
  /** Treatments of buildings and installations (`TratamientosEdifInstalaciones`). */
  readonly premisesTreatments?: readonly PremisesTreatment[];
  /** Soil covers (`DatosCubierta`). */
  readonly soilCovers?: readonly SoilCover[];
  /** Grazings (`Pastoreo`). */
  readonly grazings?: readonly Grazing[];
  /** Sales of the harvest, marketed or direct (`ComercializacionVD`). */
  readonly sales?: readonly Sale[];
  /** Energy used (`EnergiaUtilizada`). */
  readonly energyUses?: readonly EnergyUse[];
}

/** The holding the logbook belongs to. */
export interface Holding {
  /** The holding's code in its region's register (`CodigoRea`): `ES` and 12 digits. Annex III, Part I, A.1.a asks for it "en su caso"; CUE 3.11.4 requires it. */
  readonly reaCode?: string;
  /** The holding's SIEX code (`CodigoSIEX`): `ES` and 12 digits. */
  readonly siexCode?: string;
  /** The holder's NIF (`IdTitular`). */
  readonly holderNif: string;
  /** The NIF of the managing unit (`UnidadGestora`); the holder's own NIF when the holder keeps the logbook. CUE 3.11.4 requires it. */
  readonly managingUnitNif?: string;
  /** The paying agency where the holding is registered (`CAExplotacion`), two characters. Catalogue `payingAgency`. CUE 3.11.4 requires it. */
  readonly payingAgency?: string;
  /** The administration's identifier of the logbook (`IdCuaderno`), up to 8 digits. */
  readonly notebookId?: number;
  /** The holding's name: RD 1311/2012, Annex III, Part I, A.1.a. Up to 150 characters. Not part of the CUE document; the `annex-iii` target requires it. */
  readonly name?: string;
  /** The holding's address: Annex III, Part I, A.1.a. Up to 250 characters. Not part of the CUE document; the `annex-iii` target requires it. */
  readonly address?: string;
  /** The holder's name and surnames: Annex III, Part I, A.1.b. Up to 150 characters. Not part of the CUE document; the `annex-iii` target requires it. */
  readonly holderName?: string;
  /** Own staff with a professional user's card, or who are advisers: Annex III, Part I, A.1.c. */
  readonly staff?: readonly StaffMember[];
  /** The recognised advisory group or entity the holding belongs to: A.1.d. */
  readonly advisoryEntity?: AdvisoryEntity;
  /** Whether the holding lies in the protected areas of RD 1311/2012, art. 35: A.1.e. The `annex-iii` target requires it. */
  readonly protectedArea?: "none" | "partial" | "whole";
  /** Water bodies used to abstract drinking water, art. 33.a: A.1.f. */
  readonly waterBodies?: readonly WaterSource[];
  /** Drinking-water abstraction points, art. 33.b: A.1.g. */
  readonly abstractionPoints?: readonly WaterSource[];
  /** The holding's own application equipment: A.1.h. */
  readonly ownEquipment?: readonly OwnEquipment[];
}

/** A member of the holding's own staff: Annex III, Part I, A.1.c. */
export interface StaffMember {
  /** Name and surnames, up to 150 characters. */
  readonly name: string;
  readonly nif?: string;
  /** ROPO registration, up to 14 characters. */
  readonly ropo?: string;
  /** Holds a professional user's card, or can show they are an adviser. */
  readonly qualification: "professionalUser" | "adviser";
}

/** An advisory group or entity: Annex III, Part I, A.1.d. */
export interface AdvisoryEntity {
  /** Up to 150 characters. */
  readonly name: string;
  /** Its registration or recognition reference, up to 50 characters. */
  readonly registration?: string;
}

/** A water body or abstraction point for drinking water: Annex III, Part I, A.1.f and g. */
export interface WaterSource {
  /** Its name or description, up to 150 characters. */
  readonly name: string;
  /** Distance in metres, when it lies outside the parcel; up to 99,999. */
  readonly distance?: number;
}

/** A piece of the holding's own application equipment: Annex III, Part I, A.1.h. */
export interface OwnEquipment {
  /** Its name or description, up to 150 characters. */
  readonly name: string;
  /** ROMA registration, up to 12 characters. */
  readonly roma?: string;
  /** Its reference in another census, such as for fixed equipment, up to 50 characters. */
  readonly censusReference?: string;
  /** Date of purchase. Give it, or the last inspection's date, or both. */
  readonly acquiredOn?: string;
  /** Date of the last inspection. */
  readonly lastInspectedOn?: string;
}

/** One of the holding's parcels: RD 1311/2012, Annex III, Part I, A.2. */
export interface Parcel {
  /** The holding's own sequential number for it, from 1 to 99,999: A.2.a. */
  readonly number: number;
  /** A.2.b. */
  readonly sigpac: SigpacReference;
  /** Hectares, four decimals: A.2.c. */
  readonly area: number;
  /** SIGPAC use, such as `TA`: A.2.d. Catalogue `sigpacUse`. */
  readonly sigpacUse: string;
  /** Land use (*aprovechamiento*): A.2.d. */
  readonly landUse: "crop" | "pasture" | "forestry";
  /** The crop, and for woody crops its variety: A.2.d. Catalogue `crop`. */
  readonly crop?: number;
  /** The crop in words, up to 150 characters. */
  readonly cropLabel?: string;
  /** Catalogue `variety`. */
  readonly variety?: number;
  /** The variety in words, up to 150 characters. */
  readonly varietyLabel?: string;
  /** Irrigated or dryland: A.2.e. */
  readonly irrigated: boolean;
  /** For irrigated parcels. Catalogue `irrigationSystem`. */
  readonly irrigationSystem?: number;
  /** The irrigation system in words, up to 150 characters. */
  readonly irrigationSystemLabel?: string;
  /** Protected cultivation, such as under a greenhouse, rather than in the open air: A.2.e. */
  readonly protectedCultivation: boolean;
  /** The kind of protection, up to 100 characters. */
  readonly protectionType?: string;
  /** Certification scheme and pest-management framework (art. 10), if any: A.2.f. Up to 150 characters. */
  readonly certification?: string;
}

/** Heavy metals in the top 25 cm of soil, in mg/kg: Annex III, Part I, A.3.ii. Not part of the CUE document. */
export interface SoilHeavyMetals {
  readonly cadmium?: number;
  readonly copper?: number;
  readonly nickel?: number;
  readonly lead?: number;
  readonly zinc?: number;
  readonly mercury?: number;
  readonly chromium?: number;
}

/**
 * Soil data for some of the holding's land: Annex III, Part I, A.3. A
 * laboratory analysis is the CUE document's `Analitica`; data taken from
 * provincial maps or registers isn't an analysis, and is only printed.
 */
export interface SoilAnalysis {
  /** The application's identifier (`IdAjenaAna`), up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** Where the data comes from: a laboratory analysis, or provincial maps or registers. */
  readonly source: "laboratory" | "map";
  /** The sampling date (`Fecha`), or the date of the map or register data. */
  readonly date: string;
  /** `MaterialAnalizado`. Catalogue `analysedMaterial`. The CUE document requires it for an analysis. */
  readonly material?: number;
  /** `Laboratorio`, up to 150 characters. */
  readonly laboratory?: string;
  /** The laboratory's NIF (`Nif`). */
  readonly laboratoryNif?: string;
  /** `NumBoletin`, up to 50 characters. */
  readonly reportNumber?: string;
  /** `TiposAnalisis.TipoAnalisis`. Catalogue `analysisType`. */
  readonly analysisTypes?: readonly number[];
  /** `TiposSustancias.TipoSustancia`. Catalogue `analysedSubstance`. */
  readonly substances?: readonly number[];
  /** `Ph`, two decimals. */
  readonly ph?: number;
  /** Organic matter in the top 30 cm, percent (`MateriaOrganica`), two decimals. */
  readonly organicMatter?: number;
  /**
   * Assimilable phosphorus in the top 30 cm, ppm (`FosforoAsimilable`), two
   * decimals. UNVERIFIED: the CUE descriptor says "ppm de fósforo asimilable"
   * and Annex III asks for P₂O₅; neither says whether the value is P or P₂O₅.
   */
  readonly phosphorus?: number;
  /** Assimilable potassium in the top 30 cm, ppm (`PotasioAsimilable`), two decimals. UNVERIFIED as K or K₂O, as for phosphorus. */
  readonly potassium?: number;
  /** Total nitrogen, percent (`NitrogenoTotal`), two decimals. */
  readonly nitrogen?: number;
  /** Sand, percent (`Arena`), two decimals. */
  readonly sand?: number;
  /** Silt, percent (`Limo`), two decimals. */
  readonly silt?: number;
  /** Clay, percent (`Arcilla`), two decimals. */
  readonly clay?: number;
  /** Electrical conductivity at 25 °C, dS/m (`Conductividad`), two decimals. */
  readonly conductivity?: number;
  readonly heavyMetals?: SoilHeavyMetals;
  /** The crop delimitations the data applies to (`DGCs`). */
  readonly dgcs?: readonly DgcReference[];
}

/** A SIGPAC enclosure reference. Province and municipality use SIGPAC's codes, not INE's. */
export interface SigpacReference {
  /** `Provincia`: two digits. */
  readonly province: string;
  /** `Municipio`: three digits. */
  readonly municipality: string;
  /** `Agregado`, up to 999. */
  readonly aggregate: number;
  /** `Zona`, up to 999. */
  readonly zone: number;
  /** `Poligono`, up to 999. */
  readonly polygon: number;
  /** `Parcela`, up to 99999. */
  readonly parcel: number;
  /** `Recinto`, up to 99999. */
  readonly enclosure: number;
}

/** A crop delimitation the holding declares, because the register doesn't know it (`AltaDGC`). */
export interface CropDelimitation {
  /** The holding's own code for it (`CodigoDGCAjena`), up to 16 digits. Allocated by the application's server, never reused. */
  readonly code: string;
  /** Asks the administration to delete it (`Borrar`). */
  readonly deleted?: boolean;
  /** The parcel's cadastral reference (`ReferenciaCatastral`), up to 20 characters. */
  readonly cadastralReference?: string;
  readonly sigpac: SigpacReference;
  /** `Orden`, up to 99. */
  readonly order?: number;
  /** Sown area in hectares (`Superficie`), two decimals. */
  readonly area?: number;
  /** `FechaAltaSuperficie`. */
  readonly areaFrom?: string;
  /** `FechaBajaSuperficie`. */
  readonly areaTo?: string;
  /** `FechaInicio`. */
  readonly from: string;
  /** `FechaFin`. */
  readonly to?: string;
  /** `Cultivo`. Catalogue `crop`. CUE 3.11.4 requires it; Annex III, Part I, B.e takes it or `cropLabel`. */
  readonly crop?: number;
  /** The crop's species in words, up to 150 characters. */
  readonly cropLabel?: string;
  /** `Variedad`. Catalogue `variety`. CUE 3.11.4 requires it; Annex III, Part I, B.e takes it or `varietyLabel`. */
  readonly variety?: number;
  /** The variety in words, up to 150 characters. */
  readonly varietyLabel?: string;
  /** Irrigated (`SistemaExplotacion` `R`) or dryland (`S`). */
  readonly irrigated: boolean;
  /** `SistCultivo`. Catalogue `croppingSystem`. CUE 3.11.4 requires it. */
  readonly croppingSystem?: number;
}

/** A crop delimitation an activity applies to: one the register knows, or one the holding declared. */
export type DgcReference =
  | {
      /** The register's code (`CodigoDGC`), up to 16 digits. */
      readonly dgc: string;
      /** The register's code of the crop on it (`CodigoCultivo`), up to 16 digits. */
      readonly cropRecord?: string;
    }
  | {
      /** The code of a crop delimitation the holding declared (`CodigoDGCAjena`). */
      readonly declaredDgc: string;
    };

/** A crop delimitation an activity applies to, with the area concerned. */
export type DgcWithArea = DgcReference & {
  /** Hectares treated, fertilised or irrigated (`Superficie`), two decimals; the whole delimitation when absent. */
  readonly area?: number;
};

/** A crop delimitation a treatment applies to. */
export type TreatmentDgc = DgcWithArea & {
  /** `EstadoFenologico`. Catalogue `phenologicalStage`. */
  readonly phenologicalStage?: number;
  /** Vegetable-garden and nursery products (`HuertaVivero.Producto`). Catalogue `crop`. */
  readonly nurseryProducts?: readonly number[];
  /** Soil covers (`Cubiertas.TipoCobertura`). Catalogue `coverType`. */
  readonly covers?: readonly number[];
};

/** A machine or piece of equipment, identified by exactly one of its registrations or the holding's own name for it. */
export interface Equipment {
  /** ROMA registration (`NumROMA`), up to 12 characters. */
  readonly roma?: string;
  /** Owned by the holding (`EquipoPropio`). */
  readonly own?: boolean;
  /** Name of equipment that can't be registered (`IdEquipoAplicador`), up to 50 characters. */
  readonly unregisteredId?: string;
  /** `PotenciaMaquinaria`, two decimals. */
  readonly power?: number;
  /** `UnidadesMedida` of the power. Catalogue `unit`. */
  readonly powerUnit?: number;
  /** `TipoMaquinariaUNE`, up to 12 characters. Catalogue `machineryTypeUne`. */
  readonly machineryTypeUne?: string;
  /** `TipoEnergia`. Catalogue `energyType`. */
  readonly energyType?: number;
  /** `NumRepeticiones`, up to 999. */
  readonly repetitions?: number;
  /** `Duracion`, two decimals. */
  readonly duration?: number;
}

/** Equipment that applied a plant-protection treatment. */
export interface TreatmentEquipment extends Equipment {
  /** REGANIP registration (`NumREGANIP`), up to 12 characters. */
  readonly reganip?: string;
  /** Applied by hand (`AplicacionManual`). CUE 3.11.4 requires it; Annex III, Part I, B.h asks only for the equipment's identification. */
  readonly manual?: boolean;
}

/** Equipment that applied a fertiliser. */
export interface FertiliserEquipment extends Equipment {
  /** REGFER registration (`NumREGFER`), up to 50 characters. */
  readonly regfer?: string;
}

/** A plant-protection product applied in a treatment (`ProductosFito`). */
export interface TreatmentProduct {
  /** `TipoProducto`. Catalogue `productType`. CUE 3.11.4 requires it. */
  readonly type?: number;
  /** The trade name as applied: RD 1311/2012, Annex III, Part I, B, g. Up to 250 characters. Not part of the CUE document. */
  readonly tradeName: string;
  /** Registration number in the official register (`NumRegistro`), up to 10 characters. The `annex-iii` target requires it or `activeSubstance`. */
  readonly registrationNumber?: string;
  /** Active substance, for an exceptional authorisation (`MateriaActiva`), up to 99999. Catalogue `exceptionalAuthorisation`. */
  readonly activeSubstance?: number;
  /** Dose (`Dosis`), three decimals. Give a dose or a quantity, not both. */
  readonly dose?: number;
  /** Quantity (`Cantidad`), two decimals. Give a dose or a quantity, not both. */
  readonly quantity?: number;
  /** `Unidad`. Catalogue `unit`. CUE 3.11.4 requires it; Annex III, Part I, B.i takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, such as `l/ha`, up to 150 characters. */
  readonly unitLabel?: string;
}

/** A non-chemical means of plant protection (`OtrasActuacionesFito`). */
export interface OtherProtectionMeasure {
  /** `TipoMedida`. Catalogue `protectionMeasure`. CUE 3.11.4 requires it; the `annex-iii` target takes it or `label`. */
  readonly type?: number;
  /** The measure in words, up to 150 characters. */
  readonly label?: string;
  /** `Cantidad`, two decimals. */
  readonly quantity?: number;
  /** `Unidad`. Catalogue `unit`. */
  readonly unit?: number;
  /** The unit in words, up to 150 characters. */
  readonly unitLabel?: string;
  /** MDF registration of the means (`NumRegistroMDF`), up to 10 characters. */
  readonly mdfRegistration?: string;
  /** `BuenasPracticas`. Catalogue `protectionGoodPractice`. */
  readonly goodPractice?: number;
}

/**
 * The pests and problems a treatment targets (`ProblematicaFito`). CUE 3.11.4
 * requires at least one code in all; Annex III, Part I, B.c takes codes or
 * words.
 */
export interface TreatmentTargets {
  /** `Enfermedades.TipoEnfermedad`. Catalogue `disease`. */
  readonly diseases?: readonly number[];
  /** `ArtropodosGasteropodos.TipoPlaga`. Catalogue `pest`. */
  readonly pests?: readonly number[];
  /** `MalasHierbas.TipoMalaHierba`. Catalogue `weed`. */
  readonly weeds?: readonly number[];
  /** `ReguladoresOtros.TipoRegulador`. Catalogue `growthRegulator`. */
  readonly regulators?: readonly number[];
  /**
   * The problems in words, such as a pest's common and scientific names or
   * its EPPO code, up to 150 characters each. Printed as given; not part of
   * the CUE document.
   */
  readonly labels?: readonly string[];
}

/** Who applied a treatment, and with what (`IdentificadorAplicador`). */
export interface TreatmentApplicator {
  /** The applicator's ROPO registration (`AplicadorEmpresa.NumROPO`), up to 14 characters. */
  readonly ropo: string;
  readonly equipment: TreatmentEquipment;
}

/** The adviser who validated a treatment (`AsesorValidacion`). */
export interface TreatmentAdviser {
  /** `NumROPO`, up to 14 characters. */
  readonly ropo: string;
  /** `Fecha`. */
  readonly date?: string;
  /** `Validacion`. */
  readonly validated?: boolean;
  /** `Confirmacion`. */
  readonly confirmed?: boolean;
  /** An advisory contract exists (`Contrato`). */
  readonly contract?: boolean;
  /** `Observaciones`, up to 200 characters. */
  readonly notes?: string;
}

/** A plant-protection treatment (`TratamFito`). */
export interface Treatment {
  /** The application's identifier (`IdAjenaTratamFito`), up to 10 digits. Allocated by the application's server, never reused. */
  readonly id: number;
  /** Asks the administration to delete it (`Borrar`). */
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** `HoraTratamiento`. */
  readonly time?: string;
  /** `FechaSeca`, for a herbicide or a treatment on rice. */
  readonly dryingDate?: string;
  /** Treatment on a soil cover (`Actividad`): its maintenance or its removal. */
  readonly coverActivity?: "maintenance" | "removal";
  /** `DGCs`, at least one. */
  readonly dgcs: readonly TreatmentDgc[];
  readonly targets: TreatmentTargets;
  /** Why the treatment was applied (`Justificaciones.JustAct`), at least one. Catalogue `justification`. CUE 3.11.4 requires it. */
  readonly justifications?: readonly number[];
  /** A non-chemical means. A treatment has at least this or one product. */
  readonly otherMeasure?: OtherProtectionMeasure;
  /** Products applied. */
  readonly products?: readonly TreatmentProduct[];
  /** At least one. */
  readonly applicators: readonly TreatmentApplicator[];
  readonly adviser?: TreatmentAdviser;
  /** `Eficacia`. Catalogue `efficacy`. CUE 3.11.4 requires it; Annex III, Part I, B.j takes it or `efficacyLabel`. */
  readonly efficacy?: number;
  /** The assessment of efficacy in words, up to 150 characters. */
  readonly efficacyLabel?: string;
  /** `Observaciones`, up to 150 characters. */
  readonly notes?: string;
}

/** A nutrient's share of a fertiliser material. */
export interface NutrientShare {
  /** The nutrient or metal. Catalogue `macronutrient`, `micronutrient` or `heavyMetal`. CUE 3.11.4 requires it; the `annex-iii` target takes it or `label`. */
  readonly type?: number;
  /** The nutrient or metal in words, such as `N total`, up to 150 characters. */
  readonly label?: string;
  /** `Porcentaje`, three decimals. */
  readonly percent?: number;
}

/** The fertiliser material applied (`MaterialFertilizante`). */
export interface FertiliserMaterial {
  /** `Material`. Catalogue `fertiliserMaterial`. CUE 3.11.4 requires it; Annex III, Part I, C.d takes it or `typeLabel`. */
  readonly type?: number;
  /** The kind of material in words, up to 150 characters. */
  readonly typeLabel?: string;
  /** `DetalleMaterial`. Catalogue `fertiliserMaterialDetail`. */
  readonly detail?: number;
  /** `EmpresaSuministradora`, up to 150 characters. */
  readonly supplierName?: string;
  /** The supplier's NIF, for a manure-management centre (`NifEmpresa`). Give at most one of this, `rega` and `nima`. */
  readonly supplierNif?: string;
  /** The livestock farm's REGA code (`REGA`), up to 14 characters. */
  readonly rega?: string;
  /** The waste manager's NIMA code (`NIMA`), up to 50 characters. */
  readonly nima?: string;
  /** `TratamientoEstiercoles`. Catalogue `manureTreatment`. */
  readonly manureTreatment?: number;
  readonly macronutrients?: readonly NutrientShare[];
  readonly heavyMetals?: readonly NutrientShare[];
  readonly micronutrients?: readonly NutrientShare[];
  /** `Densidad`, for a liquid, two decimals. */
  readonly density?: number;
  /** `UnidadesMedida` of the density. Catalogue `unit`. */
  readonly densityUnit?: number;
}

/** How a fertiliser material was applied (`AplicacionMaterialFertilizante`). */
export interface FertiliserApplication {
  /** `NombreProducto`, up to 250 characters. */
  readonly productName?: string;
  /** A sewage-sludge application document was used (`AplicacionLodos`). CUE 3.11.4 requires it; Annex III, Part I, C.i asks only for the metals in sludge. */
  readonly sewageSludge?: boolean;
  /** `TipoFertilizacion`. Catalogue `fertilisationType`. CUE 3.11.4 requires it; Annex III, Part I, C.c takes it or `typeLabel`. */
  readonly type?: number;
  /** The kind of treatment in words, such as `Abonado de fondo`, up to 150 characters. */
  readonly typeLabel?: string;
  /** `MetodoFertilizacion`. Catalogue `fertiliserApplicationMethod`. CUE 3.11.4 requires it; Annex III, Part I, C.f takes it or `methodLabel`. */
  readonly method?: number;
  /** The way it was applied in words, up to 150 characters. */
  readonly methodLabel?: string;
  /** `Dosis`, two decimals. */
  readonly dose: number;
  /** `Unidad`. Catalogue `unit`. CUE 3.11.4 requires it; Annex III, Part I, C.j takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, such as `kg/ha`, up to 150 characters. */
  readonly unitLabel?: string;
  /** REGFER code of the company that applied it (`EmpresaServicios`), up to 50 characters. */
  readonly serviceCompany?: string;
}

/** Fertiliser applied through the irrigation water (`Fertirrigacion`). */
export interface Fertigation {
  /** `SistemaRiego`. Catalogue `irrigationSystem`. CUE 3.11.4 requires it; Annex III, Part I, C.f takes it or `irrigationSystemLabel`. */
  readonly irrigationSystem?: number;
  /** The irrigation system in words, such as `Goteo`, up to 150 characters. */
  readonly irrigationSystemLabel?: string;
  /** Water applied (`Cantidad`), two decimals. CUE 3.11.4 requires a quantity or a dose; Annex III, Part I, C.l asks for the water only where article 17 applies. */
  readonly quantity?: number;
  /** Irrigation dose (`Dosis`), two decimals. CUE 3.11.4 requires a quantity or a dose. */
  readonly dose?: number;
  /** `Unidad` of the quantity or dose. Catalogue `unit`. CUE 3.11.4 requires it; with a quantity or dose, Annex III, Part I, C.l takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, such as `m³/ha`, up to 150 characters. */
  readonly unitLabel?: string;
  /** `OrigenAgua.IdOrigenAgua`. Catalogue `waterOrigin`. */
  readonly waterOrigins?: readonly number[];
  /** `NumContador`, up to 14 characters. */
  readonly meter?: string;
  /** Nitric nitrogen applied (`DosisN`), two decimals. CUE 3.11.4 requires it; Annex III, Part I, C.l asks for it only where article 17 applies. */
  readonly nitrogenDose?: number;
  /** `UnidadDosisN`. Catalogue `unit`. CUE 3.11.4 requires it; with a `nitrogenDose`, Annex III, Part I, C.l takes it or `nitrogenUnitLabel`. */
  readonly nitrogenUnit?: number;
  /** The unit in words, up to 150 characters. */
  readonly nitrogenUnitLabel?: string;
  /** Phosphorus applied (`DosisP`), two decimals. CUE 3.11.4 requires it; Annex III, Part I, C.l asks for it only where article 17 applies. */
  readonly phosphorusDose?: number;
  /** `UnidadDosisP`. Catalogue `unit`. CUE 3.11.4 requires it; with a `phosphorusDose`, Annex III, Part I, C.l takes it or `phosphorusUnitLabel`. */
  readonly phosphorusUnit?: number;
  /** The unit in words, up to 150 characters. */
  readonly phosphorusUnitLabel?: string;
  /** `TipoEnergia`. Catalogue `energyType`. */
  readonly energyType?: number;
}

/** A fertiliser application (`Fertilizacion`). */
export interface Fertilisation {
  /** `IdAjenaFerti`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** `GestionSostInsu`. */
  readonly sustainableInputManagement?: boolean;
  /** `BuenasPracticas.TipoBPF`. Catalogue `fertiliserGoodPractice`. */
  readonly goodPractices?: readonly number[];
  /** The material applied: Annex III, Part I, C.d and e. The `annex-iii` target requires it. */
  readonly material?: FertiliserMaterial;
  /** How it was applied: Annex III, Part I, C.c, f and j. The `annex-iii` target requires it. */
  readonly application?: FertiliserApplication;
  readonly equipment?: FertiliserEquipment;
  /** `BuenasPracticasRiego.TipoBPR`. Catalogue `irrigationGoodPractice`. */
  readonly irrigationGoodPractices?: readonly number[];
  readonly fertigation?: Fertigation;
  /** `DGCs`, at least one. */
  readonly dgcs: readonly DgcWithArea[];
}

/** A fertilisation plan (`PlanAbonado`). Needs are in fertiliser units per hectare. */
export interface FertilisationPlan {
  /** `IdAjenaPlan`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `NecesidadUFN`, kg/ha, two decimals. */
  readonly nitrogenNeed: number;
  /** `NecesidadUFP2O5`, kg/ha, two decimals. */
  readonly phosphorusNeed: number;
  /** `NecesidadUFK2O`, kg/ha, two decimals. */
  readonly potassiumNeed: number;
  /** `ObjetivoProduccion`, kg/ha, two decimals. */
  readonly yieldTarget: number;
  /** `CultivoPrecedente`. Catalogue `crop`. CUE 3.11.4 requires it. */
  readonly previousCrop?: number;
  /** The previous crop in words, up to 150 characters. */
  readonly previousCropLabel?: string;
  /** Generated with a fertilisation tool (`Herramienta`). */
  readonly toolUsed: boolean;
  /** `FechaGeneracion`. */
  readonly generatedOn: string;
  /** `DGCs`, at least one. */
  readonly dgcs: readonly DgcReference[];
}

/** An irrigation (`Riego`). */
export interface Irrigation {
  /** `IdAjenaRiego`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** `SistemaRiego`. Catalogue `irrigationSystem`. CUE 3.11.4 requires it. */
  readonly system?: number;
  /** The irrigation system in words, up to 150 characters. */
  readonly systemLabel?: string;
  /** `Cantidad`, two decimals. */
  readonly quantity: number;
  /** `UnidadMedida`. Catalogue `unit`. CUE 3.11.4 requires it; Annex III, Part I, C.l takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, such as `m³/ha`, up to 150 characters. */
  readonly unitLabel?: string;
  /** `OrigenAgua.IdOrigenAgua`. Catalogue `waterOrigin`. */
  readonly waterOrigins?: readonly number[];
  /** `TipoEnergia`. Catalogue `energyType`. */
  readonly energyType?: number;
  /** `NumContador`, up to 14 characters. */
  readonly meter?: string;
  /** `BuenasPracticasRiego.TipoBPR`. Catalogue `irrigationGoodPractice`. */
  readonly goodPractices?: readonly number[];
  /** `DGCs`, at least one. */
  readonly dgcs: readonly DgcWithArea[];
}

/**
 * A change of crop on a crop delimitation the register knows, or on one the
 * holding declared (`CambioCultivoDGC`). The CUE document gives it no
 * identifier of its own and no way to ask for its deletion.
 */
export type CropChange = DgcReference & {
  /** `FechaInicio`. */
  readonly from: string;
  /** `FechaFin`. */
  readonly to?: string;
  /** `Cultivo`. Catalogue `crop`. */
  readonly crop: number;
  /** `Variedad`. Catalogue `variety`. */
  readonly variety: number;
  /** Irrigated (`SistemaExplotacion` `R`) or dryland (`S`). */
  readonly irrigated: boolean;
  /** `SistCultivo`. Catalogue `croppingSystem`. */
  readonly croppingSystem: number;
};

/**
 * A machine used in a sowing, a harvest or a field operation (`Maquinaria`).
 * Recording machinery is voluntary (Anexo V 3.11); a machine that is recorded
 * gives every field, as Anexo VI's descriptor marks them all compulsory.
 */
export interface Machinery {
  /** `TipoMaquinariaUNE`, up to 12 characters. Catalogue `machineryTypeUne`. */
  readonly machineryTypeUne: string;
  /** The tractor's or self-propelled machine's power (`PotenciaMaquinaria`), two decimals. */
  readonly power: number;
  /** `UnidadesMedida` of the power. Catalogue `unit`. */
  readonly powerUnit: number;
  /** `TipoEnergia`. Catalogue `energyType`. */
  readonly energyType: number;
  /** `NumRepeticiones`, up to 999. */
  readonly repetitions: number;
  /**
   * The duration of each repetition, in hours per hectare (`Duracion`), two
   * decimals. The CUE 3.11.4 schema types it as a whole number, so that
   * version can only hold whole hours.
   */
  readonly duration: number;
}

/** A crop delimitation an activity applies to, with the area concerned and the soil covers on it. */
export type CoveredDgc = DgcWithArea & {
  /** Soil covers (`Cubiertas.TipoCobertura`). Catalogue `coverType`. */
  readonly covers?: readonly number[];
};

/** A crop delimitation that was harvested. */
export type HarvestDgc = CoveredDgc & {
  /** The product harvested (`ProductoCosechado`). Catalogue `plantProduct`. */
  readonly product?: number;
};

/** A sowing or a planting (`SiembraPlantacion`). */
export interface Sowing {
  /** `IdAjenaSiembraPlant`, up to 10 digits. Allocated by the application's server, never reused. */
  readonly id: number;
  readonly deleted?: boolean;
  /** A sowing (`SiembraPlantacion` 1) or a planting (0). */
  readonly kind: "sowing" | "planting";
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** Direct sowing, with no tillage (`SiembraDirecta`). */
  readonly directSowing?: boolean;
  /**
   * `DosisSiembra`, two decimals: kilograms per hectare for a sowing, units
   * per hectare for a planting (Anexo V 3.11). The CUE 3.11.4 schema has no
   * field for its unit.
   */
  readonly seedDose?: number;
  /** The date the crop was flooded, for rice (`FechaInundacion`). */
  readonly floodingDate?: string;
  /** The seed or plants were treated (`MaterialTratado`). */
  readonly materialTreated: boolean;
  /** The seed or plants were bought (`MaterialAdquirido`). */
  readonly materialAcquired: boolean;
  /** When they were bought (`FechaAdquisicion`). Required when `materialAcquired` is true. */
  readonly acquiredOn?: string;
  /** The lot of the seed bought (`NumLote`), up to 50 characters. */
  readonly lot?: string;
  /** A reseeding, on pasture (`Resiembra`). */
  readonly reseeding?: boolean;
  /** `DGCs`, at least one, each with the area sown or planted (`SuperficieCultivada`). */
  readonly dgcs: readonly DgcWithArea[];
  /** Kilograms of seed used (`Cantidad`), two decimals. The CUE 3.11.4 schema requires it. */
  readonly quantity?: number;
  /** The spacing between plants and rows, in metres (`MarcoPlantacion`), up to 20 characters. A planting gives this or `plantingDensity`. */
  readonly plantingFrame?: string;
  /**
   * Plants per hectare (`DensidadPlantacion`), two decimals. UNVERIFIED: its
   * limit. Anexo VI's descriptor (3.11.4) types it `number(6,2)` and gives
   * the format `9999999.99`; the larger is accepted here.
   */
  readonly plantingDensity?: number;
  /** Sowing units of sugar beet (`UnidadesRemolacha`), two decimals. */
  readonly beetUnits?: number;
  readonly machinery?: readonly Machinery[];
}

/** A harvest or a mowing (`Cosecha`). */
export interface Harvest {
  /** `IdAjenaCosecha`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** A harvest (`CosechaSiega` 1) or a mowing (0). */
  readonly kind: "harvest" | "mowing";
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** The amount harvested (`Cantidad`), two decimals. */
  readonly quantity?: number;
  /** `Unidad` of the quantity. Catalogue `unit`. */
  readonly unit?: number;
  /** `DGCs`, at least one. */
  readonly dgcs: readonly HarvestDgc[];
  /** What the harvest is for (`FinalidadCosecha.IdFinalidad`). Catalogue `harvestPurpose`. */
  readonly purposes?: readonly number[];
  /** Where the crop residues go (`DestinoRestoVeg.IdDestinoRest`). Catalogue `cropResidueDestination`. */
  readonly residueDestinations?: readonly number[];
  /** Seed for sowing was obtained (`SemillasSiembra`). */
  readonly seedsObtained: boolean;
  /** Plants, parts of plants or seedlings for planting were obtained (`Plantas`). */
  readonly plantsObtained: boolean;
  /** Left unharvested for environmental reasons (`SinCosechado`). */
  readonly leftUnharvested: boolean;
  /** The mown residues were left on the soil (`DepositadoSuelo`). */
  readonly residuesLeftOnSoil: boolean;
  readonly machinery?: readonly Machinery[];
}

/** A field operation, such as tillage, pruning or clearing (`LaboresCulturales`). */
export interface FieldOperation {
  /** `IdAjenaLabor`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** `TipoLabor`. Catalogue `fieldOperationType`. */
  readonly type: number;
  /** The cleared residues were left on the soil (`DepositadoSueloDesb`). */
  readonly clearingResiduesLeftOnSoil?: boolean;
  /** The pruning residues were left on the soil (`DepositadoSueloPoda`). */
  readonly pruningResiduesLeftOnSoil?: boolean;
  readonly machinery?: readonly Machinery[];
  /** `DGCs`, at least one. */
  readonly dgcs: readonly CoveredDgc[];
}

/** A plant-protection product applied to seed (`UsoSemillaTratada.ProductosFito`). */
export interface SeedTreatmentProduct {
  /** `TipoProducto`. Catalogue `productType`. CUE 3.11.4 requires it. */
  readonly type?: number;
  /** The trade name, up to 250 characters. Seed bought already treated may have none (Anexo V 3.11). Not part of the CUE document. */
  readonly tradeName?: string;
  /** `NumRegistro`, up to 10 characters. */
  readonly registrationNumber?: string;
  /** `MateriaActiva`, for an exceptional authorisation, up to 99999. Catalogue `exceptionalAuthorisation`. */
  readonly activeSubstance?: number;
  /** The volume or weight applied (`Cantidad`), two decimals. */
  readonly quantity: number;
  /** `Unidad`. Catalogue `unit`. CUE 3.11.4 requires it; Annex III, Part I, B.i takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, up to 150 characters. */
  readonly unitLabel?: string;
}

/**
 * A use of treated seed (`UsoSemillaTratada`): seed bought treated, or
 * treated on the holding or at a conditioning centre. RD 1311/2012, Annex
 * III, Part I, B, e asks for the product used.
 */
export interface TreatedSeedUse {
  /** `IdAjenaSemillaTrat`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `Tratamiento`. Catalogue `seedTreatment`. CUE 3.11.4 requires it. */
  readonly treatment?: number;
  /** The kind of seed treatment in words, up to 150 characters. */
  readonly treatmentLabel?: string;
  /** The date the seed was bought or treated (`Fecha`). */
  readonly date: string;
  /** The crop of the seed (`Producto`). Catalogue `crop`. CUE 3.11.4 requires it; Annex III, Part I, B.e takes it or `cropLabel`. */
  readonly crop?: number;
  /** The crop in words, up to 150 characters. */
  readonly cropLabel?: string;
  /** The lot of the seed bought (`NumeroLote`), up to 10 characters. */
  readonly lot?: string;
  /** Kilograms of seed bought or treated (`Cantidad`), two decimals. CUE 3.11.4 requires it; Annex III, Part I, B.e asks for the product used, not the seed's weight. */
  readonly quantity?: number;
  /** The products the seed was treated with. */
  readonly products?: readonly SeedTreatmentProduct[];
  /** `Eficacia`. Catalogue `efficacy`. The CUE 3.11.4 schema requires it. */
  readonly efficacy?: number;
  /** The assessment of efficacy in words, up to 150 characters. */
  readonly efficacyLabel?: string;
  /** `Observaciones`, up to 150 characters. */
  readonly notes?: string;
}

/** Equipment that applied a treatment away from the land, identified by exactly one of its registrations or the holding's own name for it. */
export interface ApplicatorEquipment {
  /** ROMA registration (`NumROMA`), up to 12 characters. */
  readonly roma?: string;
  /** REGANIP registration (`NumREGANIP`), up to 12 characters. */
  readonly reganip?: string;
  /** Owned by the holding (`EquipoPropio`). */
  readonly own?: boolean;
  /** Name of equipment that can't be registered (`IdEquipoAplicador`), up to 50 characters. */
  readonly unregisteredId?: string;
}

/** Who applied a treatment away from the land, and with what (`IdentificadorAplicador`). */
export interface Applicator {
  /** The applicator's ROPO registration (`AplicadorEmpresa.NumROPO`), up to 14 characters. */
  readonly ropo: string;
  readonly equipment: ApplicatorEquipment;
}

/** A plant-protection product applied to a harvested product (`TratamientosPostCosecha.ProductosFito`). */
export interface PostHarvestProduct {
  /** `TipoProducto`. Catalogue `productType`. CUE 3.11.4 requires it. */
  readonly type?: number;
  /** The trade name as applied: RD 1311/2012, Annex III, Part I, B, g. Up to 250 characters. Not part of the CUE document. */
  readonly tradeName: string;
  /** `NumRegistro`, up to 10 characters. The `annex-iii` target requires it or `activeSubstance`. */
  readonly registrationNumber?: string;
  /** `MateriaActiva`, for an exceptional authorisation, up to 99999. Catalogue `exceptionalAuthorisation`. */
  readonly activeSubstance?: number;
  /** The volume or weight applied (`Cantidad`), two decimals. */
  readonly quantity: number;
  /** `Unidad`. Catalogue `unit`. CUE 3.11.4 requires it; Annex III, Part I, B.i takes it or `unitLabel`. */
  readonly unit?: number;
  /** The unit in words, up to 150 characters. */
  readonly unitLabel?: string;
}

/** The problems a post-harvest treatment targets, as {@link TreatmentTargets}. */
export type PostHarvestTargets = Pick<
  TreatmentTargets,
  "diseases" | "pests" | "regulators" | "labels"
>;

/** A treatment of a harvested plant product (`TratamientosPostCosecha`). */
export interface PostHarvestTreatment {
  /** `IdAjenaTratamPostco`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaActuacion`. */
  readonly date: string;
  /** The product treated (`ProductoVegetal`). Catalogue `plantProduct`. CUE 3.11.4 requires it; Annex III, Part I, B.e takes it or `productLabel`. */
  readonly product?: number;
  /** The product treated in words, up to 150 characters. */
  readonly productLabel?: string;
  /** Kilograms of the product treated (`Cantidad`), two decimals. CUE 3.11.4 requires it; Annex III, Part I, B.f asks for no amount of harvested product. */
  readonly quantity?: number;
  readonly targets: PostHarvestTargets;
  /** `Justificaciones.JustAct`, at least one. Catalogue `justification`. CUE 3.11.4 requires it. */
  readonly justifications?: readonly number[];
  /** At least one. */
  readonly products: readonly PostHarvestProduct[];
  /** At least one. */
  readonly applicators: readonly Applicator[];
  readonly adviser?: TreatmentAdviser;
  /** `Eficacia`. Catalogue `efficacy`. CUE 3.11.4 requires it; Annex III, Part I, B.j takes it or `efficacyLabel`. */
  readonly efficacy?: number;
  /** The assessment of efficacy in words, up to 150 characters. */
  readonly efficacyLabel?: string;
  /** `Observaciones`, up to 150 characters. */
  readonly notes?: string;
}

/** A building or installation that was treated (`Edificaciones`). */
export interface TreatedBuilding {
  /**
   * The building's identifier (`IdEdificacion`), up to 10 digits. UNVERIFIED:
   * where it comes from; Anexo V 3.11 calls the building "identificada en el
   * REA", so the register's own identifier is expected.
   */
  readonly building: number;
  /** The volume treated (`Volumen`), two decimals, when less than the whole building. */
  readonly volume?: number;
  /** `Unidad` of the volume: cubic or square metres. Catalogue `unit`. */
  readonly unit?: number;
  /** The unit in words, such as `m³`, up to 150 characters. */
  readonly unitLabel?: string;
}

/** The problems a treatment of buildings targets, as {@link TreatmentTargets}. */
export type PremisesTargets = Pick<TreatmentTargets, "diseases" | "pests" | "labels">;

/** A treatment of buildings and installations (`TratamientosEdifInstalaciones`). */
export interface PremisesTreatment {
  /** `IdAjenaTratamEdif`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** At least one. */
  readonly buildings: readonly TreatedBuilding[];
  /** `FechaActuacion`. */
  readonly date: string;
  readonly targets: PremisesTargets;
  /** `Justificaciones.JustAct`, at least one. Catalogue `justification`. CUE 3.11.4 requires it. */
  readonly justifications?: readonly number[];
  /** At least one, each with a dose or a quantity. */
  readonly products: readonly TreatmentProduct[];
  /** At least one. */
  readonly applicators: readonly Applicator[];
  readonly adviser?: TreatmentAdviser;
  /** `Eficacia`. Catalogue `efficacy`. CUE 3.11.4 requires it; Annex III, Part I, B.j takes it or `efficacyLabel`. */
  readonly efficacy?: number;
  /** The assessment of efficacy in words, up to 150 characters. */
  readonly efficacyLabel?: string;
  /** `Observaciones`, up to 150 characters. */
  readonly notes?: string;
}

/** A soil cover on permanent crops (`DatosCubierta`). */
export interface SoilCover {
  /** `IdAjenaCubierta`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** The date the cover was established (`FecEstablecimientoCub`). */
  readonly establishedOn: string;
  /** The cover's width in metres (`AnchuraCubierta`), two decimals. */
  readonly width?: number;
  /** The width free of the canopy's projection, in metres (`AnchuraLibreProy`), two decimals. */
  readonly freeCanopyWidth?: number;
  /**
   * `TipoCobertura`, up to 99. Catalogue `coverType`. UNVERIFIED: its width.
   * Anexo VI's descriptor (3.11.4) gives it one digit here and two in the
   * covers of a crop delimitation, from the same catalogue.
   */
  readonly type?: number;
  /** `DGCs`, at least one. */
  readonly dgcs: readonly DgcReference[];
}

/** The animals of one livestock farm and species that grazed (`Animales`). */
export interface GrazingAnimals {
  /** The livestock farm's REGA code (`REGA`), up to 14 characters. */
  readonly rega: string;
  /** How many (`Numero`), up to 10 digits. */
  readonly count: number;
  /** `Especie`. Catalogue `animalSpecies`. */
  readonly species: number;
}

/** A grazing (`Pastoreo`). */
export interface Grazing {
  /** `IdAjenaPastoreo`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** Animals of others grazed (`AnimalesTerceros`). At least this or `ownAnimals` is true. */
  readonly thirdPartyAnimals: boolean;
  /** The holding's own animals grazed (`AnimalesPropios`). */
  readonly ownAnimals: boolean;
  readonly animals?: readonly GrazingAnimals[];
  /** `DGCs`, at least one. */
  readonly dgcs: readonly CoveredDgc[];
}

/** A sale of the harvest (`ComercializacionVD`). */
export interface Sale {
  /** `IdAjenaVenta`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start: string;
  /** `FechaFin`. */
  readonly end: string;
  /** `ProductoVegetal`. Catalogue `plantProduct`. */
  readonly product: number;
  /** A sale of the marketed harvest (`TipoVenta` 1) or a direct sale (0). */
  readonly kind?: "marketed" | "direct";
  /** `Cantidad`, two decimals. */
  readonly quantity: number;
  /** `Unidad`. Catalogue `unit`. */
  readonly unit: number;
}

/** Energy the holding used (`EnergiaUtilizada`). Only its identifier is compulsory. */
export interface EnergyUse {
  /** `IdAjenaEnergia`, up to 10 digits. */
  readonly id: number;
  readonly deleted?: boolean;
  /** `FechaInicio`. */
  readonly start?: string;
  /** `FechaFin`. */
  readonly end?: string;
  /** The crop the energy is attributed to (`Cultivo`). Catalogue `crop`. */
  readonly crop?: number;
  /**
   * `TipoEnergia`, up to 999. Catalogue `energyType`. UNVERIFIED: Anexo VI's
   * descriptor (3.11.4) calls it a catalogue of "detalles de tipos de
   * energía"; FEGA publishes one energy catalogue, "Tipo de energía".
   */
  readonly energyType?: number;
  /** `Cantidad`, two decimals. */
  readonly quantity?: number;
  /** `Unidad`, up to 999. Catalogue `unit`. */
  readonly unit?: number;
}
