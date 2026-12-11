# Glaze documentary audit — resumable procedure

## Purpose

This procedure resumes the audit in independent sessions. It is designed for an unreliable connection: each step has one self-contained prompt, one clear output, and no dependency on background subagents.

## Rules for every session

1. Open the new session at the repository root: `/workspace/pg_lab`.
2. Copy the complete prompt for one step only.
3. Do not start the next step until the expected file exists and the agent says the step is complete.
4. All writes must stay under `packages/glaze/docs/audit/`. Never modify source code, tests, package configuration, or existing project documentation outside that directory.
5. Keep `uPointerPosition.md` unchanged. It is the earlier report and an evidence reference, not a file to rewrite.
6. Reports and verification notes are written in English, following the repository documentation convention. Discussion with the user can remain French.
7. This is a static documentary audit. Do not run commands that generate build, test, or coverage artifacts.
8. Work directly in the session; do not launch subagents or background jobs.
9. If a session is interrupted, start a fresh session with the same prompt. The prompt instructs the agent to inspect and complete or replace an incomplete assigned file.
10. A citation is acceptable only after checking the referenced source lines in the current working tree. Distinguish `Verified in code` from `Interpretation`; never present inferred intent as fact.

## GitHub issues

The procedure is also published as child issues of #8. Start each fresh session with the corresponding command; the issue points back to the detailed prompt below.

| Order | Command          | Output                                           |
| ----- | ---------------- | ------------------------------------------------ |
| 1     | `/implement #10` | `scene-input.md`                                 |
| 2     | `/implement #11` | `time.md`                                        |
| 3     | `/implement #9`  | `pipeline.md`                                    |
| 4     | `/implement #12` | `scenarios.md`                                   |
| 5     | `/implement #14` | `verification-react-engine.md`                   |
| 6     | `/implement #13` | `verification-scene-time.md`                     |
| 7     | `/implement #15` | `verification-pipeline-shadertoy.md`             |
| 8     | `/implement #16` | `verification-scenarios-crossreport.md`          |
| 9     | `/implement #17` | corrected reports, `glossary.md`, and `index.md` |

Native GitHub blockers encode the dependencies. The issue numbers are not ordered numerically because independent issues were created in parallel; use the execution order above.

## Current state

Already drafted and awaiting independent verification:

- `engine.md`
- `react-facade.md`
- `shadertoy.md`

Still to draft unless a complete file has appeared since this procedure was written:

- `scene-input.md`
- `time.md`
- `pipeline.md`
- `scenarios.md`

Run steps 1–4 in order, skipping a domain only if its complete report already exists. Then run every verification step, including for reports drafted before this procedure.

## Required structure for every domain report

1. What it is for, in simple language.
2. Public API and usage examples taken from the repository.
3. Internal operation, including the data/control path.
4. Conventions: reference frames, units, ranges, defaults, and lifecycle.
5. Pitfalls, limitations, and defects found, with proposed severity.
6. Usages in other packages.

Tests and missing coverage, glossary proposals, and author-only questions may have additional sections. Every formula must be in a fenced code block. Explain jargon at first appearance. Examples and claims need exact `path:line` references.

---

## Step 1 — Complete `scene-input.md`

