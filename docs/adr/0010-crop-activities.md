# 0010. Crop activities: sowing, harvest, field operations and changes of crop

- **Status:** Accepted
- **Date:** 2026-12-01
- **Amends:** [ADR 0005](0005-logbook-model-validation-and-cue-api.md), whose scope left these blocks waiting, and [ADR 0007](0007-csv-export.md), whose export had exactly the printed logbook's tables

## Context

[ADR 0005](0005-logbook-model-validation-and-cue-api.md) modelled what the law requires a logbook to hold, and left the other eleven activity blocks of the CUE document, `CambioCultivoDGC` and `MedidaPreventivaCultural` to wait for a need. A farm's logbook is of little use without what was sown, what was harvested and what was done to the land, so this record adds the four blocks that say it: `SiembraPlantacion`, `Cosecha`, `LaboresCulturales` and `CambioCultivoDGC`. The remaining blocks follow in their own record.

RD 1311/2012, Annex III, Part I asks for none of the four. They are content of the CUE document only.

What the official files say, read in the maintainer's copy ([ADR 0004](0004-official-fega-files.md)): the schema of document version 3.11.4, the descriptor of the same version in Anexo VI 4.10.0, and Anexo V 3.11.

- **The schema and the descriptor disagree again,** in more places than before:

  | Field | Descriptor 3.11.4 | Schema 3.11.4 |
  |---|---|---|
  | `SiembraPlantacion.Cantidad` | Optional. The change log of 3.11.2 says its obligation was removed | Required |
  | `SiembraPlantacion.FechaAdquisicion` | Compulsory, with no condition | Required, and given no type |
  | `SiembraPlantacion.UnidadDosisSiembra` | The unit of the sowing dose | Not declared |
  | `Maquinaria.Duracion` | `number(8,2)` | A whole number |
  | `Maquinaria`, every field | Compulsory in the three blocks | Required in `Cosecha` and `LaboresCulturales`, optional in `SiembraPlantacion` |
  | `Cosecha.GestionInsumos` | Compulsory | Not declared |

- **Anexo V adds conditions the other two don't have.**
  - The acquisition date is given "en caso de haberse adquirido".
  - Recording machinery is voluntary, and a machine's duration is in hours per hectare and repetition.
  - The seed quantity, the sowing dose and the sugar-beet sowing units exclude each other, and so do a planting's frame and its density, although the descriptor marks both of those compulsory for a planting.
- **The descriptor contradicts itself on one limit.** `DensidadPlantacion` is typed `number(6,2)` and given the format `9999999.99`.
- **Some of the descriptor's rules need the register.** "Todas las DGCs incluidas deben ser del mismo producto y variedad", and a flooding date "cuando el producto sea arroz", depend on the crop of a delimitation, which the library doesn't know for the register's delimitations.
- **One rule doesn't.** "No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta" is said of `TratamFito`, `Cosecha` and `Pastoreo`.
- **A change of crop has no identifier and no `Borrar`.** It is made "sobre una DGC ya existente en el REA o sobre una dada de alta anteriormente desde el CUE comercial" (Anexo VI, 3.1.5).
- **The schema forbids repeated items** (`uniqueItems`) in the lists of machines and of changes of crop, and in a sowing's list of crop delimitations.

## Decision

### Model

- **Four lists join the logbook:** `cropChanges`, `sowings`, `harvests` and `fieldOperations`. Names are English, with the official field in each one's documentation, as before.
- **A choice between two is a word, not a number:** a `Sowing` is a `"sowing"` or a `"planting"`, and a `Harvest` a `"harvest"` or a `"mowing"`. Each renderer writes its target's number.
- **A machine gives all six fields,** as the descriptor marks them, and recording machines stays optional. Its duration has two decimals, as the descriptor types it.
- **Rules that come from the official documents and need nothing else:**
  - Material that was acquired needs its acquisition date (`REQUIRED`). The holding's own material needs none.
  - A planting gives its frame, its density or both (`AT_LEAST_ONE`). That is the one reading that satisfies the descriptor, which wants both, and Anexo V, which wants one.
  - A change of crop refers to exactly one crop delimitation, the register's or a declared one, and the same change given twice is `DUPLICATE_ITEM`.
  - A list of soil covers, of harvest purposes or of residue destinations holds each code once, as every list of codes does.
- **The quantities of a sowing don't exclude each other in the model.** Anexo V says they do, but the schema requires the seed quantity of every sowing and planting, so a rule that refused it beside a dose would leave a sowing recorded by dose with no document it could be written to.
- **Four catalogues join `CATALOGUE_NAMES`:** `plantProduct`, `harvestPurpose`, `cropResidueDestination` and `fieldOperationType`.
- **No issue code is new.**

