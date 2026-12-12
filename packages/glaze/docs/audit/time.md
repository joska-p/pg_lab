# Glaze time and frame scheduling audit

## Scope and evidence

This audit covers every file under `packages/glaze/src/core/time/**`:

- `Clock.ts` — the time source (`packages/glaze/src/core/time/Clock.ts:1-231`);
- `FrameScheduler.ts` — the animation-frame coordinator (`packages/glaze/src/core/time/FrameScheduler.ts:1-150`);
- `types.ts` — `FrameInfo` and `FrameSchedulerOptions` (`packages/glaze/src/core/time/types.ts:1-17`);
- `Clock.test.ts` (`packages/glaze/src/core/time/Clock.test.ts:1-126`) and `FrameScheduler.test.ts` (`packages/glaze/src/core/time/FrameScheduler.test.ts:1-199`).

Engine, React, scenarios, FPS, and the Shadertoy adapter are covered only where they are needed to establish the observable behavior of clock and scheduling; their complete audits live in [engine.md](./engine.md) and [react-facade.md](./react-facade.md). This is a **static audit**: source and tests were read, but no test, browser, or GPU program was run. Line citations refer to the current working tree.

- **Verified in code** means directly established by source, a test, or a repository call site.
- **Interpretation** means an inferred consequence, risk, or design judgment; it is not a claim about the author's intent.

Jargon used below is explained at first appearance; canonical definitions are proposed in section 8.

## 1. Purpose, in simple terms

Two small classes answer the question "when does the canvas draw, and how far has the simulation moved?"

1. **`Clock`** turns real time into _simulated time_ (seconds, scaled by a speed factor, pausable) and into _ticks due_ (discrete simulation steps, one per tick interval). It knows nothing about rendering or the GPU; its own JSDoc says exactly that (`packages/glaze/src/core/time/Clock.ts:39-42`).
2. **`FrameScheduler`** decides when a _frame_ (one rendered output) is produced. It owns the `requestAnimationFrame` loop, a _dirty_ flag for render-on-demand, and a public `Clock` (or none). Its class JSDoc states the key design rule: presentation cadence is independent of the tick rate — a running clock produces a frame on every animation frame, and ticks only decide how many times tick-cadence passes run inside that frame (`packages/glaze/src/core/time/FrameScheduler.ts:8-16`).

The scheduler is the _only_ production caller of `Clock.advance()`; `Engine` constructs the scheduler and forwards nothing else time-related (`packages/glaze/src/core/engine/Engine.ts:6-8,123-126`).

## 2. Public API and actual repository examples

### 2.1 Package surface

The package export map exposes every time module through `./core/time/*` (`packages/glaze/package.json:14`), and the public-export smoke test imports both `Clock` and `FrameScheduler` through package paths (`packages/glaze/src/tests/publicExports.test.ts:9-10,44-45`). `time/types.ts` exports `FrameInfo` and `FrameSchedulerOptions`; `Clock.ts` exports `ClockOptions`, `ClockStep`, `ClockChangeListener`, and `Clock` (`packages/glaze/src/core/time/Clock.ts:1-15`). An earlier re-export of `ClockStep` from `time/types.ts` was deliberately removed (git history: commit `8d3e9b6`, "stop re-exporting ClockStep from time/types.ts"), so consumers must import it from `Clock.ts`.

### 2.2 `Clock`

