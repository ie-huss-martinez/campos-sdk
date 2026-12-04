---
"@hussmartinez/campos-sdk": patch
---

Validating for `annex-iii` no longer requires values RD 1311/2012, Annex III, Part I doesn't ask for: a fertiliser application's `sewageSludge`, a treatment equipment's `manual`, a fertigation's water, `nitrogenDose` and `phosphorusDose`, a treated seed use's `quantity` and a post-harvest treatment's `quantity`. They are optional in the model, and the `cue-3.11.4` target requires them, with the target named on the issue. The printed logbook leaves out what isn't given. TypeScript code that reads these fields from a validated logbook needs a check, as it does for the other values only the CUE needs.
