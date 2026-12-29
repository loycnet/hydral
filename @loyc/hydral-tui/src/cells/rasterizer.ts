// Turns SVG text into pixels. The library that does it (resvg.ts) loads when it is first needed.

let draw: ((svg: string) => Uint8Array) | undefined;
let loading: Promise<void> | undefined;
const warnings = new Set<string>();

/** Loads what `rasterize` needs, once per process. If that fails, warns on the console, and
 *  `rasterize` keeps returning undefined. */
export function loadRasterizer(): Promise<void> {
    return loading ??= import('./resvg.js').then(async ({ loadResvg }) => {
        draw = await loadResvg();
    }).catch((error: unknown) => warnOnce('m.Svg draws nothing, since its renderer could not load', error));
}

export function isRasterizerLoaded(): boolean {
    return !!draw;
}

/** Draws an SVG document at its `width` and `height`. Returns the premultiplied RGBA bytes of its
 *  pixels, or undefined if the renderer is not loaded or (after a warning) cannot draw it. */
export function rasterize(svg: string): Uint8Array | undefined {
    try {
        return draw?.(svg);
    } catch (error) {
        warnOnce('could not draw an m.Svg', error);
        return undefined;
    }
}

function warnOnce(problem: string, error: unknown): void {
    const message = `@loyc/hydral-tui: ${problem}: ${error instanceof Error ? error.message : String(error)}`;
    if (!warnings.has(message)) {
        warnings.add(message);
        console.warn(message);
    }
}
