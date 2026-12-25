import { describe, expect, test } from 'vitest';

import { addStyleProperties } from './addedProperties.js';
import { StyleEngine } from './engine.js';
import './namedColors.js';
import { addStyleRewrites } from './rewrites.js';
import type { ComputedStyle, StyledNode, StyleEngineOptions, StyleProperties, StyleSheet } from './types.js';
import { parseColor } from './values.js';

// Heads declare their extra properties this way, through the module that apps import
declare module './index.js' {
    interface ExtraStyleProps {
        speak?: string;
        effect?: string;
    }
}

const red = 0xff0000, blue = 0x0000ff, green = 0x008000, black = 0x000000, transparent = 0xff000000;
const hover = new Set(['hover']);

describe('initial values', () => {
    test('follow the flexbox profile shared by all heads', () => {
        expect(computeOne({})).toMatchObject({
            display: 'flex', flexDirection: 'column', flexShrink: 0, minWidth: 0, minHeight: 0,
            position: 'relative', width: 'auto', maxWidth: 'none', color: black, backgroundColor: transparent,
        });
    });
});

describe('T3 nested rules', () => {
    const sheet: StyleSheet = {
        TextBox: { color: 'red', '&:hover adornment': { color: 'blue' }, '& adornment': { backgroundColor: 'green' } },
        'Button, .link': { color: 'green' },
        '.dark &': { backgroundColor: 'red' }, // `&` at the top level of a sheet means nothing
    };

    test('& means the rule that contains it', () => {
        expect(computeChain([sheet], [{ type: 'TextBox', states: hover }, { part: 'adornment' }]))
            .toMatchObject({ color: blue, backgroundColor: green });
        expect(computeChain([sheet], [{ type: 'TextBox' }, { part: 'adornment' }]))
            .toMatchObject({ color: red, backgroundColor: green });
    });

    test('in untyped code, a key without & means a descendant, as in Sass', () => {
        const untyped: StyleSheet = JSON.parse('{ "TextBox": { "adornment": { "color": "blue" } } }');
        expect(computeChain([untyped], [{ type: 'TextBox' }, { part: 'adornment' }]).color).toEqual(blue);
    });

    test('TypeScript rejects misspelled properties and nested keys without & (checked by tsc)', () => {
        const styles: StyleProperties[] = [
            // @ts-expect-error: a misspelled property
            { colr: 'red' },
            // @ts-expect-error: a misspelled property in a nested rule
            { '&:hover': { colr: 'red' } },
            // @ts-expect-error: a nested key needs &
            { adornment: { color: 'red' } },
            // @ts-expect-error: only nested rules take objects
            { color: { width: 1 } },
            { color: 'red', '--accent': 'blue', speak: 'loud', extends: ['.button', { width: 1 }],
              '&:hover': { '& icon, & label': { width: 3 } }, '.dark &': { width: 1 } },
        ];
        expect(styles).toHaveLength(5);
    });

    test('a comma separates selectors', () => {
        expect(computeChain([sheet], [{ type: 'Button' }]).color).toEqual(green);
        expect(computeChain([sheet], [{ classes: ['link'] }]).color).toEqual(green);
    });

    test('& can follow other selectors, as in Sass', () => {
        const darkSheet = { TextBox: { '.dark &': { color: 'blue' } } };
        expect(computeChain([darkSheet], [{ classes: ['dark'] }, { type: 'TextBox' }]).color).toEqual(blue);
        expect(computeChain([darkSheet], [{ type: 'TextBox' }]).color).toEqual(black);
    });

    test('& is reported at the top level of a sheet', () => {
        const warnings: string[] = [];
        new StyleEngine([sheet], { onWarning: w => warnings.push(w) });
        expect(warnings.join('\n')).toMatch(/\.dark &/);
    });
});

