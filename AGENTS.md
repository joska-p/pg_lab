# PG_LAB

PG_LAB is a personal creative coding Workbench: a Vite+ monorepo of React 19 Experiments and shared packages.

- Package manager: pnpm 12 (Vite+ `vp` orchestrates tasks).
- `vp check --fix` formats, lints and type-checks the workspace; `vp -C <package> <task>` runs a task in one package.
- Layout: the Workbench is `apps/playground`; reusable packages live in `packages/`.
- Packages are deep modules: see [docs/packages/README.md](docs/packages/README.md) before adding or importing one.
- Discuss in French. Write code, docs and specs in English.

## Pointers

- Writing or reviewing code: [coding conventions](docs/conventions/CONCISE.md) (detailed explanations in [docs/conventions/README.md](docs/conventions/README.md)).
- Starting a task or updating shared docs: [workflow](docs/agents/workflow.md).
- Introducing, clarifying or renaming a project concept: [glossary](docs/GLOSSARY.md) and [domain docs](docs/agents/domain.md).
- Looking up tool docs or local CLI tools: [tooling](docs/agents/tooling.md).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (`joska-p/pg_lab`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical triage roles, each label string equal to its role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one glossary (`docs/GLOSSARY.md`) plus ADRs in `docs/adr/`. See `docs/agents/domain.md`.

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.
  If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