| API                                                                                          | Verified behavior                                                                                                                                                                                | Actual repository example                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `new Clock(options?)`                                                                        | `tickIntervalSeconds` (positive, default `1/60`), `speed` (nonnegative, default `1`), `paused` (default `false`); invalid values fall back (`packages/glaze/src/core/time/Clock.ts:23-24,54-61`) | Conway and SpeedLab: `new Clock({ tickIntervalSeconds: 1/8 })` (`packages/glaze/src/scenarios/conway/Scenario.tsx:20`, `packages/glaze/src/scenarios/speedlab/Scenario.tsx:19`); randomart: `new Clock({ paused: true })` (`packages/randomart-ui/src/Experiment.tsx:11`); Automa: `new Clock({ tickIntervalSeconds: 1/8 })` (`packages/automa/src/Experiment.tsx:24`)         |
| `isPaused`, `speed`, `tickIntervalSeconds`, `elapsedSeconds`, `tickCount`, `hasPendingSteps` | Observable getters (`packages/glaze/src/core/time/Clock.ts:63-90`)                                                                                                                               | SpeedLab controls subscribe with `useSyncExternalStore(clock.subscribe, () => clock.tickIntervalSeconds)` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:26-30`); randomart export reads `clock.elapsedSeconds` (`packages/randomart-ui/src/components/controls/ArtworkActions.tsx:33`)                                                                                  |
| `isRunning`                                                                                  | `!paused && speed > 0` (`packages/glaze/src/core/time/Clock.ts:71-74`)                                                                                                                           | Used by the scheduler's polling and render gates (`packages/glaze/src/core/time/FrameScheduler.ts:84-88,105-106`)                                                                                                                                                                                                                                                              |
| `subscribe(listener)`                                                                        | Stable arrow property; returns an unsubscriber; listeners notified on every effective state change (`packages/glaze/src/core/time/Clock.ts:92-97,226-230`)                                       | Wake-up wiring in the scheduler constructor (`packages/glaze/src/core/time/FrameScheduler.ts:39-44`); nine UI components use it for eleven `useSyncExternalStore` subscriptions (section 7)                                                                                                                                                                                    |
| `pause()` / `play()` / `togglePause()`                                                       | Idempotent pause/play; `togglePause` returns the new state; entering pause clears the last timestamp so the next delta is zero (`packages/glaze/src/core/time/Clock.ts:99-123`)                  | Every playback UI: `packages/glaze/src/scenarios/shadertoy/Controls.tsx:15-17`, `packages/glaze/src/scenarios/post-process/Controls.tsx:13-15`, `packages/randomart-ui/src/components/controls/PlaybackControls.tsx:19`; Conway and Automa auto-pause on mount (`packages/glaze/src/scenarios/conway/Controls.tsx:35-37`, `packages/automa/src/components/Controls.tsx:50-53`) |
| `setSpeed(speed)`                                                                            | Nonnegative; invalid keeps the current value; `0` clears the last timestamp (`packages/glaze/src/core/time/Clock.ts:125-135`)                                                                    | SpeedLab slider `0.1..4` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:12-13,41-43`)                                                                                                                                                                                                                                                                                    |
| `setTickInterval(seconds)`                                                                   | Positive; invalid keeps the current value (`packages/glaze/src/core/time/Clock.ts:137-144`)                                                                                                      | SpeedLab: `clock.setTickInterval(1 / rate)` with rate `1..30` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:10-11,37-39`); Automa: `clock.setTickInterval(1 / value)` guarded by `value >= 1`, slider range `1..64` (`packages/automa/src/components/Controls.tsx:25-29,60-61`)                                                                                         |
| `step(count = 1)`                                                                            | Queues `floor(count)` manual ticks for future frames; invalid or nonpositive counts are ignored (`packages/glaze/src/core/time/Clock.ts:146-155`)                                                | Step buttons in Conway, SpeedLab, post-process, Automa (`packages/glaze/src/scenarios/conway/Controls.tsx:44`, `packages/glaze/src/scenarios/speedlab/Controls.tsx:50`, `packages/glaze/src/scenarios/post-process/Controls.tsx:27`, `packages/automa/src/components/Controls.tsx:67`)                                                                                         |
| `reset()`                                                                                    | Zeroes accumulator, elapsed time, tick count, and the manual queue; clears the last timestamp; notifies (`packages/glaze/src/core/time/Clock.ts:157-164`)                                        | randomart "Reset" button (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-30`); Shadertoy reset (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`)                                                                                                                                                                                           |
| `advance(nowMilliseconds)`                                                                   | Consumes manual ticks and accumulated time, returns a `ClockStep` (`packages/glaze/src/core/time/Clock.ts:166-182`)                                                                              | Only the scheduler calls it, once per animation frame (`packages/glaze/src/core/time/FrameScheduler.ts:100`)                                                                                                                                                                                                                                                                   |

`ClockStep` is `{ ticksDue, elapsedSeconds, tickCount }` (`packages/glaze/src/core/time/Clock.ts:8-13`).

### 2.3 `FrameScheduler`

| API                           | Verified behavior                                                                                                                                                                                                                                                                                                       | Actual repository example                                                                                                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new FrameScheduler(options)` | `clock` omitted creates a default `Clock`; `clock: null` freezes time; `onFrame` required; `requestFrame`/`cancelFrame` default to `globalThis.requestAnimationFrame`/`cancelAnimationFrame` and are injectable (`packages/glaze/src/core/time/FrameScheduler.ts:30-45`, `packages/glaze/src/core/time/types.ts:11-17`) | The only production construction is inside `Engine` with the consumer-supplied clock (`packages/glaze/src/core/engine/Engine.ts:123-126`); tests inject a manual frame queue (`packages/glaze/src/core/time/FrameScheduler.test.ts:7-34`) |
| `clock`                       | Public `readonly` reference to the owned or supplied clock, `null` when disabled (`packages/glaze/src/core/time/FrameScheduler.ts:18`)                                                                                                                                                                                  | Not accessed outside the module in-repo (Engine keeps the scheduler private)                                                                                                                                                              |
| `invalidate()`                | Sets `dirty` and requests a frame if running (`packages/glaze/src/core/time/FrameScheduler.ts:51-55`)                                                                                                                                                                                                                   | Engine forwards controller/uniform/reset/resize invalidations here (`packages/glaze/src/core/engine/Engine.ts:119,143-157`)                                                                                                               |
| `start()`                     | Idempotent; refused after `dispose()`; marks dirty and schedules (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`)                                                                                                                                                                                               | `Engine.start()` (`packages/glaze/src/core/engine/Engine.ts:136-141`), called by React after publication (`packages/glaze/src/react/GlazeCanvas.tsx:56-63`)                                                                               |
| `stop()`                      | Cancels the pending frame; not exposed through Engine (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`)                                                                                                                                                                                                          | No in-repo caller outside `dispose()`; see engine.md F11                                                                                                                                                                                  |
| `dispose()`                   | Idempotent; stops and unsubscribes from the clock (`packages/glaze/src/core/time/FrameScheduler.ts:74-82`)                                                                                                                                                                                                              | `Engine.dispose()` (`packages/glaze/src/core/engine/Engine.ts:281`)                                                                                                                                                                       |
| `isRunning`                   | Whether `start()` is in effect (`packages/glaze/src/core/time/FrameScheduler.ts:47-49`)                                                                                                                                                                                                                                 | Asserted in lifecycle tests (`packages/glaze/src/core/time/FrameScheduler.test.ts:181-197`)                                                                                                                                               |

### 2.4 `FrameInfo`

The per-frame record passed to `onFrame` (`packages/glaze/src/core/time/types.ts:3-9`):

| Field                   | Meaning                                                                  |
| ----------------------- | ------------------------------------------------------------------------ |
| `timestampMilliseconds` | The animation-frame timestamp, in milliseconds                           |
| `deltaSeconds`          | Real seconds between _rendered_ frames; first rendered frame is `0`      |
| `elapsedSeconds`        | Simulated clock seconds for this frame; frozen at `0` with `clock: null` |
| `ticksDue`              | Number of tick-cadence pass executions for this frame                    |
| `frameIndex`            | Zero-based count of _rendered_ frames                                    |

## 3. Internal operation and complete control/data flow

### 3.1 Ownership and wiring

`FrameScheduler` owns the loop; `Clock` owns the math; neither owns rendering (`packages/glaze/src/core/time/FrameScheduler.ts:8-16`, `packages/glaze/src/core/time/Clock.ts:39-42`). The constructor wires one wake-up path: a clock subscription that re-schedules whenever a clock change leaves work to do (`packages/glaze/src/core/time/FrameScheduler.ts:39-44`):

```text
onClockChange: if (dirty || clock.isRunning || clock.hasPendingSteps) then scheduleNextFrame()
```

### 3.2 `Clock.advance()` — the complete time math

`advance(nowMilliseconds)` runs four stages (`packages/glaze/src/core/time/Clock.ts:166-182`):

1. **Manual queue** (`packages/glaze/src/core/time/Clock.ts:195-199`):

```text
manualTicks = min(pendingStepTicks, 8)
pendingStepTicks -= manualTicks
```

2. **Frozen short-circuit** (`packages/glaze/src/core/time/Clock.ts:170-172`): if paused or `speed === 0`, real time is not consumed at all and the step is committed with only manual ticks.

3. **Real delta** (`packages/glaze/src/core/time/Clock.ts:184-193`):

```text
deltaMilliseconds = max(0, nowMilliseconds - lastTimestampMilliseconds)
lastTimestampMilliseconds = nowMilliseconds
deltaSeconds = deltaMilliseconds / 1000
```

The first call after construction, `reset()`, entering pause, or setting speed to `0` has `lastTimestampMilliseconds === null`, records the timestamp, and returns a zero delta (`packages/glaze/src/core/time/Clock.ts:104,119,132,157-164,185-188`).

4. **Scaled time, ticks, commit** (`packages/glaze/src/core/time/Clock.ts:176-181,201-215,217-224`):

```text
scaledDeltaSeconds = deltaSeconds * speed
elapsedSeconds     += scaledDeltaSeconds
accumulatorSeconds += scaledDeltaSeconds

rawTicks = floor(accumulatorSeconds / tickIntervalSeconds)
if rawTicks <= 0:
    scheduledTicks = 0
else if rawTicks > 8:
    scheduledTicks = 8
    accumulatorSeconds = 0            // backlog discarded, not deferred
else:
    scheduledTicks = rawTicks
    accumulatorSeconds -= rawTicks * tickIntervalSeconds   // fractional remainder kept

ticksDue  = min(scheduledTicks + manualTicks, 8)
tickCount += ticksDue
```

`8` is `MAX_TICKS_PER_FRAME` (`packages/glaze/src/core/time/Clock.ts:17-21`), documented in French as the guard against the "death spiral" after a slowdown or tab return. The comment at `packages/glaze/src/core/time/Clock.ts:207` states the backlog policy explicitly: the surplus is thrown away so no backlog is maintained.

**Worked examples, all locked by tests.**

- _Fractional ticks accumulate_: interval `0.1 s`; `advance(0)` → `0` ticks; `advance(150)` → scaled `0.15 s`, `floor(0.15/0.1) = 1` tick, remainder `0.05 s` carried; `advance(250)` → `+0.10 s`, 1 tick (`packages/glaze/src/core/time/Clock.test.ts:17-31`).
- _Cap discards backlog_: interval `0.01 s`, speed `2`; after a `100 ms` frame the scaled delta is `0.2 s` → `rawTicks = 20 > 8` → `ticksDue = 8`, accumulator zeroed, `elapsedSeconds = 0.2`; the next same-timestamp advance yields `0` ticks; `+5 ms` recovers 1 tick (`packages/glaze/src/core/time/Clock.test.ts:33-51`).
- _Backwards timestamps_: after `advance(1000)`, `advance(500)` yields zero delta (clamped) and `advance(1100)` yields `0.6 s` of elapsed time — the delta is measured from the earlier, backwards timestamp (`packages/glaze/src/core/time/Clock.ts:190-192`, test `packages/glaze/src/core/time/Clock.test.ts:53-59`).
- _Manual steps drain while paused_: paused clock, `step(20)` → three advances deliver `8 + 8 + 4` ticks with `elapsedSeconds` staying `0` (`packages/glaze/src/core/time/Clock.test.ts:61-72`).
- _Pause/resume_: pausing clears the timestamp, so the paused gap contributes no time; the first frame after `play()` starts a fresh delta (`packages/glaze/src/core/time/Clock.ts:99-106`, test `packages/glaze/src/core/time/Clock.test.ts:74-86`).
- _Zero speed_: `isRunning` is false, automatic ticks and elapsed time stop, manual steps still work (`packages/glaze/src/core/time/Clock.ts:71-74,170-172`, test `packages/glaze/src/core/time/Clock.test.ts:88-98`).
- _Notification discipline_: no-op transitions (double `pause()`, `setSpeed(NaN)`, `setTickInterval(-1)`) do not notify; `reset()` does; after unsubscribe, notifications stop (`packages/glaze/src/core/time/Clock.test.ts:100-125`).

### 3.3 `FrameScheduler` — one animation-frame callback

`handleAnimationFrame` (`packages/glaze/src/core/time/FrameScheduler.ts:97-115`):

1. clears the stored handle, so a new frame can be requested reentrantly during this callback;
2. advances the clock with the RAF timestamp — or uses the shared frozen step `{ ticksDue: 0, elapsedSeconds: 0, tickCount: 0 }` when the clock is `null` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,100`);
3. applies the render gate:

```text
shouldRender = dirty || clockStep.ticksDue > 0 || clock.isRunning
```

(`packages/glaze/src/core/time/FrameScheduler.ts:105-106`); 4. on render, computes the presentation delta, clears `dirty` **before** calling `onFrame` — a comment explains this preserves an invalidation requested during rendering — then calls `onFrame` and increments `frameIndex` only after it returns (`packages/glaze/src/core/time/FrameScheduler.ts:117-136`); 5. re-schedules if work remains:

```text
shouldKeepPolling = dirty || clock.isRunning || clock.hasPendingSteps
```

(`packages/glaze/src/core/time/FrameScheduler.ts:84-88,112-114`).

The presentation delta is measured between **rendered** frames only (`packages/glaze/src/core/time/FrameScheduler.ts:138-149`):

```text
frameDeltaSeconds = max(0, timestampMilliseconds - lastRenderTimestampMilliseconds) / 1000
```

`lastRenderTimestampMilliseconds` is updated only inside `renderFrame`, so skipped animation frames do not consume delta time; the first rendered frame reports `0`.

### 3.4 Wake-up and render-on-demand decision table

| Clock state                           | Who schedules frames                                               | What renders                                         | Evidence                                                                                                                                 |
| ------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Running (`!paused && speed > 0`)      | Continuous: every callback re-schedules because `isRunning`        | Every animation frame, even with zero ticks due      | `packages/glaze/src/core/time/FrameScheduler.ts:84-88,105-106`; test `packages/glaze/src/core/time/FrameScheduler.test.ts:75-117`        |
| Paused or speed `0`, no pending steps | Only `invalidate()` (dirty)                                        | Only dirty frames                                    | `packages/glaze/src/core/time/FrameScheduler.ts:51-55,105-106`                                                                           |
| Paused, pending manual steps          | Clock subscription wakes on `step()`; polls until the queue drains | Each drain frame (`ticksDue > 0`)                    | `packages/glaze/src/core/time/FrameScheduler.ts:39-44,86`; test `packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`            |
| `clock: null`                         | Only `invalidate()`                                                | Only dirty frames; elapsed frozen at `0`, zero ticks | `packages/glaze/src/core/time/FrameScheduler.ts:5-6,31-32,100,105-106`; test `packages/glaze/src/core/time/FrameScheduler.test.ts:37-73` |
| Stopped (`stop()`) or not yet started | `invalidate()` records `dirty` but requests nothing                | Nothing until `start()`                              | `packages/glaze/src/core/time/FrameScheduler.ts:51-55,90-95`                                                                             |

`start()` sets `dirty = true` unconditionally, so an `invalidate()` recorded before `start()` is flushed by the first started frame (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`). Multiple invalidations between frames coalesce because at most one animation-frame handle is ever stored (`packages/glaze/src/core/time/FrameScheduler.ts:22,90-95`).