describe('T4 cascade order', () => {
    const node = { classes: ['a', 'b'], states: hover };

    test('a later layer wins regardless of specificity', () => {
        expect(computeChain([{ '.a:hover': { color: 'red' } }, { '.a': { color: 'blue' } }], [node]).color)
            .toEqual(blue);
    });

    test('within a layer, higher specificity wins, then later source order', () => {
        expect(computeChain([{ '.a:hover': { color: 'red' }, '.a': { color: 'blue' } }], [node]).color)
            .toEqual(red);
        expect(computeChain([{ '.a': { color: 'red' }, '.b': { color: 'blue' } }], [node]).color).toEqual(blue);
    });

    test("a node's own style beats every style sheet", () => {
        expect(computeChain([{ '.a:hover': { color: 'red' } }], [{ ...node, style: { color: 'green' } }]).color)
            .toEqual(green);
    });
});

describe('T5 extends', () => {
    const sheet: StyleSheet = {
        '.button': { color: 'red', '&:hover icon': { color: 'blue' } },
        '.primary': { extends: ['.button'], backgroundColor: 'blue' },
        '.danger': { extends: ['.primary'] },
        TextBox: { color: 'green' },
        NumberBox: { extends: ['TextBox'] },
    };

    test('a derived class matches the rules of its base, including nested ones', () => {
        expect(computeChain([sheet], [{ classes: ['primary'] }])).toMatchObject({ color: red, backgroundColor: blue });
        expect(computeChain([sheet], [{ classes: ['primary'], states: hover }, { part: 'icon' }]).color).toEqual(blue);
    });

    test('extends is transitive, and works for types', () => {
        expect(computeChain([sheet], [{ classes: ['danger'] }])).toMatchObject({ color: red, backgroundColor: blue });
        expect(computeChain([sheet], [{ type: 'NumberBox' }]).color).toEqual(green);
    });

    test('a class named by a later layer is matched too', () => {
        expect(computeChain([sheet, { '.button': { color: 'green' } }], [{ classes: ['danger'] }]).color)
            .toEqual(green);
    });

    test('a cycle is an error', () => {
        expect(() => new StyleEngine([{ '.a': { extends: ['.b'] }, '.b': { extends: ['.a'] } }])).toThrow(/cycle/);
    });

    test("a mixin's properties come before the rule's own", () => {
        const mixin: StyleProperties = { color: 'red', backgroundColor: 'red', '&:hover': { color: 'green' } };
        const style = computeChain([{ '.x': { extends: [mixin], color: 'blue' } }],
                                   [{ classes: ['x'], states: hover }]);
        expect(style).toMatchObject({ color: green, backgroundColor: red });
        expect(computeChain([{ '.x': { extends: [mixin], color: 'blue' } }], [{ classes: ['x'] }]).color)
            .toEqual(blue);
    });

    test("extends in a node's own style adds classes to the node", () => {
        expect(computeChain([sheet], [{ style: { extends: ['.primary'] } }]).backgroundColor).toEqual(blue);
    });
});

describe('T6 inheritance', () => {
    const parent = { style: { color: 'red', backgroundColor: 'blue' } };

    test('text properties inherit; other properties take their initial value', () => {
        expect(computeChain([], [parent, {}])).toMatchObject({ color: red, backgroundColor: transparent });
    });

    test('inherit, initial and unset', () => {
        expect(computeChain([], [parent, { style: { backgroundColor: 'inherit', color: 'initial' } }]))
            .toMatchObject({ color: black, backgroundColor: blue });
        expect(computeChain([], [parent, { style: { backgroundColor: 'unset', color: 'unset' } }]))
            .toMatchObject({ color: red, backgroundColor: transparent });
    });

    test('a unitless lineHeight inherits as a factor, a length inherits as pixels', () => {
        const factor = makeChain([{ style: { fontSize: 10, lineHeight: 1.5 } }, { style: { fontSize: 20 } }]);
        const engine = new StyleEngine([]);
        expect([engine.computeStyle(factor.parent!).lineHeight, engine.computeStyle(factor).lineHeight])
            .toEqual([15, 30]);
        expect(computeChain([], [{ style: { lineHeight: '20px' } }, { style: { fontSize: 40 } }]).lineHeight)
            .toBe(20);
    });

    test('computeStyle uses the parent style it is given', () => {
        const engine = new StyleEngine([]);
        const node = makeChain([{ style: { color: 'red' } }, {}]);
        expect(engine.computeStyle(node, engine.computeStyle({ style: { color: 'blue' } })).color).toEqual(blue);
    });
});

