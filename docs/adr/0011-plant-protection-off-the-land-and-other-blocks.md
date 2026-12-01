# 0011. Plant protection away from the land, and the remaining blocks

- **Status:** Accepted
- **Date:** 2026-12-01
- **Amends:** [ADR 0005](0005-logbook-model-validation-and-cue-api.md), whose scope left these blocks waiting, and [ADR 0006](0006-printable-logbook-as-html.md), whose section B had one table

## Context

After [ADR 0010](0010-crop-activities.md), seven activity blocks of the CUE document 3.11.4 and one list of the holding's data weren't modelled:

- **Plant protection that isn't a treatment of a crop on the land:** `UsoSemillaTratada`, `TratamientosPostCosecha`, `TratamientosEdifInstalaciones` and `MedidaPreventivaCultural`.
- **The rest:** `DatosCubierta`, `Pastoreo`, `ComercializacionVD` and `EnergiaUtilizada`.

### What the law asks

RD 1311/2012, Annex III, Part I, B asks for its fields "para cada tratamiento que se realice en la explotación", and three of them reach beyond the land:

- **b:** the parcel "o en su caso, local o medio de transporte tratado";
- **e:** "si es cultivo herbáceo y la siembra se realiza con semilla tratada, indicar el producto utilizado";
- **f:** "en los casos en que proceda, como tratamiento de locales, el volumen tratado expresado en metros cúbicos".

So treated seed, treated buildings and, as a treatment carried out on the holding, treated harvest belong to the printed logbook. The annex asks for nothing about covers, grazing, sales, energy or preventive measures.

### What the official files say

Read in the maintainer's copy ([ADR 0004](0004-official-fega-files.md)): the schema and the descriptor of document version 3.11.4, Anexo V 3.11, and FEGA's list of catalogues of 23 November 2026.

- **The descriptor has more than the schema declares:**

  | Block | In the descriptor only |
  |---|---|
  | `UsoSemillaTratada` | `IdAjenaSiembraPlant`, which links the use to a sowing, and a compulsory list of `DGCs` |
  | `TratamientosPostCosecha` | A product's `Dosis` |
  | `DatosCubierta` | `ActividadCubierta`, a compulsory list of what was done on the cover and when |
  | `ComercializacionVD` | The invoice, the lot, the buyer and a list of `DGCs` |
  | `EnergiaUtilizada` | A compulsory list of `DGCs` |
  | `ActividadAgraria` | The whole block |

- **The schema requires what the descriptor leaves optional,** once: the efficacy of a use of treated seed, which the descriptor asks for only for two kinds of seed treatment.
- **The descriptor makes three fields of a use of treated seed depend on the code of its kind of treatment:** the lot, the products and the efficacy. It names the kinds "a", "b", "2" and "3", and the catalogue's codes aren't known here.
- **The blocks away from the land take fewer kinds of problem.** A post-harvest treatment has no weeds, and a treatment of buildings neither weeds nor regulators, in the schema and the descriptor alike.
- **Their applicator's equipment has four fields,** with none of a sprayer's. Their adviser has a treatment's fields in another order.
- **A grazing is by the holding's animals, by others' or by both:** "No puede indicarse No a la vez en animales terceros y propios".
- **The descriptor's rule against covered and uncovered crop delimitations in one activity** is said of `Pastoreo` too.
- **Energy needs only its identifier.** Every other field is optional in the schema, the descriptor and Anexo V.
- **The schema forbids repeated items** (`uniqueItems`) in the lists of products of the three blocks.
- **A building is "identificada en el REA"** (Anexo V), by a number of up to ten digits.
- **A preventive measure the register already has is refused.** The annex's example of a failed request says "la medida cultural preventiva 2 ya está registrada".

## Decision

### Model

- **Eight lists join the logbook:** `preventiveMeasures`, `treatedSeedUses`, `postHarvestTreatments`, `premisesTreatments`, `soilCovers`, `grazings`, `sales` and `energyUses`. With them the model holds every block the schema of 3.11.4 declares.
- **Products keep their trade name,** which RD 1311/2012 asks for (B, g) and the CUE document has no field for, as [ADR 0005](0005-logbook-model-validation-and-cue-api.md) decided for treatments. One exception: a product applied to seed may have none, because Anexo V leaves it empty for seed bought already treated.
- **Each block's product is what the schema can hold:**
  - a product applied to seed or to harvest has a quantity and no dose;
  - a product applied to a building has a dose or a quantity, never both, as a treatment's has.
- **Each block takes the kinds of problem it has,** and a field for another kind is an unknown field.
- **Rules that come from the official documents and need nothing else:**
  - A post-harvest treatment and a treatment of buildings need at least one problem, justification, product and applicator, and a treatment of buildings at least one building.
  - Their equipment is identified by exactly one of its ROMA or REGANIP registrations or the holding's name for it (`EXACTLY_ONE`).
  - A grazing is by the holding's animals, by others' or by both (`AT_LEAST_ONE`).
  - An energy use needs only its identifier. Its codes are checked on the day it starts or, without one, ends; with neither, a retired code isn't reported.
