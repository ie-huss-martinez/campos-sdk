# 0012. Validation by target: the CUE document or the printed logbook

- **Status:** Accepted
- **Date:** 2026-12-04
- **Corrected:** 2026-12-04, in 0.3.1. The annex-iii target first kept the model's requirement of values the annex doesn't ask for: whether equipment was used by hand, whether a sewage-sludge document was used, a fertigation's water, nitric nitrogen and phosphorus, the weight of treated seed and the weight of a harvested product treated. Only the CUE target requires them now, as items B.e, B.f, B.h, C.i and C.l below say.
- **Amends:** [ADR 0005](0005-logbook-model-validation-and-cue-api.md), whose validation required every code the CUE document needs, and [ADR 0006](0006-printable-logbook-as-html.md), whose renderer took only that logbook

## Context

`validateLogbook` checks a logbook against what the CUE document 3.11.4 requires, including the numbers of FEGA's SIEX catalogues: crop, variety, cropping system, product type, unit, pest, disease, weed, justification, efficacy, fertiliser material and method, irrigation system and others. `renderLogbookHtml` and `renderLogbookCsv` take only a logbook that passed.

The printed logbook doesn't need those numbers. RD 1311/2012, Annex III, Part I (consolidated text in the BOE, read on 2026-11-23; see [ADR 0008](0008-annex-iii-part-a-and-soil-analyses.md)) asks for the holding, its parcels and what was done on them, in words: the crop's species and variety, the pest to control, the product's trade name and registration number, the kilograms or litres used, an assessment of efficacy. An application that holds plant-protection register numbers, EPPO codes and words, but no FEGA catalogue numbers yet, can't print the logbook it is obliged to keep. The first consumer is in that position.

The model already leaves optional what the law doesn't require and lets a target ask for more: `renderCue` returns `REQUIRED_BY_TARGET` for a value CUE 3.11.4 needs that the model leaves optional ([ADR 0002](0002-scope-and-architecture.md), [ADR 0010](0010-crop-activities.md)).

## Decision

### API

- **`validateLogbook(input, { target })`** takes a target from `VALIDATION_TARGETS`:
  - `"cue-3.11.4"`, the default, checks what it checked in 0.2.0, so a call without a target behaves as before. Its result, `ValidLogbook`, renders as CUE, HTML and CSV.
  - `"annex-iii"` checks what RD 1311/2012, Annex III, Part I requires, below. Its result, `PrintableLogbook`, renders as HTML and CSV.
  - Any other value is `UNSUPPORTED_VERSION` at `options.target`.
- **The result's type follows the target,** through overloads: `ValidLogbook` without a target or with `"cue-3.11.4"`, `PrintableLogbook` with `"annex-iii"`, and either for a target known only as a `ValidationTarget`. `LogbookFor<T>` names the type for a target. Both are the model's `Logbook` with a brand only validation gives.
- **`renderLogbookHtml` and `renderLogbookCsv` take either.** `renderCue` takes only `ValidLogbook`. A `PrintableLogbook` passed to it past the type system, from JavaScript or through a cast, gets `REQUIRED_BY_TARGET` at the root: validation records which logbooks it accepted for Annex III, in a `WeakSet` that holds nothing alive.
- **Issues keep their codes.** An issue raised because a target requires a field the model leaves optional carries `target`, and its message names the target. So do the issues `renderCue` raises for what CUE 3.11.4 requires or can't hold. A missing code for the CUE is `REQUIRED`; a value Annex III needs, given neither as a code nor in words, is `AT_LEAST_ONE` at the code's path. Issues from the model's own rules carry no `target`.

### The model

- **A field only the CUE needs is optional in the model,** and its documentation says "CUE 3.11.4 requires it". The CUE target requires it.
- **A code the printout shows has a twin for its words,** named after it: `crop` and `cropLabel`, `efficacy` and `efficacyLabel`, `unit` and `unitLabel`, a fertiliser material's or application's `type` and `typeLabel`. An other protection measure's and a nutrient's words are `label`, and a treatment's problems in words are `targets.labels`. Words are text of up to 150 characters, checked as all text is.
- **The CUE document ignores the words.** A record may hold both; the CUE target still requires the code.
- **The printout prints a code as `label (code)`,** taking the label from the catalogue snapshot it is given, then from the record's words; a code with neither prints alone, and words without a code print as given.
- **A declared crop delimitation prints with its crop and variety,** `crop / variety`, since B.e asks for both.

### What the annex-iii target requires

Each line names the annex's item, the model's field and what the target requires. "Code or words" means the code or its `…Label`. Items the annex qualifies with "en su caso", "cuando proceda" or "si" are optional unless stated.

**A.1, holding:**

- a. Name and address: `holding.name` and `holding.address`, required. Registration number "en su caso": `reaCode`, optional; the printout's title falls back to the name.
- b. Holder's name and NIF: `holderName` and `holderNif`, required.
- c, d. Own staff, advisory entity: `staff`, `advisoryEntity`, optional.
- e. Whether the holding lies in the protected areas of art. 35: `protectedArea`, required. The annex asks the question of every holding.
- f, g. Drinking-water bodies and abstraction points: `waterBodies`, `abstractionPoints`, optional.
- h. Own application equipment: `ownEquipment`, optional; each piece keeps the model's rules.

**A.2, parcels:** the annex asks for "una relación de las parcelas", so `parcels` is required with at least one.

- a. to c. Number, SIGPAC reference, area: required by the model already.
- d. SIGPAC use and land use: required by the model already. Species and variety for woody crops: `crop`/`cropLabel` and `variety`/`varietyLabel`, optional, as the library can't tell a woody crop.
- e. Dryland or irrigated, open air or protected: required by the model already; the irrigation system, `irrigationSystem`/`irrigationSystemLabel`, optional.
- f. Certification: optional.

