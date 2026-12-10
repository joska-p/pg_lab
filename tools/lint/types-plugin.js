const noTypeBarrel = {
    create(context) {
        if (!/[\\/]types\.ts$/.test(context.filename)) {
            return {};
        }
        const imported = new Set();
        const report = (node) =>
            context.report({ node, message: 'Pas de reexport dans types.ts.' });
        return {
            ImportDeclaration(node) {
                for (const specifier of node.specifiers) {
                    imported.add(specifier.local.name);
                }
            },
            ExportAllDeclaration: report,
            ExportNamedDeclaration(node) {
                if (node.source || node.specifiers.some((s) => imported.has(s.local.name))) {
                    report(node);
                }
            },
        };
    },
};

export default { meta: { name: 'local' }, rules: { 'no-type-barrel': noTypeBarrel } };
