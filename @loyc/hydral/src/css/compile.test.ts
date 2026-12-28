import { describe, expect, test } from 'vitest';

import { compileNodeStyle, compileStyleSheets, toCssDeclaration } from './compile.js';
import { areNumbersPixels, expandShorthand, isShorthandName, longhands, shorthands } from './properties.js';
import type { StyleSheet } from './types.js';

describe('T19 compileStyleSheets', () => {
    test('puts each sheet in its own layer, in order', () => {
        const css = compileStyleSheets([{ layer: 'head', sheet: { Button: { color: 'red' } } },
                                        { layer: 'theme', sheet: { Button: { color: 'blue' } } }]);
        expect(css).toBe('@layer head, theme;\n'
            + '@layer head {\n.h-Button {\n  color: red;\n}\n}\n'
            + '@layer theme {\n.h-Button {\n  color: blue;\n}\n}\n');
    });

    test('translates types, parts, classes, states and nesting', () => {
        const sheet: StyleSheet = {
            TextBox: {
                borderWidth: 1, '&:hover > frame': { borderColor: 'gray' }, '&:focus label': { fontWeight: 700 },
                '&:invalid:not(:disabled) message, & .note': { color: 'red' },
            },
        };
        expect(compileRules(sheet)).toEqual([
            '.h-TextBox { border-width: 1px; }',
            '.h-TextBox:hover > .h-frame { border-color: gray; }',
            '.h-TextBox:focus-within .h-label { font-weight: 700; }',
            '.h-TextBox[data-state~="invalid"]:not([data-state~="disabled"]) .h-message, .h-TextBox .note '
                + '{ color: red; }',
        ]);
    });

    test('turns extends into :is() across sheets, transitively', () => {
        const css = compileStyleSheets([
            { layer: 'a', sheet: { '.button': { color: 'red' }, '.button:hover icon': { color: 'blue' } } },
            { layer: 'b', sheet: { '.primary': { extends: ['.button'] }, '.danger': { extends: ['.primary'] },
                                   NumberBox: { extends: ['TextBox'] }, 'TextBox label': { color: 'gray' } } },
        ]);
        expect(css).toContain(':is(.button, .primary, .danger) {\n  color: red;');
        expect(css).toContain(':is(.button, .primary, .danger):hover .h-icon {');
        expect(css).toContain(':is(.h-TextBox, .h-NumberBox) .h-label {');
    });

    test('mixins are copied in before the rule', () => {
        const focusRing = { '&:focus-visible': { outlineWidth: 2 } };
        expect(compileRules({ Button: { extends: [focusRing], color: 'red' } })).toEqual([
            '.h-Button:focus-visible { outline-width: 2px; }', '.h-Button { color: red; }']);
    });

    test('skips rules with invalid selectors, with a warning', () => {
        const warnings: string[] = [];
        const css = compileStyleSheets([{ layer: 'x', sheet: { 'a + b': { color: 'red' } } }],
                                       { onWarning: w => warnings.push(w) });
        expect([css.includes('color'), warnings.length]).toEqual([false, 1]);
    });
});

describe('T19 compileNodeStyle', () => {
    test('replaces & with the class and returns extended names as classes', () => {
        const compiled = compileNodeStyle({ color: 'red', extends: ['.primary', 'Button'],
                                            '&:hover > separator': { width: 3 } }, 'x1');
        expect(compiled.classNames).toEqual(['primary', 'h-Button']);
        expect(compiled.css).toBe('.x1 {\n  color: red;\n}\n.x1:hover > .h-separator {\n  width: 3px;\n}\n');
    });
});

describe('transitions', () => {
    test('end for users who prefer reduced motion', () => {
        const { css } = compileNodeStyle({ transition: 'opacity 1s', '&:hover': { transition: 'none' } }, 'x1');
        expect(css).toBe('.x1 {\n  transition: opacity 1s;\n}\n'
            + '@media (prefers-reduced-motion: reduce) {\n.x1 {\n  transition: none;\n}\n}\n'
            + '.x1:hover {\n  transition: none;\n}\n');
    });
});

describe('toCssDeclaration', () => {
    test('takes a number as pixels in the same properties as StyleEngine', () => {
        const context = { fontSize: 16, rootFontSize: 16, viewportWidth: 0, viewportHeight: 0 };
        for (const [name, { kind }] of Object.entries(longhands)) {
            // Only in these kinds of properties can a number be valid
            if (typeof kind === 'string' && kind !== 'raw' && kind !== 'color')
                expect([name, toCssDeclaration(name, 1).endsWith('1px')]).toEqual([name, areNumbersPixels(name)]);
        }
        for (const name of Object.keys(shorthands).filter(isShorthandName)) {
            if (expandShorthand(name, '1px', context) || expandShorthand(name, '1', context))
                expect([name, toCssDeclaration(name, 1).endsWith('1px')]).toEqual([name, areNumbersPixels(name)]);
        }
    });

    test('Regression_2026_12_9: tight line styles preserve custom property names and other values', () => {
        expect(toCssDeclaration('outline', '1px tight var(--tight-color)'))
            .toBe('outline: 1px solid var(--tight-color)');
        expect(toCssDeclaration('outlineStyle', 'var(--tight-style, tight)'))
            .toBe('outline-style: var(--tight-style, solid)');
        expect(toCssDeclaration('borderColor', 'var(--tight)')).toBe('border-color: var(--tight)');
        expect(toCssDeclaration('borderImageSource', 'url("tight.png")'))
            .toBe('border-image-source: url("tight.png")');
    });

    test.each<[string, string | number, string]>([
        ['backgroundColor', 'red', 'background-color: red'],
        ['width', 10, 'width: 10px'],
        ['margin', 4, 'margin: 4px'],
        ['opacity', 0.5, 'opacity: 0.5'],
        ['lineHeight', 1.5, 'line-height: 1.5'],
        ['flex', 1, 'flex: 1'],
        ['gridTemplateColumns', 'auto 1fr', 'grid-template-columns: auto minmax(0, 1fr)'],
        ['columnWidth', 100, 'column-width: 100px'],
        ['WebkitLineClamp', 2, '-webkit-line-clamp: 2'],
        ['--accent', 3, '--accent: 3'],
        ['--accent-color', 3, '--accent-color: 3'],
        ['color', 0, 'color: #000000'],
        ['borderColor', 0xff0000, 'border-color: #ff0000'],
        ['backgroundColor', 0x80ff0000, 'background-color: #ff00007f'],
        ['outline', '1px tight red', 'outline: 1px solid red'],
        ['borderTopStyle', 'tight', 'border-top-style: solid'],
    ])('%s: %s', (property, value, expected) => {
        expect(toCssDeclaration(property, value)).toBe(expected);
    });
});

/** Compiles one sheet into one-line rules, without the layer. */
function compileRules(sheet: StyleSheet): string[] {
    const css = compileStyleSheets([{ layer: 'x', sheet }]).split('\n').filter(line => !line.startsWith('@layer'))
                                                            .join('\n');
    return [...css.matchAll(/([^{}]+) \{\n([^}]*)\}/g)]
        .map(([, selectors, body]) =>
            `${selectors.replace(/,\n/g, ', ').trim()} { ${body.trim().replace(/\n\s*/g, ' ')} }`)
        .filter(rule => !rule.startsWith('@layer'));
}
