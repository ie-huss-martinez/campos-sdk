---
"@hussmartinez/campos-sdk": minor
---

Adds the remaining blocks of the CUE document 3.11.4, so the model now holds every block the schema declares.

- A logbook takes `treatedSeedUses` (`UsoSemillaTratada`), `postHarvestTreatments` (`TratamientosPostCosecha`), `premisesTreatments` (`TratamientosEdifInstalaciones`), `soilCovers` (`DatosCubierta`), `grazings` (`Pastoreo`), `sales` (`ComercializacionVD`), `energyUses` (`EnergiaUtilizada`) and `preventiveMeasures` (`MedidaPreventivaCultural`), with their types. `validateLogbook` checks them with the existing issue codes.
- `CATALOGUE_NAMES` gains `preventiveMeasure`, `seedTreatment` and `animalSpecies`.
- `renderCue` writes the eight blocks in CUE 3.11.4. It returns `REQUIRED_BY_TARGET` for a use of treated seed without its efficacy, and `NOT_REPRESENTABLE` for two products written the same in one activity and for a grazing that mixes crop delimitations with and without a soil cover.
- `renderLogbookHtml` prints three more tables in section B of RD 1311/2012, Annex III, Part I: uses of treated seed, post-harvest treatments and treatments of buildings. A logbook with none of them prints the three tables as empty.
- `renderLogbookCsv` exports those three tables as `semilla-tratada.csv`, `tratamientos-postcosecha.csv` and `tratamientos-edificaciones.csv`, after `tratamientos.csv`, and five files more: `medidas-preventivas.csv`, `cubierta.csv`, `pastoreo.csv`, `ventas.csv` and `energia.csv`.

If you rely on the order of the files `renderLogbookCsv` returns, look them up by `name` instead: the new files come between the earlier ones.
