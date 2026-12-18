/**
 * @typedef {import('vite-plus/lint/plugins').Context} LintContext
 *
 * @typedef {import('vite-plus/lint/plugins').ESTree.ExportNamedDeclaration} ExportNamedDeclaration
 *
 * @typedef {import('vite-plus/lint/plugins').ESTree.ImportDeclaration} ImportDeclaration
 *
 * @typedef {import('vite-plus/lint/plugins').ESTree.ModuleExportName} ModuleExportName
 *
 * @typedef {import('vite-plus/lint/plugins').Node} LintNode
 *
 * @typedef {import('vite-plus/lint/plugins').Plugin} LintPlugin
 *
 * @typedef {import('vite-plus/lint/plugins').Visitor} LintVisitor
 */

/**
 * @param {ModuleExportName} name - The export name to resolve.
 * @returns {string} - The local name of the export.
 */
const nameOf = (name) => (name.type === 'Identifier' ? name.name : name.value);

/**
 * @param {LintContext} context - The lint context for the current file.
 * @returns {LintVisitor} - The visitor of the no-type-barrel rule.
 */
const createNoTypeBarrel = (context) => {
    if (!/[\\/]types\.ts$/u.test(context.filename)) {
        return {};
    }

    /** @type {Set<string>} */
    const imported = new Set();
    /** @param {LintNode} node - The node to report. */
    const report = (node) => context.report({ node, message: 'Pas de reexport dans types.ts.' });

    return {
        /** @param {ImportDeclaration} node - The import declaration to record. */
        ImportDeclaration(node) {
            for (const specifier of node.specifiers) {
                imported.add(specifier.local.name);
            }
        },
        ExportAllDeclaration: report,
        /** @param {ExportNamedDeclaration} node - The export declaration to check. */
        ExportNamedDeclaration(node) {
            if (node.source || node.specifiers.some((s) => imported.has(nameOf(s.local)))) {
                report(node);
            }
        },
    };
};

const noTypeBarrel = {
    create: createNoTypeBarrel,
};

/** @type {LintPlugin} */
const plugin = { meta: { name: 'local' }, rules: { 'no-type-barrel': noTypeBarrel } };

export default plugin;
