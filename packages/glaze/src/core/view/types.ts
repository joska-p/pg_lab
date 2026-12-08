export interface Point2D {
    readonly x: number;
    readonly y: number;
}

export interface ViewportSize {
    readonly width: number;
    readonly height: number;
}

export interface ViewOptions {
    readonly center?: Point2D;
    readonly zoom?: number;
    readonly maxZoom?: number;
}

export type ViewChangeListener = () => void;
