# @hussmartinez/campos-sdk

## 0.2.0

### Minor Changes

- [#13](https://github.com/ie-huss-martinez/campos-sdk/pull/13) [`a707eba`](https://github.com/ie-huss-martinez/campos-sdk/commit/a707eba903e7198fc2c03698d52ab340a7dbc4cd) Thanks [@hussmartinez](https://github.com/hussmartinez)! - Adds four blocks of the CUE document to the model: sowings and plantings (`SiembraPlantacion`), harvests and mowings (`Cosecha`), field operations (`LaboresCulturales`) and changes of crop (`CambioCultivoDGC`).
  
  - A logbook takes `sowings`, `harvests`, `fieldOperations` and `cropChanges`, with the new types `Sowing`, `Harvest`, `FieldOperation`, `CropChange`, `Machinery`, `CoveredDgc` and `HarvestDgc`. `validateLogbook` checks them with the existing issue codes.
  - `CATALOGUE_NAMES` gains `plantProduct`, `harvestPurpose`, `cropResidueDestination` and `fieldOperationType`.
  - `renderCue` writes the four blocks in CUE 3.11.4. It returns `REQUIRED_BY_TARGET` for a sowing without its seed quantity or its acquisition date, which the schema requires, and `NOT_REPRESENTABLE` for a machine's duration that isn't a whole number and for two identical machines in one activity.
  - `renderLogbookCsv` exports four more files: `cambios-de-cultivo.csv`, `siembra.csv`, `labores.csv` and `cosecha.csv`. The printed logbook is unchanged: RD 1311/2012, Annex III doesn't ask for them.
  
  **Changed:** `renderCue` now returns `NOT_REPRESENTABLE` for a treatment whose crop delimitations mix some with a soil cover and some without, which FEGA's descriptor forbids in one activity. Record such a treatment as two.
  
  **Known limit:** a sowing of the holding's own seed (`materialAcquired: false`) can't be written as CUE 3.11.4 yet, because the schema requires an acquisition date and no official source says what to send without one. `validateLogbook` accepts it, and the CSV export has it.

- [#15](https://github.com/ie-huss-martinez/campos-sdk/pull/15) [`cda9082`](https://github.com/ie-huss-martinez/campos-sdk/commit/cda9082b156b2fe634ef946f9d53e663e77f4d3f) Thanks [@hussmartinez](https://github.com/hussmartinez)! - Adds the remaining blocks of the CUE document 3.11.4, so the model now holds every block the schema declares.
  
  - A logbook takes `treatedSeedUses` (`UsoSemillaTratada`), `postHarvestTreatments` (`TratamientosPostCosecha`), `premisesTreatments` (`TratamientosEdifInstalaciones`), `soilCovers` (`DatosCubierta`), `grazings` (`Pastoreo`), `sales` (`ComercializacionVD`), `energyUses` (`EnergiaUtilizada`) and `preventiveMeasures` (`MedidaPreventivaCultural`), with their types. `validateLogbook` checks them with the existing issue codes.
  - `CATALOGUE_NAMES` gains `preventiveMeasure`, `seedTreatment` and `animalSpecies`.
  - `renderCue` writes the eight blocks in CUE 3.11.4. It returns `REQUIRED_BY_TARGET` for a use of treated seed without its efficacy, and `NOT_REPRESENTABLE` for two products written the same in one activity and for a grazing that mixes crop delimitations with and without a soil cover.
  - `renderLogbookHtml` prints three more tables in section B of RD 1311/2012, Annex III, Part I: uses of treated seed, post-harvest treatments and treatments of buildings. A logbook with none of them prints the three tables as empty.
  - `renderLogbookCsv` exports those three tables as `semilla-tratada.csv`, `tratamientos-postcosecha.csv` and `tratamientos-edificaciones.csv`, after `tratamientos.csv`, and five files more: `medidas-preventivas.csv`, `cubierta.csv`, `pastoreo.csv`, `ventas.csv` and `energia.csv`.
  
  If you rely on the order of the files `renderLogbookCsv` returns, look them up by `name` instead: the new files come between the earlier ones.

## 0.1.0

### Minor Changes

- [#8](https://github.com/ie-huss-martinez/campos-sdk/pull/8) [`f3fe12d`](https://github.com/ie-huss-martinez/campos-sdk/commit/f3fe12d695e8c7f6478fc92eb6b50b96367127ac) Thanks [@hussmartinez](https://github.com/hussmartinez)! - First release. Builds Spain's Cuaderno Digital de Explotación Agrícola from typed records of a holding:
  
  - `validateLogbook` checks untrusted records and returns a frozen logbook, or every issue with a stable code and a path, without repeating the rejected value (an activity's own `id` is the one exception, as `recordId`). It checks NIFs, dates, formats and limits, and optionally codes against your SIEX catalogue snapshots.
  - `renderCue` writes the CUE document, version 3.11.4 of FEGA's Anexo VI, for an IUWS `crear` call: treatments, fertilisation, fertilisation plans, irrigation, soil analyses and declared crop delimitations. `cueVersionForInterface` maps a community's interface version to it.
  - `renderLogbookHtml` prints the whole of RD 1311/2012, Annex III, Part I as one self-contained HTML document, in Spanish.
  - `renderLogbookCsv` exports the same tables as CSV files for spreadsheets set up for Spain, with formulas neutralised.