### CUE document

- **`CambioCultivoDGC` is written in `DatosExplotacion`, and the three activities in `ActividadesExplotacion`,** with every key in the schema's order.
- **What 3.11.4 requires and the model leaves optional is `REQUIRED_BY_TARGET`:**
  - the kilograms of seed of a sowing or planting;
  - its acquisition date. For material that wasn't acquired there is no date to give, and nothing official says what stands for one, so the library writes nothing and such a sowing can't be sent. See [UNVERIFIED](#unverified).
- **What 3.11.4 can't hold is `NOT_REPRESENTABLE`:**
  - a machine's duration that isn't a whole number;
  - two identical machines in one activity;
  - crop delimitations with a soil cover beside others without one, in a harvest. The rule is the descriptor's for treatments too, so a treatment is now checked the same way.
- **What the schema doesn't declare isn't written,** as [ADR 0005](0005-logbook-model-validation-and-cue-api.md) decided: the unit of the sowing dose and `GestionInsumos`. The model doesn't hold them either.

### CSV export and the printed logbook

- **The four kinds are exported as CSV files:** `cambios-de-cultivo.csv`, `siembra.csv`, `labores.csv` and `cosecha.csv`, after the files of the printed logbook's tables. Changes of crop come in date order, then as given; the activities in date order, then by identifier.
- **The printed logbook doesn't have them.** It is the logbook of RD 1311/2012, Annex III, Part I ([ADR 0006](0006-printable-logbook-as-html.md)), which doesn't ask for them.
- **Both still come from one tabulation.** It has the printed logbook's tables, which both renderers format, and the export's further tables, which only the CSV renderer asks for, so printing never builds them. [ADR 0007](0007-csv-export.md)'s rule becomes: every table of the printed logbook is a CSV file with the same cells, and the export may have more.

### Tests

- **Every rendered document is now also checked for order:** the keys of each object come in the order the schema declares them, in every fixture.

### UNVERIFIED

- **What to send as `FechaAdquisicion` for material that wasn't acquired.** The schema requires the field and gives it no type, so a value that isn't text, such as `null`, would pass it; a community may or may not accept that.
- **The limit of `DensidadPlantacion`.** The larger of the descriptor's two, 9,999,999.99 plants per hectare, is accepted, so no real density is refused here. A community may apply the smaller, 9,999.99.
- **The unit of `DosisSiembra`.** Anexo V gives kilograms per hectare for a sowing and units per hectare for a planting; the schema has no field to say which.
- **The catalogue codes** of field operations, harvest purposes, residue destinations and plant products aren't known here. The application supplies them.
- **Whether a community reads a repeated change of crop as an error or an edit.** The annex says a declared delimitation sent twice is an error, and says nothing of changes.

## Alternatives considered

- **Writing `null` as the acquisition date of material that wasn't acquired:** sowings of a holding's own seed, which are common, could be sent. The schema's missing type looks like it was meant for that, but it is a guess, and [ADR 0002](0002-scope-and-architecture.md) allows none: a value a target requires and the model lacks is an issue, never a default. When a source settles it, the renderer changes and the model doesn't.
- **A machine's duration as a whole number in the model:** no `NOT_REPRESENTABLE` to handle. Real durations are fractions of an hour per hectare, the descriptor gives them two decimals, and the model outlives this version of the schema.
- **Enforcing Anexo V's exclusions between quantities:** closer to one official file, against another. See the model's decision above.
- **The cover rule as a rule of the model:** one place for it. A treatment or a harvest on covered and uncovered land in one go is a real event that the logbook should hold; it is this version of the document that can't.
- **Printing the four tables:** one document with everything. The printed logbook is what an inspector reads against Annex III, and four more tables would lengthen it with what the regulation doesn't ask for there. Printing a table later means moving it from one list to the other.
- **Checking that an activity's delimitations share a crop:** the descriptor asks for it. The library doesn't know the crop of a delimitation the register holds, so the check would cover only declared ones and promise more than it does.

## Consequences

- **A holding's sowings, harvests, field operations and changes of crop reach the administration** through the same document as its treatments, and can be handed to an adviser as CSV.
- **A sowing of the holding's own seed can't be written as CUE 3.11.4** until a source says what its acquisition date is. The application gets `REQUIRED_BY_TARGET`, and can leave such a sowing out of what it sends.
- **A treatment on covered and uncovered delimitations together now stops `renderCue`,** where 0.1.0 wrote it. The application splits it in two.
- **The CSV export has files the printed logbook has no table for.** Anyone comparing the two finds the four extra files explained here.
- **The schema's order is now tested for every block,** the earlier ones included.
- **Seven activity blocks and `MedidaPreventivaCultural` remain** for the next record.