### 3.5 Invalidation during a frame and reentrancy

- An `invalidate()` call from inside `onFrame` survives: `dirty` is cleared before the callback and the post-callback `shouldKeepPolling` check re-schedules (`packages/glaze/src/core/time/FrameScheduler.ts:124-125,112-114`). Locked by test (`packages/glaze/src/core/time/FrameScheduler.test.ts:145-168`).
- A clock mutation from inside `onFrame` (for example `clock.pause()` in a frame callback) fires the clock subscription synchronously; because the handle was cleared at callback entry, `scheduleNextFrame()` can request the _next_ frame reentrantly. The single-handle guard then absorbs the normal post-callback reschedule. **Interpretation**: the result is at most one harmless extra wakeup — the following callback renders nothing when the clock is paused and nothing is dirty — but the next frame can be scheduled before `frameIndex` of the current one has been incremented.
- `stop()` from inside `onFrame` stops cleanly: the post-callback `scheduleNextFrame()` refuses to schedule because `running` is false (`packages/glaze/src/core/time/FrameScheduler.ts:90-95`).
- `dispose()` from inside `onFrame` is likewise absorbed by the `disposed` guard (`packages/glaze/src/core/time/FrameScheduler.ts:91`).

### 3.6 Consumption downstream

The scheduler hands `FrameInfo` to exactly one consumer in production, `Engine.renderFrame` (`packages/glaze/src/core/engine/Engine.ts:125`). Engine then:

