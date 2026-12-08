# new-mini-app

Generator Vite+ pour scaffolder une nouvelle mini-app depuis le template `specimen`.

## Usage

Depuis la **racine du monorepo** :

```bash
# Interactif : choisir le dossier cible (packages/, apps/, …) puis le nom
vp create new-mini-app

# Non-interactif
# `--directory` est passé à bingo, qui s'exécute depuis tools/ : d'où le ../
vp create new-mini-app -- --name <kebab-name> --directory ../packages/<kebab-name>
```

Le nom doit être en kebab-case et devient le nom du package : `@repo/<name>`.

**Exemple :**

```bash
vp create new-mini-app -- --name random-art --directory ../packages/random-art
```

Cela génère dans `packages/random-art/` :

```
packages/random-art/
├── index.html            ← favicon + /src/main.tsx
├── package.json          ← @repo/random-art, exporte ./Experiment
├── vite.config.ts        ← defineAppConfig() de @repo/config
├── tsconfig.json         ← references tsconfig.app.json + tsconfig.node.json
├── tsconfig.app.json
├── tsconfig.node.json
├── .gitignore
├── public/
│   └── favicon.svg
└── src/
    ├── main.tsx          ← StrictMode + createRoot
    ├── App.tsx           ← ExperimentWrapper
    ├── Experiment.tsx    ← ExperimentLayout + ErrorBoundary (panneau et scène)
    ├── style.css         ← styles de base de @repo/ui
    └── components/
        ├── Scene.tsx
        └── Controls.tsx  ← ControlPanel de @repo/ui
```

`vp create` intègre le package au workspace, installe les dépendances et formate le code.

Après génération :

```bash
cd packages/<name>
vp dev
```

## Structure générée

- React 19 + React Compiler (`react({ compiler: true })`)
- StyleX via `@stylexjs/unplugin` (CSS layers), configuré dans `@repo/config/defineAppConfig`
- Zustand déclaré en dépendance pour le state UI
- `ExperimentLayout`, `ErrorBoundary`, `ExperimentWrapper` et `ControlPanel` de `@repo/ui`
- Scripts `dev`, `build` (`tsc && vp build`) et `preview`
- Export `./Experiment` pour être monté par le Workbench
