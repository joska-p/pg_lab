// Deep-module boundaries for PG_LAB.
//
// Every package under packages/ is a DEEP MODULE: a lot of behaviour behind a
// small interface. A package's public surface is what its package.json
// `exports` field declares; everything else under src/ is private. Packages may
// expose several small entry points (subpath exports) — that is preferred over
// one giant barrel.
//
// Public paths are read from the packages' package.json files, so adding or
// moving an export never requires touching this config. Only the rules below
// need to change if the workspace layout changes.

const fs = require('node:fs');
const path = require('node:path');

/** Where packages live. One immediate child dir per package (flat, no nesting). */
const PACKAGES_ROOT = 'packages';

// --- derive the public surface from package.json `exports` ------------------

/**
 * Turn an export target (".../src/foo/*.ts") into a path regex.
 *
 * @param {string} packageName - The package to build the pattern for.
 * @param {string} target - An export target such as ".../src/foo/*.ts".
 * @returns {string} - The anchored regex matching that target.
 */
function targetToPattern(packageName, target) {
    const normalized = target.replace(/^\.\//u, '');
    const body = normalized
        .split('*')
        .map((part) => part.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`))
        .join('.*');

    return `^${PACKAGES_ROOT}/${packageName}/${body}$`;
}

/**
 * Collect every string target in an `exports` value, however deeply nested.
 *
 * @param {unknown} value - The exports value to walk.
 * @param {string[]} into - The string targets collected so far.
 * @returns {string[]} - Every string target collected from the value.
 */
function collectTargets(value, into) {
    if (typeof value === 'string') {
        into.push(value);
    } else if (Array.isArray(value)) {
        for (const item of value) {
            collectTargets(item, into);
        }
    } else if (value && typeof value === 'object') {
        for (const item of Object.values(value)) {
            collectTargets(item, into);
        }
    }

    return into;
}

/**
 * @param {unknown} value - The parsed package manifest.
 * @returns {unknown} - The parsed package manifest exports, or an empty object when absent.
 */
function exportsOf(value) {
    return typeof value === 'object' && value !== null && 'exports' in value
        ? (value.exports ?? {})
        : {};
}

function publicPatterns() {
    const patterns = [];

    const root = path.join(__dirname, PACKAGES_ROOT);

    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory()) {
            continue;
        }

        const manifestPath = path.join(root, entry.name, 'package.json');

        if (!fs.existsSync(manifestPath)) {
            continue;
        }

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

        for (const target of collectTargets(exportsOf(manifest), [])) {
            patterns.push(targetToPattern(entry.name, target));
        }
    }

    return patterns;
}

const PUBLIC = publicPatterns();

/** Anything under a package's src/ — public only where `exports` says so. */
const PACKAGE_SRC = `^${PACKAGES_ROOT}/[^/]+/src/`;

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
    forbidden: [
        {
            name: 'package-entrypoints-from-outside',
            comment:
                'App and tooling code may import a package only through the entry points declared in its package.json exports, never its src/ internals.',
            severity: 'error',
            from: { pathNot: `^${PACKAGES_ROOT}/` },
            to: { path: PACKAGE_SRC, pathNot: PUBLIC },
        },
        {
            name: 'package-entrypoints-across-packages',
            comment:
                "A package's own files import each other freely, but they may reach another package only through that package's declared entry points.",
            severity: 'error',
            from: { path: `^${PACKAGES_ROOT}/([^/]+)/` },
            to: {
                path: PACKAGE_SRC,
                pathNot: [...PUBLIC, `^${PACKAGES_ROOT}/$1/`],
            },
        },
        {
            name: 'not-to-tests',
            comment:
                'Tests are private to the package that owns them; production code and other packages must not import a test file.',
            severity: 'error',
            from: { pathNot: '[.](?:test|spec)[.](?:ts|tsx)$' },
            to: { path: '[.](?:test|spec)[.](?:ts|tsx)$' },
        },
        {
            name: 'no-circular',
            comment:
                'No dependency cycles between modules (type-only cycles are ignored: they leave no trace at runtime).',
            severity: 'error',
            from: {},
            to: { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } },
        },
        {
            name: 'not-to-unresolvable',
            comment:
                'A module depends on something that cannot be resolved to disk. Usually a missing dependency in package.json or a broken import path.',
            severity: 'error',
            from: {},
            to: { couldNotResolve: true },
        },

        // --- Layering (optional, off by default) ---------------------------------
        // Interface-hiding controls HOW you import (through a package's exports).
        // Layering controls WHICH packages may depend on which. Add rules here:
        //
        // {
        //   name: "ui-may-not-depend-on-billing",
        //   severity: "error",
        //   from: { path: `^${PACKAGES_ROOT}/ui/` },
        //   to:   { path: `^${PACKAGES_ROOT}/billing/` },
        // },
    ],
    options: {
        // The repo runs TypeScript 7.0, whose API dependency-cruiser does not
        // support yet; swc parses the .ts/.tsx sources instead. Type-only imports
        // are therefore not cruised — boundaries cover runtime imports.
        doNotFollow: { path: 'node_modules' },
        exclude: { path: ['(^|/)(dist|coverage|node_modules)/'] },
        enhancedResolveOptions: {
            // Required to resolve workspace subpath imports through `exports`.
            exportsFields: ['exports'],
            conditionNames: ['import', 'require', 'node', 'default', 'types'],
            mainFields: ['module', 'main', 'types', 'typings'],
        },
    },
};
