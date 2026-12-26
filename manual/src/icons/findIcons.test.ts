import { expect, test } from 'vitest';

import { iconPackages, readIcons } from '../../scripts/readIcons';
import { findIcons } from './findIcons';

const [popular, more] = iconPackages.map(readIcons), all = [...popular, ...more];
const find = (query: string) => findIcons(all, query).map(icon => icon.moduleName);

test('the data has every icon of both packages, the most popular first', () => {
    expect([popular.length, more.length]).toEqual([1000, 3233]);
    expect(popular.slice(0, 20).map(icon => icon.moduleName)).toEqual(expect.arrayContaining(['Search', 'Home']));
    for (const { icon, quality } of all) {
        expect(icon.layers.length && icon.terminalText).toBeTruthy();
        expect([1, 2, 3, 4]).toContain(quality);
    }
});

test('finds icons by synonyms', () => {
    expect(find('trash').slice(0, 5)).toContain('Delete');
    expect(find('gear').slice(0, 5)).toContain('Settings');
});

test('finds icons by the words of their names in any order, case and style', () => {
    for (const query of ['check circle', 'circle CHECK', 'CheckCircle', 'check_circle', 'checkcircle'])
        expect(find(query).slice(0, 3)).toContain('CheckCircle');
    expect(find('3d rotation')[0]).toBe('Icon3dRotation');
});

test('puts whole names first, then whole words of names or synonyms, and starts of words last', () => {
    const icon = { quality: 4, icon: all[0].icon };
    const icons = [['card', 'care'], ['taxi', 'car'], ['car rental', ''], ['car', ''], ['boat', 'ship']]
        .map(([name, searchWords]) => ({ moduleName: name, name, searchWords, ...icon }));
    expect(findIcons(icons, 'car').map(icon => icon.name)).toEqual(['car', 'taxi', 'car rental', 'card']);
});

test('finds nothing if a word does not match, and everything for a blank query', () => {
    expect(find('check qqq')).toEqual([]);
    expect(findIcons(all, ' ')).toBe(all);
});
