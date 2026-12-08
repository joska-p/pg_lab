# Prefer native form controls over custom-drawn controls

The package's Toggle, Slider, Checkbox, and RadioGroup previously drew custom visuals over native inputs to preserve a neon brand identity. We decided to prefer native controls — native `<input type="checkbox" switch>` with a conditional polyfill, a plain native range input, and `accent-color` for checkboxes and radios — and accept the loss of custom visual identity. Native controls preserve keyboard, pointer, touch, IME, and assistive-technology behavior for free, and modern web guidance recommends exhausting native customization before re-implementing a control.

## Consequences

- `SurfaceStyleProps` (background, border, radius, elevation) are removed from these four controls.
- `Toggle`, `Checkbox`, and `RadioGroup` keep only `color`, mapped to `accent-color`.
- `Slider` loses `color` entirely and renders identically across apps.
- Downstream call sites that passed these props are updated in the same change.
- Segmented controls and the surface-driven visuals of Button/Card/Badge/Readout are out of scope.
