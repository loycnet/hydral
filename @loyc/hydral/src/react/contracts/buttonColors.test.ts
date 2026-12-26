import { describe, expect, test } from 'vitest';

import { StyleEngine } from '../../css/engine.js';
import { getButtonColorProperties, getButtonStyle } from './buttonColors.js';

describe('T56 button color sets', () => {
    test('a set takes its colors from --h-btn-<set>, deriving the highlight and shadow from its face', () => {
        const style = compute({ '--h-btn-brand': '#ff0000', ...getButtonColorProperties('brand') });
        expect(style['--h-btn-face']).toBe('#ff0000');
        expect([style.color, style.backgroundColor, style.borderTopColor, style.borderBottomColor]).toEqual([
            0x1f2328, // an unknown set's text is the default set's
            0xff0000,
            0xff9999, // 60% white
            0xa60000, // 35% black
        ]);
    });

    test('Regression_2026_12_ButtonColorName: inherited object keys use the default colors', () => {
        expect(compute(getButtonColorProperties('constructor')).backgroundColor)
            .toEqual(0xeceff3);
    });

    test('built-in sets have defaults, which a theme can override', () => {
        expect(compute(getButtonColorProperties('success')).backgroundColor).toEqual(0x2e7d32);
        expect(compute({ '--h-accent': '#000080', ...getButtonColorProperties('primary') }).backgroundColor)
            .toEqual(0x000080);
    });

    test('getButtonStyle puts the set before the style, keeps the default set to the style sheet, and caches', () => {
        const style = { padding: 3 };
        expect(getButtonStyle({ style })).toBe(style);
        expect(getButtonStyle({ primary: true })).toBe(getButtonColorProperties('primary'));
        const info = getButtonStyle({ color: 'info', style });
        expect(info).toEqual({ ...getButtonColorProperties('info'), padding: 3 });
        expect(getButtonStyle({ color: 'info', style })).toBe(info);
    });
});

/** Computes a raised box's colors from custom properties, as the React Native head would. */
function compute(properties: object) {
    const engine = new StyleEngine([]);
    return engine.computeStyle({
        type: 'Button', style: {
            ...properties, backgroundColor: 'var(--h-btn-face)', color: 'var(--h-btn-text)',
            borderTopColor: 'var(--h-btn-light)', borderBottomColor: 'var(--h-btn-dark)',
        },
    });
}