describe('T7 custom properties and var()', () => {
    const parent = { style: { '--accent': 'red', '--a': 'var(--b)', '--b': 'var(--a)' } };

    test.each<[string, number]>([
        ['var(--accent)', red],
        ['var(--missing, green)', green],
        ['var(--missing, var(--also-missing, blue))', blue],
        ['var(--a, green)', green],
    ])('color: %s', (value, expected) => {
        expect(computeChain([], [parent, { style: { color: value } }]).color).toEqual(expected);
    });

    test('an unresolvable var() makes the property behave as unset', () => {
        expect(computeChain([], [{ style: { color: 'blue' } }, { style: { color: 'var(--missing)' } }]).color)
            .toEqual(blue);
    });

    test('custom properties inherit and can be overridden', () => {
        const style = computeChain([], [parent, { style: { '--accent': 'green' } },
                                       { style: { color: 'var(--accent)' } }]);
        expect([style.color, style['--accent']]).toEqual([green, 'green']);
    });

    test('var() works in color-mix()', () => {
        expect(computeChain([], [parent, { style: { color: 'color-mix(in srgb, var(--accent), white 50%)' } }])
            .color).toEqual(0xff8080);
    });

    test('var() works in shorthands', () => {
        expect(computeChain([], [{ style: { '--gap': '4px' } }, { style: { margin: 'var(--gap) 8px' } }]))
            .toMatchObject({ marginTop: 4, marginRight: 8, marginBottom: 4, marginLeft: 8 });
    });
});