Expected output: `packages/glaze/docs/audit/scene-input.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs.

Create a complete English documentary audit at packages/glaze/docs/audit/scene-input.md. If an incomplete file already exists, inspect it and complete or replace it. Write only that file. Never modify code or any other file. Preserve packages/glaze/docs/audit/uPointerPosition.md unchanged.

Read uPointerPosition.md first for the expected level of detail and independently re-verify its relevant claims rather than trusting them. Also read engine.md and react-facade.md for integration seams, without duplicating their complete audits.

Your domain is:
- packages/glaze/src/core/input/**;
- packages/glaze/src/core/pointer/**;
- packages/glaze/src/core/view/**;
- the input-routing and bindViewControls portions of Engine.ts;
- CameraControls only as an integration seam.

Use these sections:
1. What it is for, in simple language.
2. Public API and actual usage examples taken from the repo.
3. Internal operation and complete data flow: DOM event -> client/canvas/scene coordinates -> Pointer/View -> frame uniforms; wheel zoom, pan, subscriptions, and invalidation.
4. Conventions: origins, axis directions, formulas, landscape and portrait ranges, canvas reference, CSS versus drawing-buffer pixels, DPR, resize and scroll, scene/world transforms, zoom defaults/ranges, previous-pointer-position lifecycle.
5. Pitfalls, limitations, and defects found, each with evidence and proposed severity.
6. Exhaustive usages in other packages, including shaders whose behavior depends on these semantics.

Mark factual statements as 'Verified in code' and inferred consequences or intent as 'Interpretation'. Explain jargon at first appearance. Put every formula in a fenced code block. Verify every file:line citation against current source.

Cover listener attachment/detachment, pointer down/move/up/cancel/leave, capture, buttons, multi-pointer behavior, deltas, disabled controls, unbind/disposal, stale positions after resize or scroll, tests, and missing coverage. Inspect actual usages in automa, art-canvas, fracture, and randomart-ui as applicable. Distinguish definite defects from limitations, risks, and open questions.

Add sections for tests/missing coverage, glossary proposals, author-only questions, and cross-domain checks. This is a static audit: do not run artifact-generating commands. At the end, confirm the report is complete and summarize the principal verified defects.
```

---

## Step 2 — Complete `time.md`

Skip this step if `packages/glaze/docs/audit/time.md` already exists and is complete. Otherwise use this prompt.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs.

Create a complete English documentary audit at packages/glaze/docs/audit/time.md. If an incomplete file already exists, inspect it and complete or replace it. Write only that file. Never modify code or any other file.

Read packages/glaze/docs/audit/uPointerPosition.md for the evidence standard. Read engine.md and react-facade.md for integration seams without duplicating their full audits.

