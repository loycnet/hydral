/** What the page's form says about the hydra. */
export interface HydraSceneState {
    /** From 1 to 9 */
    heads: number;
    mood: 'Sleepy' | 'Alert' | 'Hungry';
    fire: boolean;
    season: 'christmas' | 'regular';
    isDark: boolean;
}

/** Fractions of the viewport, from 0 to 1; `y` grows downwards. */
export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Where to frame the hydra on the first and on the second page. */
export interface HydraFraming {
    first: Rect;
    second: Rect;
}

/** Controls a mounted scene and releases its resources when the page no longer needs it. */
export interface HydraScene {
    update(state: Partial<HydraSceneState>): void;
    setFraming(framing: HydraFraming): void;
    /** 0 at the first page and 1 at the second. */
    setProgress(progress: number): void;
    dispose(): void;
}
