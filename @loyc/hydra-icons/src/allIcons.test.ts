/// <reference types="vite/client" />
// Reads the sources of both icon packages, so testpack skips this test ("nontest" in the root
// package.json).
import type { IconData } from '@loyc/hydra/react';
import { expect, it } from 'vitest';

import { popularCount } from '../scripts/generate.mjs';

const icons = import.meta.glob<IconData>('./icons/*.js', { eager: true, import: 'default' });
const moreIcons = import.meta.glob<IconData>('../../hydra-icons-more/src/icons/*.js',
                                             { eager: true, import: 'default' });

it('every icon module exports an object with terminal text and paths', () => {
    expect(Object.keys(icons).length + Object.keys(moreIcons).length).toBeGreaterThan(4000);
    for (const [path, icon] of Object.entries({ ...icons, ...moreIcons })) {
        expect(icon.terminalText, path).toMatch(/\S/);
        expect(icon.layers.length, path).toBeGreaterThan(0);
        expect(icon.layers.every(layer => layer.d.length > 0), path).toBe(true);
        // The main layer, on top, has the foreground color
        expect(icon.layers[icon.layers.length - 1].color, path).toBeUndefined();
    }
});

it(`puts the ${popularCount} most popular icons in @loyc/hydra-icons and the rest in -more`, () => {
    const getModuleNames = (paths: object) => Object.keys(paths).map(path => path.split('/').at(-1));
    const moreNames = getModuleNames(moreIcons);
    expect(getModuleNames(icons)).toHaveLength(popularCount);
    expect(getModuleNames(icons).filter(name => moreNames.includes(name))).toEqual([]);
});
