// @vitest-environment node
import { expect, test } from 'vitest';

import { measureBundles } from '../scripts/measureBundles';
import expected from './bundleSizes.json';

test('src/bundleSizes.json, which the manual shows, is current (if not, run `npm run sizes`)', async () => {
    const actual = await measureBundles();
    for (const [name, { widgets, htmlHead }] of Object.entries(actual.examples)) {
        const { widgets: expectedWidgets, htmlHead: expectedHead } = expected.examples[name as 'SignUpForm'];
        expect([name, widgets / expectedWidgets, htmlHead / expectedHead])
            .toEqual([name, expect.closeTo(1, 2), expect.closeTo(1, 2)]);
    }
    expect(actual.react / expected.react).toBeCloseTo(1, 1);
    expect(actual.datatableTree / expected.datatableTree).toBeCloseTo(1, 1);
}, 60_000);