describe('T8 values', () => {
    test.each(['red 0%, blue 0%', 'red 101%, blue', 'red 1..2%, blue'])(
        'Regression_2026_12_ColorMix: rejects invalid percentages (%s)', args => {
            expect(parseColor(`color-mix(in srgb, ${args})`)).toBeUndefined();
        });

    test('em is relative to the font size, rem to the root font size', () => {
        const style = computeChain([], [{ style: { fontSize: 10 } }, { style: { fontSize: '2em' } },
                                        { style: { fontSize: '1.5em', paddingTop: '2em', width: '3rem' } }]);
        expect(style).toMatchObject({ fontSize: 30, paddingTop: 60, width: 30 });
    });

    test('percentages stay percentages, except in fontSize', () => {
        expect(computeChain([], [{ style: { fontSize: 10 } }, { style: { fontSize: '150%', width: '50%' } }]))
            .toMatchObject({ fontSize: 15, width: '50%' });
    });

    test('vw, vh, dvw and dvh are relative to the viewport', () => {
        const style = computeOne({ width: '10vw', height: '10dvh', minWidth: '1dvw', minHeight: '2vh' },
                                 { viewport: { width: 1000, height: 500 } });
        expect(style).toMatchObject({ width: 100, height: 50, minWidth: 10, minHeight: 10 });
    });

    test.each<[string, number]>([
        ['#f00', red],
        ['#ff000080', 0x7fff0000],
        ['rgb(255 0 0 / 50%)', 0x7fff0000],
        ['rgba(255, 0, 0, 0.5)', 0x7fff0000],
        ['rgb(100%, 0%, 0%)', red],
        ['hsl(240 100% 50%)', blue],
        ['hsla(240deg, 100%, 50%, 0.5)', 0x7f0000ff],
        ['RebeccaPurple', 0x663399],
        ['transparent', transparent],
        ['color-mix(in srgb, red 20%, blue 20%)', 0x99800080],
        ['color-mix(in srgb, red 80%, blue 80%)', 0x800080],
        ['color-mix(in srgb, red, blue)', 0x800080],
        ['color-mix(in srgb, red 25%, white)', 0xffbfbf],
        ['color-mix(in srgb, #ff0000, black 30%)', 0xb30000],
        ['color-mix(in srgb, rgb(255 0 0 / 50%), blue)', 0x3f5500aa],
    ])('color %s', (text, expected) => {
        expect(computeOne({ color: text }).color).toEqual(expected);
    });

    test('a warning about an unknown color name tells which module has the names', () => {
        const warnings: string[] = [];
        computeOne({ color: 'reddish', border: '1px solid reddish', width: 'reddish', backgroundColor: '#12' },
                   { onWarning: message => warnings.push(message) });
        expect(warnings.map(message => [message.split(':')[0], message.includes('@loyc/hydral/css/namedColors')]))
            .toEqual([['Invalid value for color', true], ['Invalid value for border', true],
                      ['Invalid value for width', false], ['Invalid value for backgroundColor', false]]);
    });

    test('currentColor is the color of the node', () => {
        expect(computeOne({ color: 'red', borderTopColor: 'currentColor' }).borderTopColor).toEqual(red);
        expect(computeOne({ color: 'blue' }).borderLeftColor).toEqual(blue);
    });

    test('numbers are colors in color properties', () => {
        expect(computeOne({ color: 0, borderColor: red, backgroundColor: 0x7fff0000 }))
            .toMatchObject({ color: 0, borderTopColor: red, borderLeftColor: red, backgroundColor: 0x7fff0000 });
    });

    test('numbers mean pixels in length properties only', () => {
        expect(computeOne({ width: 10, flexGrow: 2, opacity: 0.5, fontWeight: 'bold', zIndex: 3 }))
            .toMatchObject({ width: 10, flexGrow: 2, opacity: 0.5, fontWeight: 700, zIndex: 3 });
    });

    test('properties the engine does not interpret pass through, with var() resolved', () => {
        expect(computeOne({ '--s': '2px', boxShadow: '0 0 var(--s) black', transform: 'rotate(5deg)' }))
            .toMatchObject({ boxShadow: '0 0 2px black', transform: 'rotate(5deg)' });
    });
});

