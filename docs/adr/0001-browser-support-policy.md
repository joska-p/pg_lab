# Browser support: modern Baseline with feature-detected degradation

PG_LAB is a personal, developer-facing workbench, so it targets modern Baseline browsers rather than legacy ones. Newly Available features may be used when they degrade gracefully; interactive features with no graceful fallback (`<input type="checkbox" switch>`, `accent-color`, `progress()`) get explicit feature-detected fallbacks or polyfills. `light-dark()` (Baseline since 2024-05-13) is used natively with no LightningCSS polyfill, because enabling that polyfill drops all colors on the Vite dev server (tracked in a separate bug) and it would fight StyleX's emitted CSS.

The default Theme is `system`. Every app entry point declares `<meta name="color-scheme" content="light dark">`, then uses a classic inline script to apply a stored `light` or `dark` override before the first render. The shared CSS defaults `:root` to `color-scheme: light dark` and maps the metadata's `light`/`dark` value back to the root element. This keeps the initial canvas and native browser UI scheme-agnostic without waiting for application JavaScript.

## Considered Options

- Mandatory fallbacks for every Newly Available feature: rejected — it drags `@supports` and legacy WebKit through the token layer for little benefit on a dev-facing tool.
- Evergreen-only, no fallbacks anywhere: rejected — it leaves `switch` and `accent-color` broken where unsupported.

## Consequences

- Only features below the graceful-degradation bar carry fallback code.
- The browser-support policy lives here, not scattered per component. Revisiting it means superseding this ADR.
