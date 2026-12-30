# PG_LAB

PG_LAB is a personal creative coding Workbench: a Vite+ monorepo of React 19 Experiments and shared packages.

- Package manager: pnpm 12; Vite+ (`vp`) orchestrates tasks. `vp check --fix` formats, lints and type-checks; `vp -C <path>/<package> <task>` scopes a task to one package. `vpx` replace `npx` and `pnpm dlx`.
- Layout: the Workbench is `apps/playground`; reusable packages live in `packages/`.
- Packages are deep modules: read [docs/packages/README.md](docs/packages/README.md) before adding or importing one.
- Discuss in French. Write code, docs and specs in English.

## Testing

- The user verifies Experiments visually in the browser; treat them as prototypes.
- Never add Playwright or e2e tests unless asked to.
- Add lightweight unit tests only for key logic (algorithms, workers, lifecycle); skip tests for visual or UI wiring. Update only the unit tests affected by a behavior change.

## Pointers

- Writing or reviewing code: [coding conventions](docs/conventions/CONCISE.md) (details in [docs/conventions/README.md](docs/conventions/README.md)).
- Starting a task or updating shared docs: [workflow](docs/agents/workflow.md).
- Domain language: [glossary](docs/GLOSSARY.md), [domain docs](docs/agents/domain.md), and ADRs in `docs/adr/`.
- Tooling and local CLI: [tooling](docs/agents/tooling.md).
- Issues and triage: GitHub Issues (`joska-p/pg_lab`) via `gh`; see [issue tracker](docs/agents/issue-tracker.md) and [triage labels](docs/agents/triage-labels.md).

## CodeGraph

If `.codegraph/` exists, use CodeGraph before grep/read: MCP `codegraph_explore` or shell `codegraph explore "<query>"`. Trust its output; if a file is flagged as changed on disk, re-read that file directly. Without `.codegraph/`, skip CodeGraph entirely.
