# Tooling

Local toolchain and CLI helpers for PG_LAB.

## Workspace

- pnpm 12 workspace; packages live in `apps/*`, `packages/*` and `tools/*`.
- `vp` (Vite+) orchestrates every task: `dev`, `build`, `test`, `lint`, `check`.
- Node `>=22.18.0`; the package manager is pinned in `package.json` (`devEngines`).

## Commands

| Command               | Does                                                     |
| --------------------- | -------------------------------------------------------- |
| `vp check --fix`      | Formats, lints and type-checks the workspace             |
| `vp test`             | Runs the Vitest suites                                   |
| `vp build`            | Builds the workspace                                     |
| `vp -C <pkg> <task>`  | Runs a task in one package (e.g. `vp -C playground dev`) |
| `vpr ready`           | `vp check && vp test && vp build && vpr lint:boundaries` |
| `vpr lint:boundaries` | Checks package boundaries with dependency-cruiser        |
| `vpr deps`            | Writes the workspace dependency graph to `.reports/`     |
| `vp dev`              | Starts the Workbench (`vp run website#dev`)              |

Staged files are checked on commit via the Vite+ hook in `.vite-hooks/`.

## Generated and shared config

- `tools/config`: shared `defineAppConfig` helper.
- `tools/lint`: shared lint presets (`base`, `node`, `react`) wired in the root `vite.config.ts`.
- `tools/new-mini-app`: generator for a new package.

## Scaffolding a mini-app

From the repo root:

```bash
vp create new-mini-app                                              # interactive
vp create new-mini-app -- --name <kebab-name> --directory packages/<kebab-name>
```

See `tools/new-mini-app/README.md` for the generated structure.

## Dead code

`knip.json` configures Knip; run it through the Vite+ tasks rather than invoking it directly.
