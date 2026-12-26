import { describe, expect, test } from 'vitest';

import { getFlowAxis, getListKeyTarget, getRovingIndex } from './keys.js';

describe('T31 getRovingIndex', () => {
    test('arrow keys of the orientation move one step, wrapping around', () => {
        expect(getRovingIndex('ArrowDown', 2, 3, 'vertical')).toBe(0);
        expect(getRovingIndex('ArrowUp', 0, 3, 'vertical')).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, 'ltr')).toBe(2);
        expect(getRovingIndex('ArrowRight', 1, 3, 'vertical')).toBeUndefined();
        expect(getRovingIndex('x', 1, 3, 'vertical')).toBeUndefined();
    });

    test('Home and End go to the first and last, and every key skips items that cannot be focused', () => {
        const canFocus = (i: number) => i !== 0 && i !== 3;
        expect([getRovingIndex('Home', 2, 4, 'vertical', canFocus), getRovingIndex('End', 1, 4, 'vertical', canFocus)])
            .toEqual([1, 2]);
        expect(getRovingIndex('ArrowDown', 2, 4, 'vertical', canFocus)).toBe(1);
        expect(getRovingIndex('ArrowDown', 0, 1, 'vertical', () => false)).toBeUndefined();
    });

    test('Bug_2026_12_A: in right-to-left text, ArrowLeft goes to the next item, ArrowRight to the previous', () => {
        expect([getRovingIndex('ArrowLeft', 1, 3, 'rtl'), getRovingIndex('ArrowRight', 1, 3, 'rtl')]).toEqual([2, 0]);
        expect([getFlowAxis(false, true), getFlowAxis(false, false), getFlowAxis(true, true)])
            .toEqual(['rtl', 'ltr', 'vertical']);
    });

    test('from no item (-1), the arrow keys go to the first or the last', () => {
        expect([getRovingIndex('ArrowDown', -1, 3, 'vertical'), getRovingIndex('ArrowUp', -1, 3, 'vertical')])
            .toEqual([0, 2]);
    });
});

test('getListKeyTarget moves the cursor without wrapping, and leaves keys at the ends unused', () => {
    const move = (key: string, cursor: number) => getListKeyTarget(key, cursor, 10, 4);
    expect([move('ArrowDown', 3), move('ArrowUp', 3), move('PageDown', 8), move('PageUp', 2), move('Home', 5),
            move('End', 5)]).toEqual([4, 2, 9, 0, 0, 9]);
    expect([move('ArrowUp', 0), move('ArrowDown', 9), move('PageDown', 9), move('x', 3)])
        .toEqual([undefined, undefined, undefined, undefined]);
    expect([move('ArrowDown', -1), move('ArrowUp', -1), getListKeyTarget('ArrowDown', -1, 0, 4)])
        .toEqual([0, 9, undefined]);
});
