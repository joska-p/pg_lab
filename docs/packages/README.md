# Packages

Every package under `packages/` is a **deep module**: a lot of behaviour behind a small interface.

## Shape

```
packages/<name>/
  package.json      ← `exports` declares the public surface
  src/
    index.ts        ← an entry point (public)
    client.ts       ← another entry point (public)
    lib/            ← implementation (private)
    tests/          ← tests and fixtures (private)
```

The public surface is whatever `package.json` `exports` says it is — usually a few small
root files. Everything else under `src/` is private to the package.

## The rules

1. **Entry points only.** Code outside a package (app, tooling or another package) may import
   it only through the paths declared in its `exports`, never its `src/` internals.
2. **Intra-package freedom.** A package's own files import each other freely.
3. **Tests are private.** Tests may import public entry points and their own fixtures, but
   never another package's internals — and production code never imports a test file.
4. **No cycles.** No dependency cycles (type-only cycles excepted; currently a warning).

No barrels. Expose several small entry points (`index.ts`, `client.ts`, …) instead of
re-exporting a whole subtree through one giant `index.ts`.

## Checking the boundaries

```bash
vpr lint:boundaries
```

It also runs as part of `vpr ready`, and CI enforces it. To copy the shape of a package,
point `vp create new-mini-app` at it, or read an existing one.