describe('T9 shorthands', () => {
    test.each<[StyleProperties, object]>([
        [{ margin: '1px 2px' }, { marginTop: 1, marginRight: 2, marginBottom: 1, marginLeft: 2 }],
        [{ margin: 8 }, { marginTop: 8, marginRight: 8, marginBottom: 8, marginLeft: 8 }],
        [{ margin: '1px auto' }, { marginTop: 1, marginRight: 'auto' }],
        [{ padding: '1px 2px 3px 4px' }, { paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 4 }],
        [{ padding: '1px 2px 3px' }, { paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 2 }],
        [{ inset: 0 }, { top: 0, right: 0, bottom: 0, left: 0 }],
        [{ scrollPadding: '40px 10%' }, { scrollPaddingTop: 40, scrollPaddingRight: '10%', scrollPaddingLeft: '10%' }],
        [{}, { scrollPaddingTop: 'auto', scrollPaddingLeft: 'auto' }],
        [{ gap: '4px 8px' }, { rowGap: 4, columnGap: 8 }],
        [{ gap: 4 }, { rowGap: 4, columnGap: 4 }],
        [{ flex: 1 }, { flexGrow: 1, flexShrink: 1, flexBasis: '0%' }],
        [{ flex: 'none' }, { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }],
        [{ flex: 'auto' }, { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }],
        [{ flex: '2 3 10px' }, { flexGrow: 2, flexShrink: 3, flexBasis: 10 }],
        [{ flex: '2 30%' }, { flexGrow: 2, flexShrink: 1, flexBasis: '30%' }],
        [{ flexFlow: 'row wrap' }, { flexDirection: 'row', flexWrap: 'wrap' }],
        [{ border: '2px solid red' }, { borderTopWidth: 2, borderLeftStyle: 'solid', borderBottomColor: red }],
        [{ borderTop: '1px dashed' }, { borderTopWidth: 1, borderTopStyle: 'dashed', borderTopColor: black,
                                        borderBottomStyle: 'none' }],
        [{ borderWidth: '1px 2px', borderStyle: 'solid' }, { borderTopWidth: 1, borderRightWidth: 2 }],
        [{ borderWidth: '1px 2px' }, { borderTopWidth: 0, borderRightWidth: 0 }], // no style means no border
        [{ borderStyle: 'solid' }, { borderTopWidth: 3 }], // `medium`
        [{ borderColor: 'red blue' }, { borderTopColor: red, borderLeftColor: blue }],
        [{ borderRadius: '4px 8px' }, { borderTopLeftRadius: 4, borderTopRightRadius: 8,
                                        borderBottomRightRadius: 4, borderBottomLeftRadius: 8 }],
        [{ textDecoration: 'underline red' }, { textDecorationLine: 'underline', textDecorationColor: red }],
        [{ outline: '1px dotted red', outlineOffset: -2 },
         { outlineWidth: 1, outlineStyle: 'dotted', outlineColor: red, outlineOffset: -2 }],
        [{ outline: 'auto' }, { outlineWidth: 3, outlineStyle: 'auto', outlineColor: black, outlineOffset: 0 }],
        [{ outlineWidth: 2 }, { outlineWidth: 0, outlineStyle: 'none' }], // no style means no outline
        [{ outline: '1px tight', border: '2px tight' }, { outlineStyle: 'tight', borderLeftStyle: 'tight' }],
    ])('%j', (style, expected) => {
        expect(computeOne(style)).toMatchObject(expected);
    });

    test('a longhand after its shorthand overrides it, and vice versa', () => {
        expect(computeOne({ margin: 1, marginTop: 5 }).marginTop).toBe(5);
        expect(computeOne({ marginTop: 5, margin: 1 }).marginTop).toBe(1);
    });
});

describe('T10 invalid declarations', () => {
    test('are skipped and reported', () => {
        const warnings: string[] = [];
        const engine = new StyleEngine([
            { '.a': { color: 'notacolor', width: '10furlongs', margin: '1px 2px 3px 4px 5px' } },
        ], { onWarning: w => warnings.push(w) });
        expect(engine.computeStyle({ classes: ['a'] })).toMatchObject({ color: black, width: 'auto', marginTop: 0 });
        expect(warnings).toHaveLength(3);
        expect(warnings.join('\n')).toMatch(/notacolor[^]*10furlongs[^]*5px/);
    });

    test('unknown properties are reported and passed through', () => {
        const warnings: string[] = [];
        // @ts-expect-error: TypeScript rejects the misspelled property too
        const style = computeOne({ colr: 'red', cursor: 'pointer' }, { onWarning: w => warnings.push(w) });
        expect(style).toMatchObject({ colr: 'red', cursor: 'pointer' });
        expect(warnings).toEqual([expect.stringMatching(/colr/)]);
    });

    test('properties given to addStyleProperties are not reported', () => {
        addStyleProperties({ speak: { inherited: true } });
        addStyleProperties({ speak: {} }); // keeps `inherited`
        const warnings: string[] = [];
        const engine = new StyleEngine([], { onWarning: w => warnings.push(w) });
        const node = makeChain([{ style: { speak: 'loud' } }, {}]);
        expect(engine.computeStyle(node).speak).toBe('loud');
        expect(warnings).toEqual([]);
    });

    test('a value that becomes invalid after var() substitution is reported once', () => {
        const warnings: string[] = [];
        const engine = new StyleEngine([{ '.a': { color: 'var(--c)' } }], { onWarning: w => warnings.push(w) });
        engine.computeStyle({ classes: ['a'], style: { '--c': '42' } });
        engine.computeStyle({ classes: ['a'], style: { '--c': '42' } });
        expect(warnings).toEqual([expect.stringMatching(/42/)]);
    });
});

