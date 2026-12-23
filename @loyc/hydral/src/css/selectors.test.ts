import { describe, expect, test } from 'vitest';

import { matchesSelector, parseSelector } from './selectors.js';
import type { StyledNode } from './types.js';

describe('T1 parseSelector', () => {
    test.each([
        ['TextBox', 1],
        ['*', 0],
        ['adornment', 1],
        ['.primary.big', 2],
        ['TextBox:hover > adornment:not(:disabled)', 4],
        ['&:focus item', 3],
        ['.dark   TextBox', 2],
    ])('accepts %j with specificity %i', (text, specificity) => {
        expect(parseSelector(text).specificity).toBe(specificity);
    });

    test.each(['', 'a + b', 'a ~ b', '[type=text]', 'a:has(b)', 'a::before', '#id', 'a,', 'TextBox &x', 'a >'])(
        'rejects %j', text => {
            expect(() => parseSelector(text)).toThrow(text === '' ? /empty/ : JSON.stringify(text));
        });
});

describe('T2 matchesSelector', () => {
    const root: StyledNode = { type: 'Window' };
    const panel: StyledNode = { type: 'Box', classes: ['dark'], parent: root };
    const textBox: StyledNode = { type: 'TextBox', states: new Set(['hover']), parent: panel };
    const adornment: StyledNode = { part: 'adornment', parent: textBox };
    const matches = (selector: string, node: StyledNode) => matchesSelector(parseSelector(selector), node);

    test.each([
        ['TextBox adornment', true],
        ['TextBox > adornment', true],
        ['Window > adornment', false],
        ['Window adornment', true],
        ['.dark TextBox:hover adornment', true],
        ['TextBox:not(:hover) adornment', false],
        ['Box > TextBox > adornment', true],
        ['Window > TextBox adornment', false],
        ['*', true],
        ['adornment.big', false],
    ])('%j matches the adornment: %s', (selector, expected) => {
        expect(matches(selector, adornment)).toBe(expected);
    });

    test('& matches only the scope node', () => {
        expect(matchesSelector(parseSelector('&:hover'), textBox, textBox)).toBe(true);
        expect(matchesSelector(parseSelector('&:hover'), textBox, panel)).toBe(false);
        expect(matchesSelector(parseSelector('& adornment'), adornment, panel)).toBe(true);
    });
});