- **What depends on a catalogue's codes isn't checked:** which kinds of seed treatment need a lot, products or an efficacy.
- **Preventive measures are a list of codes of the logbook,** each given once. They have no date, so a retired code isn't reported.
- **Energy types are codes of the `energyType` catalogue,** which machinery already uses. See [UNVERIFIED](#unverified).
- **Three catalogues join `CATALOGUE_NAMES`:** `preventiveMeasure`, `seedTreatment` and `animalSpecies`. Treated harvest and sales take `plantProduct`, and covers `coverType`.
- **No issue code is new.**

### CUE document

- **Every block is written in the schema's order,** `MedidaPreventivaCultural` first in `DatosExplotacion`.
- **`REQUIRED_BY_TARGET`:** a use of treated seed without its efficacy.
- **`NOT_REPRESENTABLE`:**
  - two products that would be written the same in one use of treated seed, post-harvest treatment or treatment of buildings. Two products that differ only in their trade name are written the same, because the document has no field for it;
  - a grazing on crop delimitations with a soil cover beside others without one.
- **What the schema doesn't declare isn't written,** and the model doesn't hold it: the sowing a use of treated seed belongs to and its crop delimitations, what was done on a cover, a sale's invoice, lot and buyer, and the crop delimitations of energy and of sales.

### Printed logbook and CSV export

- **Section B gains three tables, after the treatments on the land:** uses of treated seed, post-harvest treatments and treatments of buildings. Their columns carry section B's letters where a field is one of its fields: the building under b, the volume treated under f.
- **A building is printed as `Edificación` and its number,** and a building treated whole says so.
- **The other five kinds are exported only,** as [ADR 0010](0010-crop-activities.md) decided for crop activities: `medidas-preventivas.csv`, `cubierta.csv`, `pastoreo.csv`, `ventas.csv` and `energia.csv`.
- **Every table of the printed logbook is still a CSV file with the same cells:** `semilla-tratada.csv`, `tratamientos-postcosecha.csv` and `tratamientos-edificaciones.csv`.

### Tests

- **The full fixture is rendered with every block the schema declares,** in its order.
- **Every key the schema declares is written by a fixture or a variant of one,** except two, which the test names with their reasons: the dose of a product applied to seed, which the descriptor doesn't define, and fertiliser equipment's `NumREGFER`, which the schema's own `oneOf` rejects ([ADR 0005](0005-logbook-model-validation-and-cue-api.md)).

### UNVERIFIED

- **Where `IdEdificacion` comes from.** Anexo V calls the building "identificada en el REA", so the register's own identifier is expected. The library takes a number of up to ten digits and checks nothing else.
- **The catalogue of an energy use's `TipoEnergia`.** The descriptor calls it "catálogo de detalles de tipos de energía" and gives it three digits; FEGA's list has one energy catalogue, "Tipo de energía", so that one is used, with the three digits.
- **The width of `DatosCubierta.TipoCobertura`.** The descriptor gives it one digit there and two in the covers of a crop delimitation, from the same catalogue. Two are accepted.
- **Which kinds of seed treatment need a lot, products or an efficacy.** The descriptor refers to catalogue entries by letter and by number.
- **Whether treated harvest belongs to Annex III's section B.** The annex names seed, premises and means of transport, and not harvest; the table is printed because the treatment is carried out on the holding, and section B is for each of those.
- **The catalogue codes** of seed treatments, animal species and preventive measures aren't known here. The application supplies them.

## Alternatives considered

- **Holding the descriptor's extra fields in the model,** such as a sale's buyer or what was done on a cover: ready for a version of the schema that declares them. Nothing could write them or test them today, a buyer is personal data the library would carry for no output, and adding an optional field later breaks nothing.
- **One product type for every block:** less to learn. A dose would then be accepted where the document can't hold it, and found only when rendering.
- **Writing the schema's `Dosis` for a product applied to seed:** every declared key would be written. The descriptor, which defines the fields, has no dose there, and its change log of 3.11.2 made the product's quantity compulsory.
- **A separate catalogue name for an energy use's type:** safe if FEGA's "detalles" turn out to be another catalogue. FEGA's list has no such catalogue, and a name in `CATALOGUE_NAMES` is public API that can't be taken back.
- **Preventive measures on the holding:** they are the holding's. In the CUE document they are a list beside the declared crop delimitations, which the logbook already holds, and keeping the two together keeps the model's shape close to what is sent.
- **Printing covers, grazing, sales, energy and preventive measures:** see [ADR 0010](0010-crop-activities.md). Annex III doesn't ask for them.
- **Leaving treated harvest out of the printed logbook:** the strictest reading of the annex. An inspector looking for every treatment carried out on the holding would then miss some.

## Consequences

- **The model covers the whole of the CUE document 3.11.4.** A later version of the document starts from a comparison with this one ([ADR 0002](0002-scope-and-architecture.md)).
- **The printed logbook has every treatment carried out on the holding,** on the land and away from it.
- **A logbook with none of the new records prints three more tables that say they are empty,** as every section does.
- **The application should send a preventive measure once.** The library writes every measure the logbook holds, and the annex's example shows the register refusing one it already has.
- **A use of treated seed with no efficacy can't be written as CUE 3.11.4.** The application gets `REQUIRED_BY_TARGET`.
- **Two products with the same registration, quantity and unit in one activity stop `renderCue`,** even under different trade names. The application adds their quantities.
- **What the descriptor has and the schema doesn't stays out,** until a version of the schema declares it.
