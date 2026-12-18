import { describe, expect, test } from 'vitest';

import { getTriangleStyle } from './shapes.js';

describe('getTriangleStyle', () => {
    test('colors the border on the side of the base, and leaves none on the side of the tip', () => {
        const up = getTriangleStyle('up', 'red', 5);
        expect([up.borderBottomColor, up.borderBottomWidth, up.borderTopWidth, up.borderLeftWidth])
            .toEqual(['red', 6, 0, 5]);
        expect([up.borderLeftColor, up.borderRightColor, up.width, up.height])
            .toEqual(['transparent', 'transparent', 0, 0]);
    });
});