Your domain is packages/glaze/src/core/time/**: Clock, FrameScheduler, types, and tests. Include Engine, scenarios, FPS, and consumer integrations only where needed to establish observable behavior.

Use these sections:
1. What it is for, in simple language.
2. Public API and actual usage examples taken from the repo.
3. Internal operation and complete control/data flow: requestAnimationFrame, invalidation/render gate, Clock.advance, elapsed time, tick accumulation, presentation delta, pause/play, speed, manual steps, reset, start/stop/dispose, and invalidation during a frame.
4. Conventions: milliseconds versus seconds, tick intervals/rates, speed normalization and ranges, tick cap/backlog, tickCount/frameIndex semantics, defaults, and lifecycle.
5. Pitfalls, limitations, and defects found, each with evidence and proposed severity.
6. Exhaustive usages in other packages and internal scenarios.

Mark 'Verified in code' versus 'Interpretation'. Explain jargon at first appearance. Put every formula in a fenced code block. Verify every file:line citation against current source.

Analyze fractional ticks, backwards timestamps, zero speed, pause/resume, null clock, continuous polling versus on-demand rendering, event coalescing, FPS interaction, scheduler behavior after an exception, and frame deltas after idle periods. Cover tests and missing coverage. Separate definite defects from design limitations and open policy questions.

Add glossary proposals, author-only questions, and cross-domain checks. This is a static audit: do not run artifact-generating commands. At the end, confirm the report is complete and summarize the principal verified defects.
```

---

## Step 3 — Complete `pipeline.md`

Expected output: `packages/glaze/docs/audit/pipeline.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs.

Create a complete English documentary audit at packages/glaze/docs/audit/pipeline.md. If an incomplete file already exists, inspect it and complete or replace it. Write only that file. Never modify code or any other file.

Read packages/glaze/docs/audit/uPointerPosition.md for the evidence standard and engine.md for the Engine integration seam. Your domain is packages/glaze/src/core/pipeline/**: types.ts, Uniforms.ts, PipelineRuntime.ts, and all pipeline tests. Other domains own Engine, time, Shadertoy, React, and scenarios.

Use these sections:
1. What it is for, in simple language.
2. Public API and actual usage examples taken from the repo.
3. Internal operation and complete data flow: description validation, resource/program compilation, fullscreen vertex path, uniforms and samplers, init/tick/frame execution, ping-pong feedback, RGBA8 versus RG32F resources, uploadResource, blending, target binding, reset/dispose, and error cleanup.
4. Conventions: dimensions/pixels, formats/channels/types, wrap, pass order/cadence, texture units, front/back semantics, supported uniform values and GLSL mapping, alpha blending, and lifecycle.
5. Pitfalls, limitations, and defects found, each with evidence and proposed severity.
6. Exhaustive usages in other packages.

Mark 'Verified in code' versus 'Interpretation'. Explain jargon at first appearance. Put every formula in a fenced code block. Verify every file:line citation against current source.

Examine validation gaps, shader compile/link errors, incomplete framebuffers, float-extension support, texture filtering/wrap constraints, precision, feedback rules, environment/store uniform collisions, Uniforms observability and notify:false, upload dimensions and length, resource resize assumptions, disposal, and cleanup after partial construction. Inspect tests and identify missing real-WebGL and edge-case coverage. Do not turn mere absence of a feature into a defect without explaining the impact.

Add glossary proposals, author-only questions, and cross-domain checks. This is a static audit: do not run artifact-generating commands. At the end, confirm the report is complete and summarize the principal verified defects.
```

---

## Step 4 — Complete `scenarios.md`

Expected output: `packages/glaze/docs/audit/scenarios.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs.

Create a complete English documentary audit at packages/glaze/docs/audit/scenarios.md. If an incomplete file already exists, inspect it and complete or replace it. Write only that file. Never modify code or any other file.

Read packages/glaze/docs/audit/uPointerPosition.md for the evidence standard and the existing engine.md, react-facade.md, and shadertoy.md for reusable-module seams. Your domain is packages/glaze/src/scenarios/**, App.tsx, the scenario registry, all scenario GLSL, and React controls. Cover Conway, Fractal, Post-process, Shadertoy, and SpeedLab individually. Do not repeat full core-module audits.

Use these sections:
1. What the scenario workbench is for, in simple language.
2. Public/example API and actual usage patterns; explicitly clarify that scenarios are application examples, not package exports.
3. Internal operation and data flow for EACH scenario: pipeline passes, resources, uniforms, shaders, and controls.
4. Conventions: scene/world/grid coordinates, GLSL units/ranges, time/ticks, resource formats, fixed sizes, and interaction/reset lifecycle.
5. Pitfalls, limitations, and defects in scenarios or their value as documentation, with evidence and proposed severity.
6. Related usages in other packages: compare matching patterns in automa, art-canvas, fracture, and randomart-ui. Do not claim direct imports where consumers merely duplicate a pattern.

Mark 'Verified in code' versus 'Interpretation'. Explain jargon at first appearance. Put every formula in a fenced code block. Verify every file:line citation against current source.

Inspect every shader and control path. Check resize assumptions, pointer conversion, tick/reset behavior, fixed-size post-processing, Shadertoy adapter recreation and invalidation, SpeedLab readout, and scenario-level test coverage. Distinguish defects in example code from deliberate simplifications.

Add glossary proposals, author-only questions, and cross-domain checks. This is a static audit: do not run artifact-generating commands. At the end, confirm the report is complete and summarize the principal verified defects.
```

---

## Step 5 — Independently verify React and Engine

Expected output: `packages/glaze/docs/audit/verification-react-engine.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs. You are an independent verifier, not the author of the reports.

Read packages/glaze/docs/audit/react-facade.md and engine.md, then check them against current source, tests, package exports, and repository usages. Write only packages/glaze/docs/audit/verification-react-engine.md, in English. Do not edit the audited reports in this step and never modify code.

For EACH report:
1. Check every material factual claim, formula, numeric example, and file:line citation. You may group adjacent citations when they support one claim, but do not merely check that a file exists: read the cited lines and assess whether they prove the statement.
2. Check the completeness and correctness of public API descriptions and actual repo examples.
3. Re-run exhaustive static searches for usages in other packages; identify missing or falsely claimed usages.
4. Verify lifecycle, error, invalidation, DPR, FPS, and controller claims directly in source.
5. Classify each finding as Confirmed, Incorrect, Imprecise, Unsupported interpretation, Missing evidence, or Missing material topic.
6. For every problem, give the report section, the current claim, exact source evidence, and a precise replacement/correction.
7. Explicitly list contradictions between the two reports and with uPointerPosition.md where relevant. Do not force agreement: explain which side the code supports.

Pay special attention to the claimed scheduler stall after a frame exception, onError scope, ResizeObserver/start cleanup, frameUniforms invalidation, multi-canvas EngineStore behavior, controller-default recreation, DPR-only changes, reset semantics, offscreen uResolution, and post-disposal behavior. Treat severity ratings as interpretations and say when impact is overstated or understated.

End with: confirmed defects by severity, claims requiring correction, unresolved author-only questions, and a checklist for the final reconciler. Static verification only; no artifact-generating commands.
```

---

## Step 6 — Independently verify Scene input and Time

Expected output: `packages/glaze/docs/audit/verification-scene-time.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs. You are an independent verifier, not the author of the reports.

Read packages/glaze/docs/audit/scene-input.md and time.md, then check them against current source, tests, and repository usages. Also read uPointerPosition.md as a claim set to cross-check, but preserve it unchanged. Write only packages/glaze/docs/audit/verification-scene-time.md, in English. Do not edit the audited reports and never modify code.

For EACH report:
1. Verify every material factual claim, formula, numeric example, range, and file:line citation by reading the cited source.
2. Independently derive coordinate conversions and time/tick formulas; test landscape, portrait, square, zero-size, pause, speed, fractional tick, and cap cases algebraically where relevant.
3. Check public API descriptions, examples, lifecycle, and exhaustive external usages through fresh repository searches.
4. Classify findings as Confirmed, Incorrect, Imprecise, Unsupported interpretation, Missing evidence, or Missing material topic.
5. For every problem, provide report location, current claim, exact source evidence, and a precise correction.
6. List contradictions between these reports, with Engine/React reports, and with uPointerPosition.md. State which version the code supports.

Pay special attention to pointer previous-position timing, cancel/leave and capture, multi-pointer claims, stale resize/scroll coordinates, world/view formulas, zoom clamp, tick backlog versus manual steps, null/paused clocks, frame delta after idle, frameIndex updates, invalidation during a frame, and scheduler rescheduling after exceptions. Treat severity as an interpretation and flag exaggeration or understatement.

End with confirmed defects by severity, required corrections, unresolved author-only questions, and a checklist for final reconciliation. Static verification only.
```

---

## Step 7 — Independently verify Pipeline and Shadertoy

Expected output: `packages/glaze/docs/audit/verification-pipeline-shadertoy.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs. You are an independent verifier, not the author of the reports.

Read packages/glaze/docs/audit/pipeline.md and shadertoy.md, then check them against current source, tests, docs, and all repository usages. Write only packages/glaze/docs/audit/verification-pipeline-shadertoy.md, in English. Do not edit the audited reports and never modify code.

For EACH report:
1. Verify every material factual claim, formula, type mapping, numeric example, and file:line citation by reading the cited source.
2. Check the complete public API, pipeline execution order, resource semantics, Shadertoy mapping, examples, and external usages through independent static searches.
3. Classify findings as Confirmed, Incorrect, Imprecise, Unsupported interpretation, Missing evidence, or Missing material topic.
4. For every problem, give report location, current claim, exact source evidence, and a precise correction.
5. List contradictions between the two reports and with Engine, Time, React, and scenarios where relevant. State which side the code supports.

Verify init/tick/frame ordering, ping-pong front/back behavior, feedback restrictions, blend rules, RG32F upload length and resizing, sampler units, uniform collision rules, GLSL numeric uploads, disposal and partial-construction cleanup. Verify Shadertoy time/date/frame-rate formulas, reset scope, effect chaining, source alpha, target/canvas resolution, supported and unsupported Shadertoy features, randomart reset/export claims, and offscreen-wrapper differences. Do not claim runtime GPU behavior from mocks alone; distinguish static WebGL call evidence from real-driver proof.

End with confirmed defects by severity, required corrections, unresolved author-only questions, and a final-reconciliation checklist. Static verification only.
```

---

## Step 8 — Verify Scenarios and all cross-report consistency

Expected output: `packages/glaze/docs/audit/verification-scenarios-crossreport.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs. You are an independent verifier.

First verify packages/glaze/docs/audit/scenarios.md against every scenario source, shader, control, registry entry, and related consumer pattern. Then perform a cross-report consistency pass over all seven domain reports and the three earlier verification files. Write only packages/glaze/docs/audit/verification-scenarios-crossreport.md, in English. Do not edit domain reports and never modify code.

For scenarios.md, check every material claim, formula, example, and file:line citation. Verify each scenario's complete pass/resource/uniform/control data flow and all related external-package comparisons. Identify incorrect, imprecise, unsupported, or missing material statements and provide exact corrections with source evidence.

For the cross-report pass:
1. Build a list of shared claims about frame scheduling, reset, uniforms, resolution, DPR, pointer lifecycle, time deltas, pass order, ping-pong, Shadertoy, and React recreation.
2. Identify direct contradictions, different terminology for the same fact, duplicated defect IDs, and severity disagreements.
3. Check earlier verification findings against source before accepting them; verifiers can also be wrong.
4. For each contradiction, cite both report locations and the decisive code evidence. Mark it Resolved by code or Author decision required.
5. Check that every source module under packages/glaze/src/core and src/react is owned by at least one report, and that every external Glaze consumer package is covered.
6. Check that formulas are fenced, jargon is explained, facts are separated from interpretations, and no claim relies only on an unchecked citation.

End with a deduplicated defect list and proposed severity, all unresolved contradictions, author-only questions, and precise corrections for the final reconciler. Static verification only.
```

---

## Step 9 — Reconcile, build the glossary, and publish `index.md`

Expected outputs:

- corrections to the seven domain reports, only where supported by verification;
- `packages/glaze/docs/audit/glossary.md`;
- `packages/glaze/docs/audit/index.md`.

```text
Work in /workspace/pg_lab. Read /workspace/pg_lab/AGENTS.md and follow it. Work directly yourself: do not launch subagents or background jobs. You are the final reconciler.

Read all files in packages/glaze/docs/audit/: the seven domain reports, four verification reports, and uPointerPosition.md. Preserve uPointerPosition.md unchanged. Write only within packages/glaze/docs/audit/. Never modify code or documentation outside that directory.

Tasks:
1. Apply verified factual corrections to the seven domain reports. Re-check every correction against current source before editing. Do not silently adopt an incorrect verifier claim. Preserve the distinction between Verified in code and Interpretation.
2. Where reports disagree, resolve the wording when code is decisive. If intent or policy is undecidable, keep the factual behavior and move the unresolved policy question to index.md. Record material contradictions and their resolution in index.md.
3. Create glossary.md in English. Consolidate and deduplicate proposed terms from all reports, align them with docs/GLOSSARY.md and packages/glaze/docs/GLOSSARY.md without editing those files, and give short implementation-independent definitions. Include coordinate, time, rendering, React lifecycle, and Shadertoy terms actually used in the reports. Add report links where useful.
4. Create index.md in English with:
   - audit scope and static-evidence method;
   - links to all seven domain reports, glossary, verification reports, and uPointerPosition.md;
   - a short architecture/data-flow overview;
   - a deduplicated defect register classified by severity (High, Medium, Low; use Critical only if evidence justifies it);
   - for each defect: evidence-backed title, affected reports, decisive source citation, consumer impact clearly labeled as interpretation where appropriate, and verification status;
   - a separate list of limitations/design choices that are not established defects;
   - contradictions found and how they were resolved, plus any still unresolved;
   - deduplicated questions only the author can answer;
   - important test/real-GPU/visual-validation gaps, without implying tests were executed.
5. Ensure severity reflects impact rather than confidence. Do not inflate documentation gaps into code defects. Deduplicate cross-domain symptoms such as frame exceptions/onError, reset semantics, offscreen resolution, stale pointer state, and React invalidation.
6. Perform a final link and citation sanity check on files you edited. Ensure formulas remain in fenced code blocks and the index links resolve.

At the end, give the user a concise French summary listing generated files, the most important verified defects, unresolved contradictions, and author-only questions. Static work only; no artifact-generating commands.
```

## Completion checklist

The audit is complete when all of these exist and Step 9 has finished:

- `index.md`
- `glossary.md`
- `react-facade.md`
- `engine.md`
- `scene-input.md`
- `time.md`
- `pipeline.md`
- `shadertoy.md`
- `scenarios.md`
- `verification-react-engine.md`
- `verification-scene-time.md`
- `verification-pipeline-shadertoy.md`
- `verification-scenarios-crossreport.md`

`uPointerPosition.md` must remain unchanged, and no source file should have been modified.
