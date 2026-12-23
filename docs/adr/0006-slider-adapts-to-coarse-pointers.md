# Slider adapts to coarse pointers instead of competing with touch scrolling

In a scrollable control panel, a wide native range input captures touch drags meant for scrolling.
The problem is worst where several sliders are stacked in the mobile panel, so replacing the range
with something gesture-compatible is better than tuning around it.

`Slider` now keeps an editable value field on every input type and adapts its primary control to the
pointing device:

- **Fine pointer**: the native `<input type="range">` plus an editable value field beside it. The
  slider stays the quick exploration control, while the field allows exact entry.
- **Coarse pointer** (`(pointer: coarse)`): the range is not rendered. The row becomes a compact
  stepper — a 44px decrement button, the editable value field, and a 44px increment button — so
  vertical scrolling is never intercepted by a track. All leaves keep 44px touch targets.

The value field is a `<input type="text">` with an `inputMode` matched to the constraint (`numeric`,
`decimal`, or `text` when negatives are possible), not `type="number"`: no spinner arrows, no wheel
value changes, and no mobile keyboard mismatch. Drafts are committed on Enter or blur, clamped and
rounded to the step precision; invalid drafts revert, Escape cancels, and ArrowUp/ArrowDown step the
value. A decimal comma is accepted alongside the dot. On coarse pointers the field uses 16px text to
avoid iOS Safari's focus zoom.

The device capability is read with `useSyncExternalStore` on `matchMedia('(pointer: coarse)')` rather
than a viewport width query: a touch tablet in landscape is just as affected as a phone, while a
narrow desktop panel is fine with a mouse.

## Considered Options

- A custom slider with `touch-action: pan-y` / press-to-drag gating: rejected — it replaces the
  native control that ADR 0002 keeps, and adds gesture state for little benefit.
- Keeping the range behind an explicit reveal toggle on touch: rejected — an extra mode and
  discoverability cost for a secondary interaction; direct entry and steppers cover the task.
- Editable value field only on touch, plain output on desktop: rejected — exact entry is useful on
  desktop too, and one value control keeps the component simpler.

## Consequences

- Every `Slider` consumer adapts without API changes; existing props stay the same.
- The range is absent from the DOM on coarse pointers, so the field is the labelled control there;
  on fine pointers the label targets the range and the field is named `<label> value`.
- The former `<output>` is gone; the value is always an editable text field.
- Slider gesture behavior on real touch devices remains a browser-evidence claim to check visually.