1. maps `elapsedSeconds → uTime`, `deltaSeconds → uFrameDelta`, `frameIndex → uFrame` in the standard frame environment (`packages/glaze/src/core/engine/Engine.ts:53-59`);
2. passes `frame.ticksDue` to `PipelineRuntime.render`, which runs each `tick`-cadence pass `ticksDue` times and each `frame`-cadence pass once, reusing the same environment values for every repetition (`packages/glaze/src/core/engine/Engine.ts:326`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`);
3. notifies `subscribeFrame` listeners with the original `FrameInfo` (`packages/glaze/src/core/engine/Engine.ts:166-171,330-332`).

Frame-listener consumers of time data:

- `Fps` computes `1 / frame.deltaSeconds` for frames with positive delta and displays an exponentially smoothed readout with an idle timeout that drops back to `0 fps` (`packages/glaze/src/react/Fps.tsx:24-41,71-87`); the full analysis is react-facade §3.7 and R7.
- SpeedLab's readout shows `clock.tickCount` next to `frame.frameIndex`, `frame.elapsedSeconds`, a wall-clock reference, and `frame.deltaSeconds` (`packages/glaze/src/scenarios/speedlab/Readout.tsx:44-59`); its `frameUniforms` derives `uTickFlash` from `context.ticksDue > 0` (`packages/glaze/src/scenarios/speedlab/Scene.tsx:133-141`).
- The Shadertoy adapter maps `elapsedSeconds → iTime`, `deltaSeconds → iTimeDelta`, `frameIndex → iFrame`, and derives `iFrameRate` from a windowed average of deltas over `0.5 s` (`packages/glaze/src/core/shadertoy/adapter.ts:11-12,89-116`).

Note the deliberate decoupling: because the environment is computed once per rendered frame, a frame with `ticksDue = 3` runs its tick pass three times with identical `uTime`/`uFrame` values; there is no per-tick time interpolation anywhere in this domain.

### 3.7 Lifecycle

```text
constructed (subscribed to clock, no RAF)
    -> start()  -> running, first frame dirty
    <-> stop()  -> cancels pending frame; dirty survives; restartable
    -> dispose() -> terminal: stop + clock unsubscribe
```

- `start()` is idempotent and refused after disposal (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`); `stop()` cancels the pending frame and can be followed by `start()` (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`; test `packages/glaze/src/core/time/FrameScheduler.test.ts:170-198`).
- `dispose()` is idempotent, stops, and detaches the clock subscription so late `clock.step()` calls cannot wake anything (`packages/glaze/src/core/time/FrameScheduler.ts:74-82`; test `packages/glaze/src/core/time/FrameScheduler.test.ts:186-197`).
- `Clock.reset()` zeroes all progress but does not pause or resume; `Engine.reset()` deliberately does **not** call it — scenarios that need a time reset wire `clock.reset()` themselves (Shadertoy, randomart), while Conway/Automa resets leave the tick counter running (see 7.2 and engine.md F6).
- The scheduler never resets `frameIndex` or `lastRenderTimestampMilliseconds`; they live for the scheduler's lifetime, which under React equals one Engine identity (react-facade §4.4).

### 3.8 Exception behavior

**Verified in code.** Neither `handleAnimationFrame` nor `renderFrame` contains error handling (`packages/glaze/src/core/time/FrameScheduler.ts:97-136`). If `onFrame` throws:

1. the exception propagates out of the RAF callback (an uncaught asynchronous error);
2. `frameIndex` is not incremented (`packages/glaze/src/core/time/FrameScheduler.ts:135`);
3. the post-callback reschedule at `packages/glaze/src/core/time/FrameScheduler.ts:112-114` is never reached, so **the loop stalls** until something reaches `scheduleNextFrame()` again: an invalidation, or a clock notification while work remains, such as `play()`, `setSpeed(> 0)`, or `step()` (`packages/glaze/src/core/time/FrameScheduler.ts:39-44,84-95`). `start()` cannot recover it because `running` is still true and `start()` returns early (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`);
4. `dirty` was already cleared (`packages/glaze/src/core/time/FrameScheduler.ts:125`), so a stalled loop with a paused clock has no pending flag either — although an invalidation performed _inside_ the throwing callback would leave `dirty = true` and would be honored by a later recovery call.

