import { describe, expect, test } from 'vitest';

import { StyleEngine } from '../css/engine.js';
import { getButtonColorProperties, getButtonStyle } from './buttonColors.js';

describe('T56 button color sets', () => {
    test('a set takes its colors from --h-btn-<set>, deriving the highlight and shadow from its face', () => {
        const style = compute({ '--h-btn-brand': '#ff0000', ...getButtonColorProperties('brand') });
        expect(style['--h-btn-face']).toBe('#ff0000');
        expect([style.color, style.backgroundColor, style.borderTopColor, style.borderBottomColor]).toEqual([
            { r: 31, g: 35, b: 40, a: 1 }, // an unknown set's text is the default set's
            { r: 255, g: 0, b: 0, a: 1 },
            { r: 255, g: 153, b: 153, a: 1 }, // 60% white
            { r: 166, g: 0, b: 0, a: 1 }, // 35% black
        ]);
    });

    test('Regression_2026_12_ButtonColorName: inherited object keys use the default colors', () => {
        expect(compute(getButtonColorProperties('constructor')).backgroundColor)
            .toEqual({ r: 236, g: 239, b: 243, a: 1 });
    });

    test('built-in sets have defaults, which a theme can override', () => {
        expect(compute(getButtonColorProperties('success')).backgroundColor).toEqual({ r: 46, g: 125, b: 50, a: 1 });
        expect(compute({ '--h-accent': '#000080', ...getButtonColorProperties('primary') }).backgroundColor)
            .toEqual({ r: 0, g: 0, b: 128, a: 1 });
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
