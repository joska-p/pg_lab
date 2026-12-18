import { create } from 'zustand';

import { maxAtoms } from '../lib/formFactors';
import { MOLECULES, loadMolecule, parseAndValidate } from '../lib/molecules';
import type { Molecule } from '../lib/parseMol';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface MoleculeStore {
    file: string;
    current: Molecule | null;
    status: LoadStatus;
    error: string | null;
}

const firstEntry = MOLECULES[0];

if (!firstEntry) {
    throw new Error('mol-demo: no molecules registered');
}

const moleculeStore = create<MoleculeStore>(() => ({
    file: firstEntry.file,
    current: null,
    status: 'idle',
    error: null,
}));

export function useMoleculeFile(): string {
    return moleculeStore((s) => s.file);
}

export function useMoleculeCurrent(): Molecule | null {
    return moleculeStore((s) => s.current);
}

export function useMoleculeStatus(): LoadStatus {
    return moleculeStore((s) => s.status);
}

export function useMoleculeError(): string | null {
    return moleculeStore((s) => s.error);
}

// Loads a registry entry (fetch + parse + validate); failures keep
// current === null with status "error" instead of throwing.
export async function selectMolecule(file: string): Promise<void> {
    const entry = MOLECULES.find((e) => e.file === file);

    if (!entry) {
        return;
    }

    moleculeStore.setState({ file, current: null, status: 'loading', error: null });

    try {
        const isMobile = window.matchMedia('(max-width: 768px)').matches;
        const mol = await loadMolecule(entry, isMobile);

        if (moleculeStore.getState().file !== file) {
            return;
        }

        moleculeStore.setState({ current: mol, status: 'ready' });
    } catch (error) {
        if (moleculeStore.getState().file !== file) {
            return;
        }

        moleculeStore.setState({
            current: null,
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
        });
    }
}

// Applies a user-dropped .mol/.sdf file (UC A4, cf. mol-demo.js switchMolecule
// + drop handler): invalid content keeps the previous molecule (A5) and only
// records the error — the viewer never goes blank because of a bad drop.
export function applyDroppedText(text: string, filename: string): void {
    const isMobile = window.matchMedia('(max-width: 768px)').matches;

    try {
        const mol = parseAndValidate(text, filename, maxAtoms(isMobile));

        moleculeStore.setState({ current: mol, status: 'ready', error: null });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);

        console.warn('mol-demo: dropped file refused:', message);
        const { current } = moleculeStore.getState();

        moleculeStore.setState({
            error: message,
            status: current ? 'ready' : 'error',
        });
    }
}
