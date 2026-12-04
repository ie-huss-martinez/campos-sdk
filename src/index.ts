/**
 * Builds Spain's Cuaderno Digital de Explotación Agrícola (CUE) from typed
 * records of a holding. See docs/adr/0002-scope-and-architecture.md.
 *
 * @packageDocumentation
 */

export type { CatalogueEntry, CatalogueName, CatalogueSnapshot } from "./catalogues.ts";
export { CATALOGUE_NAMES } from "./catalogues.ts";
export type { CueDocument, RenderCueOptions } from "./cue/render.ts";
export { renderCue } from "./cue/render.ts";
export type { CueVersion } from "./cue/versions.ts";
export { CUE_VERSIONS, cueVersionForInterface, INTERFACE_VERSIONS } from "./cue/versions.ts";
export type { Issue, IssueCode, PathSegment, Result } from "./issues.ts";
export { ISSUE_CODES } from "./issues.ts";
export type * from "./model.ts";
export type { CsvFile, LogbookCsv, RenderCsvOptions } from "./print/csv.ts";
export { renderLogbookCsv } from "./print/csv.ts";
export type { LogbookHtml, RenderHtmlOptions } from "./print/html.ts";
export { renderLogbookHtml } from "./print/html.ts";
export type { DgcLabel } from "./print/labels.ts";
export type { ValidationTarget } from "./targets.ts";
export { VALIDATION_TARGETS } from "./targets.ts";
export type { LogbookFor, ValidateOptions } from "./validate.ts";
export { validateLogbook } from "./validate.ts";