describe('T11 nested rules in a node style', () => {
    test("apply only to that node's descendants", () => {
        const owner: StyledNode = { style: { '& icon': { color: 'red' } } };
        const sibling: StyledNode = {};
        expect(new StyleEngine([]).computeStyle({ part: 'icon', parent: owner }).color).toEqual(red);
        expect(new StyleEngine([]).computeStyle({ part: 'icon', parent: sibling }).color).toEqual(black);
    });
});

describe('T12 min(), max() and clamp()', () => {
    const viewport = { width: 1000, height: 500 };

    test.each<[StyleProperties, object]>([
        [{ width: 'min(100%, 600px)' }, { width: '100%', maxWidth: 600 }],
        [{ width: 'max(50%, 200px)' }, { width: '50%', minWidth: 200 }],
        [{ fontSize: 10, width: 'clamp(200px, 50%, 40em)' }, { width: '50%', minWidth: 200, maxWidth: 400 }],
        [{ fontSize: 10, width: 'min(30px, 2em)' }, { width: 20 }],
        [{ height: 'min(300px, 100dvh)' }, { height: 300 }],
        [{ height: 'max(10vh, 100px)' }, { height: 100 }],
        [{ width: 'clamp(10px, 5px, 20px)' }, { width: 10 }],
        [{ marginLeft: 'min(10%, 20%)' }, { marginLeft: '10%' }],
    ])('%j', (style, expected) => {
        expect(computeOne(style, { viewport })).toMatchObject(expected);
    });

    test('mixed units are reported outside width and height, and when a bound is already set', () => {
        const warnings: string[] = [];
        const style = computeOne({ maxWidth: 'min(100%, 600px)', height: 'min(50%, 100px)', maxHeight: 80 },
                                 { onWarning: w => warnings.push(w) });
        expect(style).toMatchObject({ maxWidth: 'none', height: '50%', maxHeight: 80 });
        expect(warnings).toHaveLength(2);
    });
});

