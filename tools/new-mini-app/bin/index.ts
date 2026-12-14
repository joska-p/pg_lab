#!/usr/bin/env node

import { runTemplateCli } from 'bingo';
import type { Template } from 'bingo';

import template from '../src/template.ts';

// `runTemplateCli` is not generic over the options shape and only accepts the
// broad `Template` type, while `createTemplate()` returns a narrower one.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- incompatible bingo generics
const cliTemplate = template as unknown as Template;

// This is an executable entry point, never loaded through `require()`.
// oxlint-disable-next-line node/no-top-level-await
process.exitCode = await runTemplateCli(cliTemplate);
