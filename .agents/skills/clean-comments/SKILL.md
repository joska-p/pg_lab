---
name: clean-comments
description: Cleans up comments in source code files. Removes useless, obsolete or misleading comments, deletes commented-out code, and refactors unclear code so it explains itself. Applies the obvious cleanups automatically and asks the user to decide on every non-trivial case. Use whenever the user asks to clean, remove, reduce or audit comments, remove dead code, make code self-documenting, or do "clean code" work on a file, even if they don't literally say "comments". Also triggers on French requests like "nettoie les commentaires" or "supprime le code mort".
---

# Clean comments (Clean Code)

Goal: code should read well without comments. A comment that stays is a justified exception, not a habit.

Why: the compiler never checks comments, so they drift out of date and end up lying. A clear name never lies.

Division of work: you handle the obvious cases on your own. For anything that requires judgment, you ask the user and wait. The user wants to make those calls personally, so never guess on them.

## Procedure

Follow these phases in order, for each file.

### Phase 1: Read and classify

1. Read the whole file before changing anything.
2. List every comment and classify it using the table below.

### Phase 2: Apply the trivial cleanups

Apply only the rows marked **auto**. Do not touch anything else yet.

### Phase 3: Ask about the non-trivial cases

Present every row marked **ask** as a numbered list, then **stop and wait for the answers**. Do not apply any of them before the user replies.

For each question give:
- the location (line number) and the comment text,
- your **recommended** action and one short reason,
- the choices available.

Example:

```
3. L42  // retry because the payment API sometimes times out
   Recommended: keep (explains a non-obvious reason, may still be valid)
   Options: [keep] [delete] [refactor into a named retry helper]
```

Keep questions short and independent so the user can answer with "1 keep, 2 delete, 3 refactor".

### Phase 4: Apply the answers and report

Apply the user's decisions, check that behavior is unchanged, then give the output described at the end.

## Decision table

Check from top to bottom and stop at the first row that matches.

| # | Comment type | Handling |
|---|--------------|----------|
| 1 | Commented-out code | **auto**: delete (Git keeps the history) |
| 2 | Restates what the line does (`// increment i` above `i++`) | **auto**: delete |
| 3 | ASCII banner, visual separator, redundant author signature | **auto**: delete |
| 4 | Directive with a real effect (see "Never touch" below) | **auto**: keep untouched |
| 5 | Explains *why* something is done (business rule, workaround, past bug) | **ask**: you cannot tell if the reason is still valid |
| 6 | Explains confusing logic or compensates for a bad name | **ask**: propose a concrete refactor (rename, extract function, named constant), do not apply it yet |
| 7 | Public API documentation (JSDoc, docstring, TSDoc) | **ask** if it looks redundant or incomplete; otherwise keep |
| 8 | `TODO`, `FIXME`, `HACK`, or a security/performance warning | **ask** |
| 9 | Anything you cannot classify with confidence | **ask** |

When in doubt between auto and ask, choose ask. A needless question costs a few seconds; a wrong deletion can cost hours.

Any refactor that renames or changes an exported or public symbol is always an **ask**, even if the comment itself is trivial.

## Never touch

These look like comments but have an effect. Removing them breaks tools or legal compliance. Keep them unchanged without asking:

- Shebang (`#!/usr/bin/env python`) and encoding declarations
- License and copyright headers
- Tool directives: `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `# noqa`, `# type: ignore`, `# pylint:`, `// prettier-ignore`, `#pragma`, `/* istanbul ignore */`
- Annotations read by generators (OpenAPI/Swagger, etc.)

If you are unsure whether something has an effect, treat it as **ask** and say so.

## Refactoring proposals

When a comment explains code, the fix is to change the code, not the sentence. Typical proposals:

- Rename a variable or function so it carries the comment's meaning.
- Extract the commented block into a function named after the comment.
- Replace a magic number with a named constant.
- Name a complex condition (`isEligible`, `hasExpired`).

Example:

```js
// Before
// Checks that the user is an adult with an active account
if (u.a >= 18 && u.s === 1) { ... }

// After
const isAdult = user.age >= 18;
const hasActiveAccount = user.status === ACTIVE;
if (isAdult && hasActiveAccount) { ... }
```

## Safety rules

- Never change behavior. Refactoring is limited to names, function extraction and constants.
- Never change exported names or public signatures without an explicit user answer.
- Do not reformat beyond what is needed: a minimal diff is easier to review.
- If a file has nothing to clean, say so plainly. Do not invent changes.

## Output format

After applying the decisions, for each file give:

1. The **diff** (or the rewritten file if the diff is unreadable).
2. A **short summary** with counts:

```
file: src/orders.ts
- 6 obvious comments deleted (auto)
- 2 dead-code blocks deleted (auto)
- 1 directive kept (eslint-disable)
- 3 decisions made by the user: 1 kept, 1 deleted, 1 refactored (`d` -> `deliveryDate`)
```
