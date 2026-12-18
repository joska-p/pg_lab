import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parseSync } from 'oxc-parser';
import { ResolverFactory } from 'oxc-resolver';

const resolver = new ResolverFactory({
    extensions: ['.ts', '.tsx', '.js'],
    conditionNames: ['import', 'types', 'default'],
});
const root = process.cwd();
/**
 * @param {string} file - A file path relative to the workspace root.
 * @returns {string} - The owning package directory ("packages/<name>").
 */
const packageOf = (file) => file.split(path.sep).slice(0, 2).join(path.sep);
/** @type {Map<string, string[]>} */
const consumers = new Map();
/** @type {Set<string>} */
const shared = new Set();

const files = globSync('{packages,apps,tools}/*/**/*.{ts,tsx}').filter(
    (file) => !/node_modules|[\\/]dist[\\/]|\.(?<kind>test|spec)\.tsx?$/u.test(file),
);

for (const file of files) {
    const { module } = parseSync(file, readFileSync(file, 'utf8'));
    const imports = module.staticImports.map((i) => ({
        specifier: i.moduleRequest.value,
        reExport: false,
    }));
    // Un re-export publie un type, il ne le consomme pas.
    const reExports = module.staticExports.flatMap((e) =>
        e.entries.flatMap((entry) =>
            entry.moduleRequest ? { specifier: entry.moduleRequest.value, reExport: true } : [],
        ),
    );

    for (const { specifier, reExport } of [...imports, ...reExports]) {
        const resolved = resolver.sync(path.resolve(path.dirname(file)), specifier).path;

        if (!resolved || path.basename(resolved) !== 'types.ts') {
            continue;
        }

        const target = path.relative(root, resolved);

        if (target.includes('node_modules')) {
            continue;
        }

        if (packageOf(file) !== packageOf(target)) {
            shared.add(target);

            if (specifier.startsWith('.')) {
                console.error(`${file}: import relatif vers un autre package (${specifier})`);
                process.exitCode = 1;
            }

            continue;
        }

        if (!reExport) {
            consumers.set(target, [...(consumers.get(target) ?? []), file]);
        }
    }
}

/**
 * @param {unknown} value - The value to read exports from.
 * @returns {unknown} - The package exports object, or an empty object when absent.
 */
const exportsOf = (value) =>
    typeof value === 'object' && value !== null && 'exports' in value ? (value.exports ?? {}) : {};

// Un types.ts declare tel quel dans les `exports` est une API publique.
/**
 * @param {string} target - A types.ts path relative to the workspace root.
 * @returns {boolean} - Whether the target is reachable through its package exports.
 */
const isExported = (target) => {
    const manifest = path.join(packageOf(target), 'package.json');
    const inside = path.relative(packageOf(target), target).split(path.sep).join('/');
    const exportsValue = exportsOf(JSON.parse(readFileSync(manifest, 'utf8')));

    return JSON.stringify(exportsValue).includes(`"./${inside}"`);
};

for (const [target, importers] of consumers) {
    if (shared.has(target) || isExported(target)) {
        continue;
    }

    const common = importers
        .map((file) => path.dirname(file))
        .reduce((a, b) => {
            const left = a.split(path.sep);
            const right = b.split(path.sep);
            let i = 0;

            while (i < left.length && left[i] === right[i]) {
                i += 1;
            }

            return left.slice(0, i).join(path.sep);
        });

    // Un types.ts appartient a son dossier : etre importe d'ailleurs est normal.
    // On signale seulement le cas ou tous les consommateurs sont dans un sous-dossier.
    if (common.startsWith(path.dirname(target) + path.sep)) {
        console.error(`${target} -> devrait etre dans ${common}/`);
        process.exitCode = 1;
    }
}
