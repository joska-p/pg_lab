# Workflow

How a task moves from idea to merged change in PG_LAB.

## Starting a task

1. Read `AGENTS.md`, the [coding conventions](../conventions/CONCISE.md), and the [glossary](../GLOSSARY.md).
2. Find or open the ticket in GitHub Issues (see [issue-tracker.md](./issue-tracker.md)).
3. Work in the smallest package that owns the change: `apps/playground` for the Workbench, `packages/<name>` for a reusable library.
4. Run the final check before calling it done.

## Verification

- `vp check --fix`: formats, lints and type-checks the workspace.
- `vp test`: runs the Vitest suites (`*.test.ts` colocated with the code).
- `vp build`: builds the workspace.
- `pnpm ready`: runs all three, in that order.

`vp -C <path>/<package> <task>` scopes any task to one package, e.g. `vp -C playground dev`.

## Updating shared docs

- **New or renamed concept**: update `docs/GLOSSARY.md` (consumer rules in [domain.md](./domain.md)).
- **Durable decision**: record an ADR in `docs/adr/`.
- **New coding rule**: add it to [CONCISE.md](../conventions/CONCISE.md) and the matching detailed file under `docs/conventions/`.
- **Tracker, labels or domain-doc rules changed**: edit the files in `docs/agents/`.

Write code, docs and specs in English; discuss in French.
