import { expect, it, vi } from 'vitest';

import { releaseContextIfRemoved } from './stageEngine.js';

it('frees the WebGL context of a canvas that left the page, but not of one that stays', async () => {
    const [removed, kept] = [0, 1].map(() => ({
        domElement: document.body.appendChild(document.createElement('canvas')), forceContextLoss: vi.fn(),
    }));
    releaseContextIfRemoved(removed);
    releaseContextIfRemoved(kept);
    removed.domElement.remove(); // as React does after an effect's cleanup
    await Promise.resolve();
    expect(removed.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(kept.forceContextLoss).not.toHaveBeenCalled();
    kept.domElement.remove();
});
