/// <reference types="node" />

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

interface RemovedIdentifier {
    /** Literal source text whose reappearance fails this suite. */
    readonly identifier: string;
    /** Workspace-relative owning file when the same text remains legitimate elsewhere. */
    readonly path?: string;
    /** Roadmap wave that removed it (roadmap section 5). */
    readonly wave: string;
}

/**
 * Removed identifiers pinned absent from workspace sources. The list grows as each wave's removals
 * land; every entry must appear in the roadmap's removal ledger
 * (packages/glaze/docs/remediation/roadmap.md, section 5).
 */
const REMOVED_IDENTIFIERS = [
    { identifier: 'Engine.reset(', wave: 'W2' },
    { identifier: 'EngineStore.clear(', wave: 'W2' },
    { identifier: '<CameraControls view=', wave: 'W2' },
    { identifier: 'bindViewControls(view', wave: 'W2' },
    // Wave 1 of the facade restructuring (#79): the Engine owns both loss listeners; the facade's
    // recreation choreography is deleted.
    {
        identifier: 'handleContextRestored',
        wave: 'facade-W1',
        path: 'packages/glaze/src/react/GlazeCanvas.tsx',
    },
    {
        identifier: 'mountEngine',
        wave: 'facade-W1',
        path: 'packages/glaze/src/react/GlazeCanvas.tsx',
    },
    // Wave 2 of the facade restructuring (#80): the store holds the single-canvas claim (I5); the
    // module-level WeakMap is replaced. `onContextLost:` is no longer pinned here because C7 wires
    // the consumer loss props to the Engine.
    {
        identifier: 'canvasOwners',
        wave: 'facade-W2',
        path: 'packages/glaze/src/react/GlazeCanvas.tsx',
    },
    // Wave 3 of the facade restructuring (#81): one fault, one observation point (I9). The
    // sync-throw and throw-out-of-RAF handler fallbacks and the dead `toGlazeFault` helper leave
    // the consumer surface; the facade always supplies fault handlers.
    { identifier: 'toGlazeFault', wave: 'facade-W3' },
    {
        identifier: 'readonly onError?:',
        wave: 'facade-W3',
        path: 'packages/glaze/src/core/engine/Engine.ts',
    },
    {
        identifier: 'if (!this.onError)',
        wave: 'facade-W3',
        path: 'packages/glaze/src/core/engine/Engine.ts',
    },
    {
        identifier: 'onFault?:',
        wave: 'facade-W3',
        path: 'packages/glaze/src/core/time/types.ts',
    },
    {
        identifier: 'if (this.onFault === undefined)',
        wave: 'facade-W3',
        path: 'packages/glaze/src/core/time/FrameScheduler.ts',
    },
    {
        identifier: 'asyncErrors',
        wave: 'facade-W3',
        path: 'packages/glaze/src/react/GlazeCanvas.tsx',
    },
    {
        identifier: 'throw fault',
        wave: 'facade-W3',
        path: 'packages/glaze/src/react/GlazeCanvas.tsx',
    },
    // W4 identifiers stay scoped to the Fps prop, its usages, and its EMA helper:
    // the bare word appears legitimately in unrelated packages (e.g. mol-demo's
    // pattern tests, which contain no `smoothing=`/`smoothing:` prop usage).
    { identifier: 'smoothing?:', wave: 'W4' },
    { identifier: 'smoothing=', wave: 'W4' },
    { identifier: 'smoothing:', wave: 'W4' },
    { identifier: 'smoothFps', wave: 'W4' },
    { identifier: '...this.frameUniforms?.(context)', wave: 'W5' },
    { identifier: 'export interface ResourceDescription', wave: 'W5' },
    { identifier: 'createShadertoyAdapter', wave: 'W6' },
    { identifier: 'ShadertoyAdapter', wave: 'W6' },
    { identifier: 'ShadertoyAdapterOptions', wave: 'W6' },
    { identifier: 'ShadertoyEffect', wave: 'W6' },
    { identifier: 'resetFrameRate', wave: 'W6' },
    { identifier: 'RenderKey', wave: 'W6' },
    { identifier: 'needsRender', wave: 'W6' },
    {
        identifier: 'createProgram(',
        path: 'packages/randomart-ui/src/renderer/renderOffscreen.ts',
        wave: 'W6',
    },
    {
        identifier: 'containerHeight',
        path: 'packages/randomart-ui/src/components/Scene.tsx',
        wave: 'W6',
    },
    {
        identifier: 'containerWidth',
        path: 'packages/randomart-ui/src/components/Scene.tsx',
        wave: 'W6',
    },
    {
        identifier: 'devicePixelRatio',
        path: 'packages/randomart-ui/src/components/Scene.tsx',
        wave: 'W6',
    },
    {
        identifier: 'ResizeObserver',
        path: 'packages/randomart-ui/src/components/Scene.tsx',
        wave: 'W6',
    },
    { identifier: 'uGridSize', wave: 'W7' },
    { identifier: 'const SIZE = 512', wave: 'W7' },
    { identifier: 'label="Tick interval ms"', wave: 'W7' },
    { identifier: 'Math.round(1000 / tickRate)', wave: 'W7' },
    {
        identifier: 'clock.step()',
        path: 'packages/glaze/src/scenarios/post-process/Controls.tsx',
        wave: 'W7',
    },
] as const satisfies readonly RemovedIdentifier[];