Clock exceptions cannot trigger this from the time side: `advance()` performs pure arithmetic and notifies no listeners (`packages/glaze/src/core/time/Clock.ts:166-224`). This is the time-domain view of engine.md F1 (High) and react-facade R1; neither report's `onError` channel covers frame exceptions.

## 4. Conventions

### 4.1 Units

| Quantity                                                          | Unit                                                                         | Evidence                                                                                       |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `timestampMilliseconds`, `lastTimestampMilliseconds`, RAF handles | milliseconds                                                                 | `packages/glaze/src/core/time/types.ts:4`, `packages/glaze/src/core/time/Clock.ts:51,167,184`  |
| `tickIntervalSeconds`, `deltaSeconds`, `elapsedSeconds`, `speed`  | seconds; `speed` is dimensionless                                            | `packages/glaze/src/core/time/Clock.ts:3-4,11-12`, `packages/glaze/src/core/time/types.ts:5-6` |
| Mixed-unit record                                                 | One `FrameInfo` carries a millisecond timestamp next to second-valued deltas | `packages/glaze/src/core/time/types.ts:3-9`                                                    |

The clock has no internal timer: it is a pure push model, and the scheduler owns the only time source (the RAF timestamp, which shares `performance.now()`'s origin — **Interpretation** for the origin claim, **Verified in code** that the scheduler is the only in-repo `advance()` caller).

### 4.2 Rates, ranges, and defaults

- Default tick interval `1/60 s`; default speed `1`; default unpaused (`packages/glaze/src/core/time/Clock.ts:23-24,54-61`).
- Normalization: `tickIntervalSeconds` must be finite and `> 0`, `speed` finite and `>= 0`; invalid values fall back to the previous/default value silently — `Infinity` also falls back because `Number.isFinite(Infinity)` is false (`packages/glaze/src/core/time/Clock.ts:25-37`).
- Steady-state tick rate:

```text
ticksPerSecond ≈ speed / tickIntervalSeconds
effectiveCap   = 8 ticks per rendered frame  (MAX_TICKS_PER_FRAME)
```

so a 60 fps presentation supports up to `8 × 60 = 480` ticks/second before backlog discard begins; SpeedLab's sliders expose tick rate `1..30`/s and speed `0.1..4` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:10-14`).

- `step()` accepts any finite positive count, floors it, and queues it without an upper bound; fractional counts floor (`step(1.9)` → 1 tick, `packages/glaze/src/core/time/Clock.test.ts:95-97`).

### 4.3 Tick cap / backlog policy

- Scheduled ticks: excess beyond 8 per frame is **discarded** together with the whole accumulator, including any sub-tick remainder that would otherwise have been retained (`packages/glaze/src/core/time/Clock.ts:207-211`).
- Manual ticks: drained at most 8 per frame; the queue persists across frames while paused (`packages/glaze/src/core/time/Clock.ts:195-199`; test `packages/glaze/src/core/time/Clock.test.ts:61-72`).
- Consequence (**Verified in code**): after a backlog spill, `tickCount` grows by at most 8 while `elapsedSeconds` advanced by the full scaled delta — `tickCount ≠ floor(elapsedSeconds / tickIntervalSeconds)` in general. A tick-driven simulation falls behind `uTime` by design; SpeedLab exists precisely to make that divergence visible (`packages/glaze/src/scenarios/speedlab/Controls.tsx:94-110`).

### 4.4 `tickCount` vs `frameIndex` semantics

| Counter      | Counts                                                    | Reset by                                                         | First value                     |
| ------------ | --------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------- |
| `tickCount`  | ticks _delivered_ (post-cap) since construction/`reset()` | `Clock.reset()` only; not by `Engine.reset()`                    | `0`                             |
| `frameIndex` | _rendered_ frames; skipped animation frames do not count  | nothing in this domain; survives `Engine.reset()` (engine.md F6) | `0` on the first rendered frame |

### 4.5 Null clock vs paused clock vs zero speed

All three render on demand, with differences (**Verified in code**):

- `clock: null` — no tick source at all; `elapsedSeconds` is permanently `0`, `ticksDue` permanently `0`; wake-ups only via `invalidate()` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,100,105-106`).
- Paused clock — time frozen, but `step()` still queues and delivers ticks, and each delivery renders (`packages/glaze/src/core/time/Clock.ts:170-172`; `packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`).
- Zero speed — same frozen behavior as paused, reached through `setSpeed(0)`, which also clears the timestamp so restoring a positive speed causes no time jump (`packages/glaze/src/core/time/Clock.ts:125-135`).

### 4.6 Lifecycle defaults

A React provider without a `clock` prop creates `new Clock()` — `1/60 s`, speed `1`, running (`packages/glaze/src/react/GlazeProvider.tsx:22`). Consumers choose otherwise explicitly: Conway/SpeedLab/Automa run at 8 ticks/s; Conway and Automa additionally auto-pause on mount (`packages/glaze/src/scenarios/conway/Controls.tsx:35-37`, `packages/automa/src/components/Controls.tsx:50-53`); randomart ships paused (`packages/randomart-ui/src/Experiment.tsx:11`); equalizer and both Fracture experiments disable the clock entirely (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:18`, `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:16`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:39`).

## 5. Pitfalls, limitations, and defects

Severity reflects likely consumer impact, not author intent. Cross-domain duplicates keep the other report's identifier so the final reconciler can merge them.

### T1 — High: a frame exception stops rescheduling (shared with engine.md F1, react-facade R1)

**Verified in code.** `handleAnimationFrame` clears the handle, advances, renders, and only then re-schedules; there is no `try/catch` (`packages/glaze/src/core/time/FrameScheduler.ts:97-136`). An exception thrown by `onFrame` — which includes all of `Engine.renderFrame`: `frameUniforms`, the pipeline, pointer completion, and frame listeners (`packages/glaze/src/core/engine/Engine.ts:319-333`) — skips both the `frameIndex` increment and the reschedule. With a running clock this converts one bad frame into a permanently stalled animation; React's `onError` does not cover it (react-facade R1).

**Interpretation.** A single duplicate uniform or throwing listener freezes the canvas with no routed diagnostic. Recovery requires a later invalidation or a clock notification while work remains (`play()`, `setSpeed(> 0)`, or `step()`); `start()` is a no-op while the stalled scheduler is still marked running (`packages/glaze/src/core/time/FrameScheduler.ts:39-64,84-95`).

### T2 — Low: scheduled and manual ticks above the cap are silently dropped, not deferred

**Verified in code.** Both queues are drained before the sum is capped: `consumePendingStepTicks` removes up to 8 manual ticks from `pendingStepTicks` (`packages/glaze/src/core/time/Clock.ts:195-199`) and `consumeAccumulatedTicks` removes all due scheduled ticks from the accumulator (`packages/glaze/src/core/time/Clock.ts:201-215`), then `advance` commits `min(scheduledTicks + manualTicks, 8)` (`packages/glaze/src/core/time/Clock.ts:181`). If the two coincide above the cap — e.g. 8 scheduled backlog ticks after a tab return plus a `step()` click — the excess ticks are consumed from their queues and never run.

**Interpretation.** Discarding excess _scheduled_ ticks is the documented anti-backlog policy (`packages/glaze/src/core/time/Clock.ts:207`); discarding _explicitly requested_ manual ticks is stated nowhere and contradicts the paused behavior, where a 20-step queue always drains completely (`packages/glaze/src/core/time/Clock.test.ts:61-72`). No test covers the combined case. Practical exposure is narrow (requires a near-full scheduled backlog plus manual steps in the same frame).

### T3 — Low: presentation delta is unbounded after idle (limitation + policy question)

**Verified in code.** `computeRenderDeltaSeconds` clamps only the lower side, `max(0, …)` (`packages/glaze/src/core/time/FrameScheduler.ts:143-148`), and `lastRenderTimestampMilliseconds` is updated only on rendered frames (`packages/glaze/src/core/time/FrameScheduler.ts:117-136`). After a long sleep — paused/null-clock idle, `stop()`, or a hidden tab where RAF is throttled — the next rendered frame reports the entire gap as `deltaSeconds`.

**Interpretation.** Downstream effects: `uFrameDelta`/`iTimeDelta` spike for one frame (shader integration steps jump), `iFrameRate` momentarily collapses through the adapter's windowed average (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`), and `Fps` shows one near-zero sample before smoothing recovers (react-facade R7 covers the related blank/idle behavior). Whether a cap is wanted — and its value — is a policy question (section 9).