**A.3, soil:** `soilAnalyses`, optional, as the annex makes the data compulsory only a year after MAPA's sampling guides. Its codes were optional already.

**B, plant-protection treatments,** on the land, of seed, of harvested products and of buildings:

- a. Date: required by the model already.
- b. Parcel, premises or means of transport: `dgcs` or `buildings`, required by the model already.
- c. Pest to control: `targets`, with at least one code or one problem in `targets.labels`.
- d. Applicator and, where there is one, adviser: `applicators` (ROPO) required by the model already; `adviser` optional.
- e. Crop, with species and variety: on a declared crop delimitation, crop and variety each as a code or in words. A delimitation of the register is described by the application's label, as before. For treated seed, the crop as a code or in words, and the product used: at least one product, each with its trade name, registration number or exceptional authorisation; the seed's weight, `quantity`, isn't asked. For a post-harvest treatment, the product treated as a code or in words.
- f. Area treated, in hectares: on a treatment on the land, each crop delimitation's `area`, required. The volume of a building, "en los casos en que proceda": optional, as before. The weight of a harvested product treated, `quantity`, isn't asked.
- g. Product's trade name and registration number: `tradeName` required by the model already; `registrationNumber`, or `activeSubstance` for an exceptional authorisation, required. A non-chemical measure gives its type as a code or in words.
- h. Equipment, with its registration: required by the model already. Whether it was used by hand, `manual`, isn't asked.
- i. Kilograms or litres: a dose or quantity, required by the model already, and its `unit` as a code or in words.
- j. Assessment of efficacy: `efficacy` as a code or in words, on the land, of harvested products and of buildings. For treated seed the model leaves it optional, as before.
- k. Other observations: `notes`, optional.

The CUE's justifications (`justifications`), product type and seed treatment aren't in the annex: optional for this target, as are the values B.e, B.f and B.h say aren't asked.

**C, fertilisation and irrigation:**

- a. Date: required by the model already.
- b. Area: each crop delimitation's `area` on a fertilisation, required.
- c. Kind of treatment: `application` required, with its `type` as a code or in words.
- d. Material: `material` required, with its `type` as a code or in words.
- e. Supplier and its REGA, NIF or NIMA: optional, as the model holds them.
- f. Way of application, including fertigation and its system: `application.method` as a code or in words; a fertigation's `irrigationSystem` as a code or in words.
- g. Machine: optional, as the annex says.
- h, i. Agronomic value and heavy metals in sludge, "en su caso": optional; a nutrient that is given names its `type` as a code or in words. Whether a sewage-sludge document was used, `application.sewageSludge`, isn't asked: C.i asks only for the metals.
- j. Dose: `application.dose`, required, with its `unit` as a code or in words.
- k. Service company: optional.
- l. Irrigation water, "en el caso del regadío y siempre que se cumplan los requisitos del artículo 17". A record can't tell whether article 17 applies, so a fertigation's water (`quantity` or `dose`), `nitrogenDose` and `phosphorusDose` are optional; each one given takes its unit as a code or in words. An irrigation's water is required by the model, with its `unit` as a code or in words. An irrigation's `system` is optional.

Section C's items apply "para cada tratamiento", a fertiliser's application. An irrigation without fertiliser isn't one: the printed logbook keeps irrigations, as before, with their water and unit, and an irrigation's area stays optional.

**Beyond the annex:** a fertilisation plan's previous crop takes a code or words, and is optional for this target. The blocks the printed logbook leaves out (sowings, harvests, field operations, changes of crop, soil covers, grazings, sales, energy and preventive measures) keep their model rules under both targets, codes included; an application without the codes leaves them out.

The model's own rules hold for both targets: identifiers, dates, lengths, list bounds, and the rules between fields. In the records sections B and C describe, a value the annex doesn't ask for is optional in the model and required by the CUE target alone, as every field "CUE 3.11.4 requires it" documents.

## Alternatives considered

- **A separate `validateForPrint` function:** a name that says what it is for. It would repeat every option of `validateLogbook`, and a third target, such as a later CUE version, would need a third function. A target option composes with the catalogues and with versions to come.
- **Two model types, one with every CUE code required:** a `ValidLogbook` whose codes are typed as present. It would duplicate a thousand lines of types and keep them in step by hand. The model is version-neutral ([ADR 0002](0002-scope-and-architecture.md)): what a target needs is the target's to check.
- **Codes optional only in validation, the model unchanged:** no change to the types. A `PrintableLogbook` would then claim codes it doesn't hold.
- **Placeholder codes in the application, such as 0 for an unknown crop:** no change here. A printout would show invented codes, and a CUE document built from the same records would carry them to the administration.
- **Relaxing the renderers instead of validation:** print whatever is there. Nothing would then check that the printout holds what the annex requires.

## Consequences

- **An application without FEGA's numbers can print and export its logbook** from what it holds, and gets a precise issue for each Annex III item it lacks.
- **The same records validated for the CUE name each FEGA code still missing,** with the target, so an application can measure how far it is from sending the CUE document.
- **Calls without a target behave as in 0.2.0,** apart from issues now carrying `target` where a target requires the field, and the fields the model now accepts: the words, which were unknown fields before.
- **TypeScript code that reads a validated logbook sees the CUE-only codes as optional.** `renderCue` writes them as before. Code that reads them needs a check; the model keeps one shape for every target.
- **The printed logbook adds the variety to a declared crop delimitation's crop,** in every table that refers to one: `Trigo blando (1) / Variedad Ejemplo (101)`.
- **A third target, such as a later CUE version,** adds a value to `VALIDATION_TARGETS` and says which fields it requires.
