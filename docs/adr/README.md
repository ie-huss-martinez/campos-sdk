# Architecture decision records

Each record captures one significant decision: the context that forced it, what we chose, the alternatives we rejected and the consequences we accept. A decision is significant when it affects the public API, the output formats, security or dependencies, or is hard to reverse.

Records are numbered and immutable. To change a decision, write a new record that supersedes the old one and link the two.

Use [`template.md`](template.md) for new records. Name files `NNNN-short-title.md`, taking the next free number.

| # | Decision | Status |
|---|---|---|
| [0001](0001-independence-from-the-sdk-family.md) | Independence from the `@hussmartinez` SDK family | Accepted; its separate-reviewer clause amended by [0013](0013-author-self-merge-and-cohesive-prs.md) |
| [0002](0002-scope-and-architecture.md) | Scope and architecture: one model, validated at the boundary, rendered per target | Accepted |
| [0003](0003-tooling-build-and-release.md) | Tooling, build and release | Accepted; its first-publish token replaced by [0009](0009-first-publish-through-a-placeholder.md) |
| [0004](0004-official-fega-files.md) | Official FEGA files: what is committed, and on what terms | Accepted |
| [0005](0005-logbook-model-validation-and-cue-api.md) | The logbook model, validation and the CUE renderer's API | Accepted; its scope extended by [0010](0010-crop-activities.md) and [0011](0011-plant-protection-off-the-land-and-other-blocks.md); validation by target added by [0012](0012-validation-by-target.md) |
| [0006](0006-printable-logbook-as-html.md) | The printable logbook is one self-contained HTML document | Accepted; its note on missing sections amended by [0008](0008-annex-iii-part-a-and-soil-analyses.md), section B extended by [0011](0011-plant-protection-off-the-land-and-other-blocks.md), and its input widened by [0012](0012-validation-by-target.md) |
| [0007](0007-csv-export.md) | CSV export: the printed logbook's tables, safe to open in a spreadsheet | Accepted; export-only tables added by [0010](0010-crop-activities.md) |
| [0008](0008-annex-iii-part-a-and-soil-analyses.md) | Annex III, Part I, section A in the model, and soil analyses | Accepted; amends [0006](0006-printable-logbook-as-html.md) |
| [0009](0009-first-publish-through-a-placeholder.md) | The first publish goes through a placeholder, not a token | Accepted; amends [0003](0003-tooling-build-and-release.md); corrected on the placeholder's version |
| [0010](0010-crop-activities.md) | Crop activities: sowing, harvest, field operations and changes of crop | Accepted; amends [0005](0005-logbook-model-validation-and-cue-api.md) and [0007](0007-csv-export.md) |
| [0011](0011-plant-protection-off-the-land-and-other-blocks.md) | Plant protection away from the land, and the remaining blocks | Accepted; amends [0005](0005-logbook-model-validation-and-cue-api.md) and [0006](0006-printable-logbook-as-html.md) |
| [0012](0012-validation-by-target.md) | Validation by target: the CUE document or the printed logbook | Accepted; amends [0005](0005-logbook-model-validation-and-cue-api.md) and [0006](0006-printable-logbook-as-html.md); corrected in 0.3.1 on values the annex doesn't ask for |
| [0013](0013-author-self-merge-and-cohesive-prs.md) | Author self-merge and cohesive pull requests | Accepted; amends [0001](0001-independence-from-the-sdk-family.md) |
