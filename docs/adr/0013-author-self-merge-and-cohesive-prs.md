# 0013. Author self-merge and cohesive pull requests

- **Status:** Accepted; amends [0001](0001-independence-from-the-sdk-family.md)
- **Date:** 2026-11-24 (recorded in-repo 2026-12-08)

## Context

[ADR 0001](0001-independence-from-the-sdk-family.md) carried over the SDK family's separate-reviewer rule ("review by someone other than the author"). Because `campos-sdk` is a standalone, zero-dependency domain library with strict automated gates (`pnpm verify`, 100% coverage, independence check, changeset check, and CodeRabbit on every push), waiting for a separate reviewer session on every small pull request added coordination overhead without improving quality.

On 2026-11-24 the maintainer decided that the author may merge its own pull requests in `campos-sdk` and should prefer fewer, cohesive pull requests over tiny atomic ones.

## Decision

Amend [ADR 0001](0001-independence-from-the-sdk-family.md)'s separate-reviewer clause for this repository:

- **Cohesive pull requests:** deliver a complete, coherent piece of work per pull request (for example model, validation, and renderer together) instead of splitting it into many tiny atomic pull requests.
- **Author self-merge:** the author (human or coding agent) may squash-merge its own pull request — and Dependabot pull requests — once all of the following hold:
  1. CI (`verify`, `changeset`, `pr-title`, and matrix tests) is green on the current head.
  2. The branch is up to date with `main`.
  3. Every review thread (including CodeRabbit's) has been fixed or answered and resolved.
  4. The author has read the full diff against the decision records and official sources.
- **Curated squash history:** squash-merge onto a linear `main` with title `<PR title> (#N)` and a 2–6 line plain-prose body wrapped at 72 characters explaining what changed and why.

## Alternatives considered

- **Keep a mandatory separate reviewer session for every PR:** preserves parity with the editor SDK family, but creates idle round-trips and extra token/session churn on an independent library whose automated gates already cover types, 100% coverage, packaging, and diff review.

## Consequences

- `AGENTS.md` and `CONTRIBUTING.md` document one consistent self-merge procedure.
- Other repositories in the `@hussmartinez` SDK family are unaffected and keep their separate-reviewer policy.
- External contributors still follow standard pull request review with a maintainer merging once checks and review threads are green.