describe('second-pass regressions', () => {
    test('Regression_2026_12_1 (T7): fallbacks cannot rescue variables in a dependency cycle', () => {
        const style = computeOne({
            '--self': 'var(--self, red)',
            '--a': 'var(--b, red)', '--b': 'var(--a, blue)',
            '--valid': 'green', '--fallback-cycle': 'var(--valid, var(--fallback-cycle))',
            color: 'var(--self, green)', backgroundColor: 'var(--a, blue)',
        });
        expect(style).toMatchObject({ color: green, backgroundColor: blue });
        for (const name of ['--self', '--a', '--b', '--fallback-cycle'])
            expect(style[name]).toBeUndefined();
    });

    test('Regression_2026_12_2 (T7): var() respects strings, function names and custom property syntax', () => {
        expect(computeOne({ '--x': 'red', fontFamily: '"var(--missing)"', transform: 'myvar(--x)',
                            color: 'VAR(--x)', backgroundColor: 'var(no-dashes, blue)' }))
            .toMatchObject({ fontFamily: '"var(--missing)"', transform: 'myvar(--x)',
                             color: red, backgroundColor: transparent });
    });

    test('Regression_2026_12_3 (T9): an invalid substituted shorthand unsets every affected longhand', () => {
        expect(computeOne({ '--border': '2px solid notacolor', border: 'var(--border)',
                            '--margin': '1px inherit', margin: 'var(--margin)' }))
            .toMatchObject({ borderTopWidth: 0, borderTopStyle: 'none', borderTopColor: black,
                             marginTop: 0, marginRight: 0 });
    });

    test('display accepts block, for heads that lay out blocks of text', () => {
        expect(computeOne({ display: 'block' }).display).toBe('block');
    });

    test('Regression_2026_12_4 (T9): flex accepts a unitless zero basis and preserves grow/shrink order', () => {
        expect(computeOne({ flex: '1 0 0' })).toMatchObject({ flexGrow: 1, flexShrink: 0, flexBasis: 0 });
        expect(computeOne({ flex: '10px 2 3' })).toMatchObject({ flexGrow: 2, flexShrink: 3, flexBasis: 10 });
        expect(computeOne({ flex: '2 10px 3' })).toMatchObject({ flexGrow: 0, flexShrink: 0, flexBasis: 'auto' });
    });

    test('Regression_2026_12_5 (T6): added properties support CSS-wide keywords and invalid variables', () => {
        addStyleProperties({ speak: { inherited: true }, effect: {} });
        const parent = { style: { speak: 'loud', effect: 'glow' } };
        expect(computeChain([], [parent, { style: { speak: 'unset', effect: 'inherit' } }]))
            .toMatchObject({ speak: 'loud', effect: 'glow' });
        expect(computeChain([], [parent, { style: { speak: 'var(--missing)' } }]).speak).toBe('loud');
        expect(computeChain([], [parent, { style: { speak: 'initial' } }]).speak).toBeUndefined();
    });

    test('Regression_2026_12_6 (T4): node-style source order does not depend on earlier computeStyle calls', () => {
        const owner: StyledNode = { style: { '& icon': { color: 'red' } } };
        const child: StyledNode = { parent: owner, part: 'icon', states: hover,
                                    style: { '&:hover': { color: 'blue' } } };
        const engine = new StyleEngine([]);
        const parentStyle = engine.computeStyle({});
        expect(engine.computeStyle(child, parentStyle).color).toEqual(blue);
        expect(new StyleEngine([]).computeStyle(child).color).toEqual(blue);
    });

    test('Regression_2026_12_7 (T10): negative sizes and padding are skipped, while margins can be negative', () => {
        expect(computeOne({ width: '-1px', padding: '-2px', fontSize: '-3px', lineHeight: '-4px',
                            margin: '-5px', flexBasis: '-6px' }))
            .toMatchObject({ width: 'auto', paddingTop: 0, fontSize: 16, lineHeight: 'normal',
                             marginTop: -5, flexBasis: 'auto' });
    });

    test('Regression_2026_12_8 (T3): multiple ampersands expand each parent selector independently', () => {
        const sheet = { '.a, .b': { '& > &': { color: 'red' } } };
        expect(computeChain([sheet], [{ classes: ['a'] }, { classes: ['b'] }]).color).toEqual(red);
    });

    test('Regression_2026_12_9 (T1): one invalid selector invalidates its whole selector list', () => {
        const sheet = { 'Button, [unsupported]': { color: 'red' } };
        expect(computeChain([sheet], [{ type: 'Button' }]).color).toEqual(black);
    });

    test('Regression_2026_12_10 (T10): invalid substitutions unset instead of revealing earlier declarations', () => {
        const sheet = { Button: { width: 25, color: 'blue', border: '1px solid red' } };
        const style = computeChain([sheet], [{ type: 'Button', style: {
            '--bad': 'notavalidvalue', width: 'var(--bad)', color: 'var(--bad)', border: 'var(--bad)',
        } }]);
        expect(style).toMatchObject({ width: 'auto', color: black, borderTopStyle: 'none', borderTopWidth: 0 });
        expect(computeChain([sheet], [{ type: 'Button', style: { width: 'notavalidvalue', color: 'notacolor' } }]))
            .toMatchObject({ width: 25, color: blue });
    });

    test('Regression_2026_12_11 (T10): empty shorthands are skipped and negative math results clamp to zero', () => {
        const sheet = { Button: { border: '2px solid red', flexFlow: 'row wrap', textDecoration: 'underline' } };
        expect(computeChain([sheet], [{ type: 'Button', style: { border: '', flexFlow: '', textDecoration: '' } }]))
            .toMatchObject({ borderTopStyle: 'solid', borderTopWidth: 2, flexDirection: 'row', flexWrap: 'wrap',
                             textDecorationLine: 'underline' });
        expect(computeOne({ width: 'min(-10px, -20px)', padding: 'max(-5%, -10%)' }))
            .toMatchObject({ width: 0, paddingTop: '0%' });
    });

    test('Regression_2026_12_12 (T7): every variable in overlapping dependency cycles becomes invalid', () => {
        const style = computeOne({
            '--a': 'var(--b, red) var(--c, red)', '--b': 'var(--a, red)', '--c': 'var(--b, red)',
        });
        for (const name of ['--a', '--b', '--c'])
            expect(style[name]).toBeUndefined();
    });
});

