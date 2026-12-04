---
"@hussmartinez/campos-sdk": minor
---

Validates a logbook for a target, so an application without FEGA's catalogue numbers can print the logbook RD 1311/2012, Annex III, Part I requires.

- `validateLogbook(input, { target })` takes `"cue-3.11.4"`, the default and the behaviour of 0.2.0, or `"annex-iii"`. `VALIDATION_TARGETS` lists them. The result is typed by the target: a `ValidLogbook` for the CUE and a `PrintableLogbook` for Annex III; `LogbookFor<T>` names it.
- The `annex-iii` target requires what the annex requires, cited item by item in ADR 0012: the holding's name, address, holder's name and whether it lies in protected areas; at least one parcel; each treatment's and fertilisation's area; a product's registration number; the product used on treated seed; a fertilisation's material and application. It takes words where a record has no FEGA code.
- Each code the printout shows has a twin for its words: `cropLabel`, `varietyLabel`, `unitLabel`, `efficacyLabel`, `typeLabel`, `methodLabel` and others, and `targets.labels` for the problems a treatment targets. The printout prints `label (code)` from your catalogue snapshot, then from the record's words, or the words alone. `renderCue` ignores them.
- `renderLogbookHtml` and `renderLogbookCsv` take either result. `renderCue` takes only a `ValidLogbook`, and returns `REQUIRED_BY_TARGET` for a logbook validated for Annex III.
- An issue raised because a target requires a field now carries `target`, such as `{ code: "REQUIRED", path: ["treatments", 0, "efficacy"], target: "cue-3.11.4" }`. So do the issues `renderCue` returns for what CUE 3.11.4 requires or can't hold. Codes are unchanged.

**Changed:** the printout writes a declared crop delimitation's variety after its crop, as `Trigo blando (1) / Variedad Ejemplo (101)`, since Annex III asks for both.

**Types:** the fields only the CUE needs are optional in the model types, such as `Treatment.efficacy` and `Holding.payingAgency`. Validation for the CUE still requires them. If your TypeScript code reads them from a validated logbook, add a check.
