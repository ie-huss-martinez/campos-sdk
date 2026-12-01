---
"@hussmartinez/campos-sdk": minor
---

Adds four blocks of the CUE document to the model: sowings and plantings (`SiembraPlantacion`), harvests and mowings (`Cosecha`), field operations (`LaboresCulturales`) and changes of crop (`CambioCultivoDGC`).

- A logbook takes `sowings`, `harvests`, `fieldOperations` and `cropChanges`, with the new types `Sowing`, `Harvest`, `FieldOperation`, `CropChange`, `Machinery`, `CoveredDgc` and `HarvestDgc`. `validateLogbook` checks them with the existing issue codes.
- `CATALOGUE_NAMES` gains `plantProduct`, `harvestPurpose`, `cropResidueDestination` and `fieldOperationType`.
- `renderCue` writes the four blocks in CUE 3.11.4. It returns `REQUIRED_BY_TARGET` for a sowing without its seed quantity or its acquisition date, which the schema requires, and `NOT_REPRESENTABLE` for a machine's duration that isn't a whole number and for two identical machines in one activity.
- `renderLogbookCsv` exports four more files: `cambios-de-cultivo.csv`, `siembra.csv`, `labores.csv` and `cosecha.csv`. The printed logbook is unchanged: RD 1311/2012, Annex III doesn't ask for them.

**Changed:** `renderCue` now returns `NOT_REPRESENTABLE` for a treatment whose crop delimitations mix some with a soil cover and some without, which FEGA's descriptor forbids in one activity. Record such a treatment as two.

**Known limit:** a sowing of the holding's own seed (`materialAcquired: false`) can't be written as CUE 3.11.4 yet, because the schema requires an acquisition date and no official source says what to send without one. `validateLogbook` accepts it, and the CSV export has it.
