// The homepage's hydra: a Three.js scene without any downloaded art. See readme.md.
import type { HydraFraming, HydraScene, HydraSceneState } from './types';

export type { HydraFraming, HydraScene, HydraSceneState, Rect } from './types';

/** Shows the hydra in `container`, which must be positioned; its canvas fills it and is
 *  transparent
 *  where the picture fades into the page. Rejects if the browser can't render it. If the browser
 *  takes the graphics away later, the scene disposes itself and calls `onLost`. */
export async function mountHydraScene(container: HTMLElement, state: HydraSceneState, framing: HydraFraming,
    onLost?: () => void): Promise<HydraScene> {
    const { createHydraScene } = await import('./scene');
    return createHydraScene(container, state, framing, onLost);
}