### T4 — Low: cap overflow discards the retained remainder too

**Verified in code.** When `rawTicks > 8`, the whole accumulator is zeroed (`packages/glaze/src/core/time/Clock.ts:208-210`) instead of subtracting only `8 * tickIntervalSeconds`. A frame 150 ms long at a 1/60 s interval (rawTicks `9`) throws away the equivalent of one whole tick that the "keep the remainder" branch would have preserved.

**Interpretation.** Consistent with "never maintain a backlog" but strictly lossier than necessary; sub-tick precision drift for the following frames. Trivial impact; listed for completeness.

### T5 — Low: clock listeners have no error isolation and are iterated live

**Verified in code.** `notifyListeners` iterates the `Set` directly (`packages/glaze/src/core/time/Clock.ts:226-230`); a throwing listener aborts the notification round, propagates out of the mutating API (`pause()`, `setSpeed(0)`, …), and skips later listeners. A listener added during iteration is visited in the same round (JavaScript `Set` semantics); one deleted before being visited is skipped. The scheduler's own listener is the first subscriber in practice, so a throwing UI listener could break the wake-up path that follows it.

**Interpretation.** Same pattern already noted for `EngineStore` (react-facade §3.5). Low because all nine current subscriber components (eleven subscriptions) are trivial snapshot getters (section 7).

### T6 — Low: the time base is an unenforced convention

**Verified in code.** `advance(nowMilliseconds)` is public and accepts any number (`packages/glaze/src/core/time/Clock.ts:166-167`), `FrameScheduler.clock` is public `readonly` (`packages/glaze/src/core/time/FrameScheduler.ts:18`), and nothing records which time base the clock is anchored to. The scheduler is the only in-repo caller (checked by repository-wide search, section 7.3).

**Interpretation.** An external `advance(performance.now())` interleaved with scheduler-driven advances silently corrupts delta computation and tick accounting. A documented "the scheduler owns the time base" contract (or a narrower API) would remove the sharp edge.

### Non-defect observations

- **Reentrant scheduling from clock listeners during a frame** is benign (section 3.5): coalesced by the single-handle guard.
- **`stop()` leaves `dirty` set** (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`): harmless because `start()` re-marks `dirty` anyway (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`).
- **`FROZEN_CLOCK_STEP` is a shared module-level object** (`packages/glaze/src/core/time/FrameScheduler.ts:5-6`): today it is only read; mutability would be a future hazard, not a current defect.
- **Same-timestamp `advance` calls yield zero delta** (`packages/glaze/src/core/time/Clock.test.ts:44-50`): expected push-model behavior.

## 6. Tests and missing coverage

### 6.1 Existing direct coverage

`Clock.test.ts` (`packages/glaze/src/core/time/Clock.test.ts`):

1. option normalization to defaults (`:6-15`);
2. fractional tick accumulation (`:17-31`);
3. speed scaling plus cap/backlog discard and recovery (`:33-51`);
4. backwards timestamps (`:53-59`);
5. queued manual steps draining while paused (`:61-72`);
6. pause/resume timestamp reset (`:74-86`);
7. zero speed with manual stepping (`:88-98`);
8. reset, notification discipline, and unsubscribe (`:100-125`).

