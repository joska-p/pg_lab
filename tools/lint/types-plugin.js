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
 * @param {ModuleExportName} name
 * @returns {string}
 */
const nameOf = (name) => (name.type === 'Identifier' ? name.name : name.value);

/**
 * @param {LintContext} context
 * @returns {LintVisitor}
 */
const createNoTypeBarrel = (context) => {
    if (!/[\\/]types\.ts$/u.test(context.filename)) {
        return {};
    }
    /** @type {Set<string>} */
    const imported = new Set();
    /** @param {LintNode} node */
    const report = (node) => context.report({ node, message: 'Pas de reexport dans types.ts.' });
    return {
        /** @param {ImportDeclaration} node */
        ImportDeclaration(node) {
            for (const specifier of node.specifiers) {
                imported.add(specifier.local.name);
            }
        },
        ExportAllDeclaration: report,
        /** @param {ExportNamedDeclaration} node */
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
