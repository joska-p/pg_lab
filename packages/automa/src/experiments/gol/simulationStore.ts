import type { ResourceWrap } from '@repo/glaze/core/pipeline/types';
import { create } from 'zustand';

interface SimulationStore {
    cellSize: number;
    rows: number;
    cols: number;
    edgeBehaviour: ResourceWrap;
}

export const DEFAULT_CELL_SIZE = 16;
export const DEFAULT_COLS = 64;
export const DEFAULT_ROWS = 64;
export const DEFAULT_EDGE_BEHAVIOUR: ResourceWrap = 'repeat';

const simulationStore = create<SimulationStore>(() => ({
    cellSize: DEFAULT_CELL_SIZE,
    cols: DEFAULT_COLS,
    rows: DEFAULT_ROWS,
    edgeBehaviour: DEFAULT_EDGE_BEHAVIOUR,
}));

export function useCellSize() {
    return simulationStore((state) => state.cellSize);
}

export function setCellSize(cellSize: number) {
    simulationStore.setState({ cellSize: Math.max(1, cellSize) });
}

export function useCols() {
    return simulationStore((state) => state.cols);
}

export function setCols(cols: number) {
    simulationStore.setState({ cols });
}

export function useRows() {
    return simulationStore((state) => state.rows);
}

export function setRows(rows: number) {
    simulationStore.setState({ rows });
}

export function useEdgeBehaviour() {
    return simulationStore((state) => state.edgeBehaviour);
}

export function setEdgeBehaviour(edgeBehaviour: ResourceWrap) {
    simulationStore.setState({ edgeBehaviour });
}
