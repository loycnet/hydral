// @vitest-environment node
import { expect, test } from 'vitest';

import { measureBundles } from '../scripts/measureBundles';
import expected from './bundleSizes.json';

test('src/bundleSizes.json, which the manual shows, is current (if not, run `npm run sizes`)', async () => {
    const actual = await measureBundles();
    const getSizes = ({ examples }: typeof expected) => Object.entries(examples).flatMap(([name, sizes]) =>
        [[name, sizes.widgets, sizes.partial, sizes.htmlHead, sizes.htmlLazyHead.first, sizes.htmlLazyHead.later]]);
    const ratios = getSizes(actual).map((sizes, i) => sizes.map((size, j) =>
        typeof size === 'number' ? size / Number(getSizes(expected)[i][j]) : size));
    expect(ratios).toEqual(ratios.map(([name]) => [name, ...Array(5).fill(expect.closeTo(1, 2))]));
    // As the readmes and the manual say
    expect(actual.examples.SignUpForm.widgets).toBeLessThan(10 * 1024);
    expect(actual.react / expected.react).toBeCloseTo(1, 1);
    expect(actual.datatableTree / expected.datatableTree).toBeCloseTo(1, 1);
}, 60_000);