interface SourceFile {
    /** Workspace-relative path with `/` separators. */
    readonly path: string;
    readonly text: string;
}

interface IdentifierMatch {
    readonly file: string;
    readonly line: number;
    readonly identifier: string;
    readonly wave: string;
}

function findIdentifierMatches(
    identifiers: readonly RemovedIdentifier[],
    sources: readonly SourceFile[],
): IdentifierMatch[] {
    const matches: IdentifierMatch[] = [];

    for (const source of sources) {
        const lines = source.text.split('\n');

        for (const [index, line] of lines.entries()) {
            for (const removed of identifiers) {
                if (removed.path !== undefined && removed.path !== source.path) {
                    continue;
                }

                if (line.includes(removed.identifier)) {
                    matches.push({
                        file: source.path,
                        line: index + 1,
                        identifier: removed.identifier,
                        wave: removed.wave,
                    });
                }
            }
        }
    }

    return matches;
}

const SCANNED_EXTENSIONS = new Set(['.ts', '.tsx', '.glsl']);
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', '.reports']);

const SELF_PATH_PARTS = ['packages', 'glaze', 'src', 'tests', 'absence.test.ts'];

function findWorkspaceRoot(): string {
    let directory = import.meta.dirname;

    while (directory) {
        if (existsSync(join(directory, 'pnpm-workspace.yaml'))) {
            return directory;
        }

        const parent = join(directory, '..');

        if (parent === directory) {
            break;
        }

        directory = parent;
    }

    throw new Error('Unable to locate the workspace root (no pnpm-workspace.yaml).');
}

function isSourceFile(path: string): boolean {
    const extension = path.slice(path.lastIndexOf('.'));

    return SCANNED_EXTENSIONS.has(extension) && !path.endsWith('.d.ts');
}

function collectSourcesFromDirectory(root: string, directory: string, into: SourceFile[]): void {
    for (const entry of readdirSync(directory)) {
        const entryPath = join(directory, entry);

        if (statSync(entryPath).isDirectory()) {
            if (!SKIPPED_DIRECTORIES.has(entry)) {
                collectSourcesFromDirectory(root, entryPath, into);
            }

            continue;
        }

        if (!isSourceFile(entryPath)) {
            continue;
        }

        const workspacePath = relative(root, entryPath).split(sep).join('/');

        if (workspacePath === SELF_PATH_PARTS.join('/')) {
            // The absence suite itself lists the removed identifiers.
            continue;
        }

        into.push({ path: workspacePath, text: readFileSync(entryPath, 'utf8') });
    }
}

function collectWorkspaceSources(): SourceFile[] {
    const root = findWorkspaceRoot();
    const sources: SourceFile[] = [];

    for (const area of ['packages', 'apps']) {
        for (const entry of readdirSync(join(root, area))) {
            const srcDirectory = join(root, area, entry, 'src');

            if (existsSync(srcDirectory)) {
                collectSourcesFromDirectory(root, srcDirectory, sources);
            }
        }
    }

    return sources;
}

describe('absence scanner', () => {
    it('reports the file and line of every removed-identifier occurrence', () => {
        const matches = findIdentifierMatches(
            [
                { identifier: 'uGridSize', wave: 'W7' },
                { identifier: 'smoothing', wave: 'W4' },
            ],
            [
                {
                    path: 'packages/glaze/src/scenarios/conway/step.glsl',
                    text: 'uniform vec2 uGridSize;\nvoid main() { gl_FragColor = vec4(uGridSize, 0.0, 1.0); }\n',
                },
                {
                    path: 'packages/glaze/src/react/Fps.tsx',
                    text: 'const smoothing = true;\nconst other = 1;\n',
                },
            ],
        );

        expect(matches).toEqual([
            {
                file: 'packages/glaze/src/scenarios/conway/step.glsl',
                line: 1,
                identifier: 'uGridSize',
                wave: 'W7',
            },
            {
                file: 'packages/glaze/src/scenarios/conway/step.glsl',
                line: 2,
                identifier: 'uGridSize',
                wave: 'W7',
            },
            {
                file: 'packages/glaze/src/react/Fps.tsx',
                line: 1,
                identifier: 'smoothing',
                wave: 'W4',
            },
        ]);
    });

    it('reports nothing for clean sources', () => {
        const matches = findIdentifierMatches(
            [{ identifier: 'Engine.reset(', wave: 'W2' }],
            [{ path: 'packages/glaze/src/App.tsx', text: 'export function App() {\n}\n' }],
        );

        expect(matches).toEqual([]);
    });

    it('limits scoped removals to their owning file', () => {
        const matches = findIdentifierMatches(
            [
                {
                    identifier: 'clock.step()',
                    path: 'packages/glaze/src/scenarios/post-process/Controls.tsx',
                    wave: 'W7',
                },
            ],
            [
                {
                    path: 'packages/glaze/src/scenarios/post-process/Controls.tsx',
                    text: 'clock.step();\n',
                },
                {
                    path: 'packages/glaze/src/scenarios/speedlab/Controls.tsx',
                    text: 'clock.step();\n',
                },
            ],
        );

        expect(matches).toEqual([
            {
                file: 'packages/glaze/src/scenarios/post-process/Controls.tsx',
                line: 1,
                identifier: 'clock.step()',
                wave: 'W7',
            },
        ]);
    });
});

