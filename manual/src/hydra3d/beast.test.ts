import { BufferGeometry, PerspectiveCamera, Texture } from 'three';
import { expect, test } from 'vitest';

import { makeBeast } from './beast';
import { makeAtmosphere } from './materials';

test('Regression_2026_12_10: reduced motion cancels an existing fall without invalid transforms', () => {
    const texture = new Texture(), geometry = new BufferGeometry();
    const beast = makeBeast(makeAtmosphere(), {
        neck: texture, skin: texture, rock: texture, noise: texture, dispose() {},
    }, { size: 1, levels: [geometry, geometry, geometry] },
        { size: 1, levels: [geometry, geometry, geometry] });
    const input = {
        state: { heads: 3, mood: 'Alert', fire: false, season: 'regular', isDark: false } as const,
        progress: 0, coarseness: 0, camera: new PerspectiveCamera(),
        framed: { aspect: 1, tanX: 0.5, tanY: 0.5 },
    };
    try {
        beast.move(0, Infinity, input);
        const fewer = { ...input, state: { ...input.state, heads: 2 } };
        beast.move(1, 1 / 60, fewer);
        expect(beast.heads.some(head => head.fall)).toBe(true);
        beast.move(1, Infinity, fewer);
        expect(beast.heads.every(head => !head.fall)).toBe(true);
        for (const head of beast.heads) {
            expect([...head.group.matrixWorld.elements, ...head.mouth.toArray()].every(Number.isFinite)).toBe(true);
            expect(head.group.visible).toBe(head.isAlive);
        }
    } finally {
        beast.dispose();
        texture.dispose();
        geometry.dispose();
    }
});