`FrameScheduler.test.ts` (`packages/glaze/src/core/time/FrameScheduler.test.ts`):

1. on-demand rendering with `clock: null`, including idempotent `start()` (`:37-73`);
2. continuous presentation with zero-tick frames (`:75-117`);
3. manual-step wake-up and return to sleep (`:119-143`);
4. invalidation preserved across a frame (`:145-168`);
5. `stop()` cancellation, no scheduling while stopped, dispose detaching the clock subscription (`:170-198`).

Engine-level support: every direct Engine test constructs `clock: null` (`packages/glaze/src/core/engine/Engine.test.ts:65,87,333`), and `:323-353` proves no frames are scheduled before `start()`.

### 6.2 Missing coverage

- **T2 combined queue**: no test with scheduled and manual ticks due in the same `advance` (nothing asserts or forbids the drop).
- **Manual steps while running** at the scheduler level: the wake-up test uses a paused clock only (`packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`).
- **Exception paths**: no test that a throwing `onFrame` stalls the loop, that `frameIndex` freezes, or that a later `invalidate()` recovers (mirrors engine.md §6.2).
- **Idle deltas**: no test of `deltaSeconds` after a long sleep or hidden-tab gap, nor of the `iFrameRate`/`Fps` consequences.
- **Pause/state transitions mid-loop**: no scheduler-level test of `pause()`/`setSpeed()` called from inside `onFrame` (reentrant wake-up, section 3.5).
- **`setTickInterval` effects on an in-flight accumulator**: changing the interval leaves the accumulator in old-interval units; behavior is untested.
- **`requestFrame` throwing** or returning a colliding handle: untested (react-facade R2 covers the React-side analog).
- **Real timing**: all tests drive a manual frame queue (`packages/glaze/src/core/time/FrameScheduler.test.ts:7-34`); real RAF timestamp monotonicity, coalescing, and throttling are unexercised.

These are coverage observations, not claims that every untested path is defective.

## 7. Exhaustive usages

### 7.1 Inside `packages/glaze`