describe('workspace absence', () => {
    it('finds no removed identifiers in workspace sources', () => {
        const sources = collectWorkspaceSources();

        expect(sources.length).toBeGreaterThan(0);
        const matches = findIdentifierMatches(REMOVED_IDENTIFIERS, sources);

        expect(matches).toEqual([]);
    });

    it('excludes the absence suite from the scan', () => {
        const sources = collectWorkspaceSources();

        expect(sources.some((source) => source.path === SELF_PATH_PARTS.join('/'))).toBe(false);
    });
});

describe('C20 hygiene (wave 0)', () => {
    const workspaceRoot = findWorkspaceRoot();

    function readSource(relativePath: string): string {
        return readFileSync(join(workspaceRoot, relativePath), 'utf8');
    }

    function collectSurfaceSources(relativeDirectory: string): { path: string; text: string }[] {
        const directory = join(workspaceRoot, relativeDirectory);

        return readdirSync(directory, { encoding: 'utf8', recursive: true })
            .filter(
                (file) =>
                    (file.endsWith('.ts') || file.endsWith('.tsx')) && !file.includes('.test.'),
            )
            .map((file) => ({
                path: `${relativeDirectory}/${file.split(sep).join('/')}`,
                text: readFileSync(join(directory, file), 'utf8'),
            }));
    }

    it('marks every exported hook in the facade as @public', () => {
        const hooksSource = readSource('packages/glaze/src/react/hooks.ts');
        const exportedHooks = [...hooksSource.matchAll(/^export function (?<name>\w+)/gmu)];

        expect(exportedHooks.map((match) => match.groups?.['name'])).toContain('useView');
        expect(exportedHooks.length).toBeGreaterThanOrEqual(8);
        const undocumented = exportedHooks
            .filter((match) => {
                const preceding = hooksSource.slice(0, match.index).trimEnd();
                const docStart = preceding.lastIndexOf('/**');

                return docStart === -1 || !preceding.slice(docStart).includes('@public');
            })
            .map((match) => match.groups?.['name']);

        expect(undocumented).toEqual([]);
    });

    it('guards the unstable pipeline identity warning behind DEV', () => {
        const canvasSource = readSource('packages/glaze/src/react/GlazeCanvas.tsx');

        expect(canvasSource).toContain('UNSTABLE_PIPELINE_WARNING');
        expect(canvasSource).toContain('import.meta.env.DEV');
        expect(canvasSource).toContain('console.warn(UNSTABLE_PIPELINE_WARNING)');
        expect(canvasSource).toMatch(/referentially stable/u);
    });

    it('guards DEV fault logging behind DEV (C14)', () => {
        const canvasSource = readSource('packages/glaze/src/react/GlazeCanvas.tsx');

        expect(canvasSource).toMatch(
            /if \(!import\.meta\.env\.DEV\) \{\s*return;\s*\}\s*console\.error\(\s*`GlazeCanvas \$\{fault\.phase\} fault\.`,\s*\.\.\.fault\.errors,?\s*\)/u,
        );
    });

    it('leaves no French-accented comment in facade or core public surfaces', () => {
        const accentedComment = /^(?:\s*\/\*\*|\s*\*|\s*\/\/).*[éèêàçùôîâûëïœÉÀÇ]/u;
        const violations: { path: string; line: number; text: string }[] = [];

        for (const source of [
            ...collectSurfaceSources('packages/glaze/src/react'),
            ...collectSurfaceSources('packages/glaze/src/core'),
        ]) {
            for (const [index, line] of source.text.split('\n').entries()) {
                if (accentedComment.test(line)) {
                    violations.push({ path: source.path, line: index + 1, text: line });
                }
            }
        }

        expect(violations).toEqual([]);
    });
});

describe('Wave 3 error surface documentation (C15)', () => {
    it('documents non-canvas subscriber errors as consumer subscription bugs outside the fault contract', () => {
        const workspaceRoot = findWorkspaceRoot();
        const typesSource = readFileSync(
            join(workspaceRoot, 'packages/glaze/src/react/types.ts'),
            'utf8',
        );
        const glossarySource = readFileSync(join(workspaceRoot, 'docs/GLOSSARY.md'), 'utf8');

        for (const source of [typesSource, glossarySource]) {
            expect(source).toContain('non-canvas subscriptions');
            expect(source).toContain('consumer subscription bugs');
        }
    });
});