describe('T81 addStyleRewrites', () => {
    test('rewrites unsupported CSS in style sheets, node styles and nested rules', () => {
        const warnings: string[] = [], options = { onWarning: (w: string) => warnings.push(w) };
        addStyleRewrites({
            background: value => ({ backgroundColor: value }),
            paddingInline: value => ({ paddingLeft: value, paddingRight: value, paddingTop: undefined }),
            display: value => value === 'inline-block' ? { display: 'block', alignSelf: 'flex-start' } : undefined,
        });
        const sheet: StyleSheet = JSON.parse('{ "Button": { "&:hover": { "background": "red" }, "paddingInline": 5 } }');
        expect(computeChain([sheet], [{ type: 'Button', states: hover, style: { display: 'inline-block' } }], options))
            .toMatchObject({ backgroundColor: red, paddingLeft: 5, paddingRight: 5, display: 'block',
                             alignSelf: 'flex-start' });
        expect(computeOne(JSON.parse('{ "--c": "blue", "background": "var(--c)" }'), options).backgroundColor).toBe(blue);
        expect(computeOne({ display: 'grid' }, options).display).toBe('grid');
        expect(warnings).toEqual([]);
        computeOne({ display: 'inline-flex' }, options);
        expect(warnings).toEqual([expect.stringMatching(/inline-flex/)]);
    });

    test('a later rewrite of a property leaves the values that it ignores to the earlier one', () => {
        addStyleRewrites({ float: value => value === 'left' ? { alignSelf: 'flex-start' } : undefined });
        addStyleRewrites({ float: value => value === 'right' ? { alignSelf: 'flex-end' } : undefined });
        const getAlignSelf = (float: string) => computeOne(JSON.parse(JSON.stringify({ float }))).alignSelf;
        expect(['left', 'right', 'none'].map(getAlignSelf)).toEqual(['flex-start', 'flex-end', 'auto']);
    });

    test('a rewritten declaration keeps its place in the cascade', () => {
        addStyleRewrites({ background: value => ({ backgroundColor: value }) });
        expect(computeOne(JSON.parse('{ "backgroundColor": "red", "background": "blue" }')).backgroundColor).toBe(blue);
        expect(computeOne(JSON.parse('{ "background": "blue", "backgroundColor": "red" }')).backgroundColor).toBe(red);
    });
});

/** Computes the style of the last node in a chain of nodes, each the parent of the next. */
function computeChain(sheets: StyleSheet[], chain: Omit<StyledNode, 'parent'>[],
                      options?: StyleEngineOptions): ComputedStyle {
    return new StyleEngine(sheets, options).computeStyle(makeChain(chain));
}

function computeOne(style: StyleProperties, options?: StyleEngineOptions): ComputedStyle {
    return computeChain([], [{ style }], options);
}

function makeChain(chain: Omit<StyledNode, 'parent'>[]): StyledNode {
    return chain.reduce<StyledNode | undefined>((parent, node) => ({ ...node, parent }), undefined)!;
}