| Site                                                      | Usage                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/glaze/src/core/engine/Engine.ts:6-8,87,123-126` | Only production `FrameScheduler` construction; forwards consumer `clock`                                                                                                                                                                                                                                                                                         |
| `packages/glaze/src/react/GlazeProvider.tsx:22`           | Default `new Clock()` when the prop is omitted                                                                                                                                                                                                                                                                                                                   |
| `packages/glaze/src/react/hooks.ts:49-51`                 | `useClock()` returns the provider clock; throws on `clock: null`                                                                                                                                                                                                                                                                                                 |
| `packages/glaze/src/react/Fps.tsx:24-33`                  | Frame-listener sampling (consumes `FrameInfo`, not `Clock`)                                                                                                                                                                                                                                                                                                      |
| Conway                                                    | 8 ticks/s clock (`scenarios/conway/Scenario.tsx:20`); pause toggle, step, auto-pause on mount (`scenarios/conway/Controls.tsx:15-19,35-37,44`)                                                                                                                                                                                                                   |
| SpeedLab                                                  | 8 ticks/s clock (`scenarios/speedlab/Scenario.tsx:19`); tick-rate and speed sliders via `setTickInterval`/`setSpeed`, step, pause (`scenarios/speedlab/Controls.tsx:26-50`); readout of `tickCount`/`frameIndex`/`elapsedSeconds`/`deltaSeconds` (`scenarios/speedlab/Readout.tsx:44-59`); `uTickFlash` from `ticksDue` (`scenarios/speedlab/Scene.tsx:133-141`) |
| Shadertoy scenario                                        | `togglePause`; reset = `clock.reset()` + adapter reset + explicit `engine.invalidate()` because a paused clock renders only on invalidation (`scenarios/shadertoy/Controls.tsx:15-25`)                                                                                                                                                                           |
| Post-process scenario                                     | Pause toggle and step (`scenarios/post-process/Controls.tsx:9-29`)                                                                                                                                                                                                                                                                                               |
| Shadertoy adapter                                         | `FrameContext` time mapping (`core/shadertoy/adapter.ts:105-116`)                                                                                                                                                                                                                                                                                                |
| Tests                                                     | `publicExports.test.ts:9-10,44-45,57`; `hooks.test.tsx:29-31` (`useClock` probe); the time suites themselves                                                                                                                                                                                                                                                     |

### 7.2 External packages

| Package             | Usage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automa**          | Owns a stable 8 ticks/s `Clock` passed to the provider (`packages/automa/src/Experiment.tsx:24,68`); `useClock` drives pause toggle, a tick-interval slider (`setTickInterval(1/value)` guarded by `value >= 1`, slider `1..64`), auto-pause on mount, and a step button (`packages/automa/src/components/Controls.tsx:16-28,51,67`); `<Fps>` consumes frames indirectly (`:95`)                                                                                                                                                                                                                                             |
| **Randomart UI**    | Ships a paused clock (`packages/randomart-ui/src/Experiment.tsx:11`); play/pause and clock reset (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:12-30`); PNG export reads `clock.elapsedSeconds` as the render time (`packages/randomart-ui/src/components/controls/ArtworkActions.tsx:33`); the Shadertoy adapter it feeds consumes `elapsedSeconds`/`deltaSeconds`/`frameIndex` (`packages/randomart-ui/src/components/Scene.tsx:47-67`)                                                                                                                                                             |
| **Art Canvas**      | Cobweb: default running clock; pause toggle (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:12-17`, `cobweb/Controls.tsx:11-28`). Guilloché: default running clock; pause toggle (`guilloche/Experiment.tsx:23,44`, `guilloche/Controls.tsx:35-94`). Folded Space: default running clock; pause toggle (`folded-space/Experiment.tsx:12,15`, `folded-space/Controls.tsx:7-12`). Shader Drawing: default running clock; pause toggle (`shader-drawing/Experiment.tsx:29,40`, `shader-drawing/Controls.tsx:30-35`). Equalizer: `clock={null}` — pure render-on-demand, time frozen (`equalizer/Experiment.tsx:18`) |
| **Fracture**        | Both Mandelbrot experiments pass `clock={null}` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:16`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:39`); they consume frames only through `<Fps>`                                                                                                                                                                                                                                                                                                                                                                           |
| **apps/playground** | No direct time import; mounts the above under StrictMode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

External consumers never call `advance()` or construct a `FrameScheduler`; they meet time exclusively through `useClock` (mutators + snapshot getters), `<Fps>`, and adapter-provided uniforms.

### 7.3 Absence checks

A repository-wide search for `new Clock(`, `new FrameScheduler(`, `.advance(`, `hasPendingSteps`, `tickIntervalSeconds`, `setTickInterval`, `setSpeed`, `togglePause`, `ticksDue`, and `subscribeFrame` across `packages/` and `apps/` produced no site outside those listed above. Name-only matches in unrelated rendering systems and GLSL `uTime` mentions in packages that do not import Glaze were excluded deliberately.

## 8. Glossary proposals

`docs/GLOSSARY.md` already defines **Clock**, **Simulated time**, **Tick**, **Tick interval**, **Ticks due**, **Frame**, **Frame scheduler**, **Invalidate**, and **Cadence** (`docs/GLOSSARY.md:62-104`); `packages/glaze/docs/GLOSSARY.md` has only **Render gate** (`packages/glaze/docs/GLOSSARY.md:10`). Proposals, aligned with existing definitions and implementation-independent:

- **Tick cap**: The maximum number of ticks delivered in one frame (currently 8). Excess scheduled ticks are discarded, not deferred.
- **Backlog**: Unrun scheduled ticks accumulated when presentation is slower than the tick rate. Policy: discarded once past the tick cap, so a simulation falls behind simulated time rather than catching up in a burst.
- **Manual step**: A tick explicitly queued by a consumer (`Clock.step`) that runs even while paused or at zero speed, at most 8 per frame.
- **Render on demand**: Scheduler behavior when time is frozen: render only after invalidation or manual steps, then sleep.
- **Frozen clock**: A scheduler configured with `clock: null`: no ticks, no elapsed time, purely invalidation-driven.
- **Presentation delta**: Real seconds between rendered frames (`FrameInfo.deltaSeconds`); distinct from the tick interval and from simulated elapsed time.
- **Frame index**: Zero-based count of rendered frames; not ticks; unaffected by pipeline reset.
- **Tick count**: Cumulative delivered ticks since construction or clock reset; may lag behind elapsed time after backlog discard.

## 9. Author-only policy questions

1. Should the sum cap in `advance` drop explicitly queued manual ticks (T2), or should manual ticks be exempt from the cap / deferred like the paused path?
2. Is the "discard the whole accumulator on overflow" policy (T4) intended, or should the sub-tick remainder survive a spill?
3. Should the presentation delta be clamped after idle (T3), and if so to what — or is the raw gap intended semantics for `uFrameDelta`/`iTimeDelta`?
4. Should `tickCount` count delivered ticks (current) or due ticks, given the two diverge after a backlog spill?
5. Is `Clock.advance` intended as internal-to-the-scheduler API (T6), or a supported public entry point for consumer-driven time?
6. Should `FrameScheduler` catch `onFrame` exceptions (skip, report, reschedule) — the time-domain side of engine.md question 1?
7. Should `Engine` expose a pause-without-dispose (scheduler `stop()`) given Engine currently offers neither (engine.md F11)?
8. Is sharing one `Clock` across several canvases under one provider a supported configuration (the automa-style stable clock plus react-facade R4)?

## 10. Cross-domain checks for the other audits

- **Engine**: engine.md §3.3's seven-step scheduler sequence matches `FrameScheduler.ts:97-136`, including "clears dirty before calling Engine" (`packages/glaze/src/core/time/FrameScheduler.ts:124-125` as cited there). Engine's claim that all direct Engine tests use `clock: null` re-verified at `packages/glaze/src/core/engine/Engine.test.ts:65,87,333`. Engine F1's scheduler-stall mechanism is confirmed here as T1.
- **Engine reset**: engine.md F6 states `Engine.reset()` leaves clock/frame-index state alone — consistent with `Clock.reset()` being reachable only through scenario controls (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`, `packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-30`).
- **React**: react-facade R3 (a `frameUniforms` identity change does not wake a paused/null-clock scheduler) follows directly from the sleep condition in section 3.4. R7's FPS blank/idle behavior is consistent with the zero first delta and unbounded idle delta (T3). No contradiction found.
- **uPointerPosition.md**: its claim that multiple pointer events coalesce into one rendered frame cites this domain (`FrameScheduler.ts:51-55,90-109` in that report) — confirmed: one handle, dirty flag, latest state wins.
- **Pipeline**: the `ticksDue → tick-pass repetition` seam (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`) should be described in pipeline.md; note there that repeated tick passes share identical environment values (section 3.6).
- **Shadertoy**: `iTimeDelta`/`iFrameRate` inherit T3's idle spike; shadertoy.md should state the windowed-average reset behavior after idle (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`).
- **Scenarios**: SpeedLab is the observable contract for cap/speed semantics (`packages/glaze/src/scenarios/speedlab/Controls.tsx:94-110`); scenarios.md should not describe tick drops (T2) since no scenario reaches the combined-backlog condition today.

## Completion confirmation

This report is complete and self-contained for `packages/glaze/src/core/time/**` and its Engine/scenario/consumer seams. Every `file:line` citation above was checked against the current working tree during this session; formulas are fenced; **Verified in code** is distinguished from **Interpretation** throughout; no source, test, or configuration file was read-modified, and no artifact-generating command was run.

**Principal verified defects, by severity:**

- **High** — T1: an exception in a frame callback stops scheduler rescheduling (stalled animation, no `frameIndex` advance, no diagnostic route); shared with engine.md F1 / react-facade R1.
- **Low** — T2: scheduled + manual ticks above the 8-tick cap are silently dropped rather than deferred; untested.
- **Low** — T3: presentation delta is unbounded after idle/tab-return; spikes `uFrameDelta`/`iTimeDelta`, momentarily collapses `iFrameRate`, and produces one bogus FPS sample.
- **Low** — T4: cap overflow discards the retained accumulator remainder.
- **Low** — T5: clock listener notification has no error isolation and iterates a live `Set`.
- **Low** — T6: the clock time base is an unenforced convention (`advance` public, `scheduler.clock` public).
