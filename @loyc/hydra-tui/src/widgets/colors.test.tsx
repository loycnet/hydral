// @vitest-environment node
import '@loyc/hydra/react/colorSelect';

import { holdValue } from '@loyc/hydra';
import { c, e, initUi } from '@loyc/hydra/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { renderForTest, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

// The plain ColorSelect and ColorChoice (imported above, as an app would) in the terminal head,
// whose own ColorWheel and ColorBar are made of cells

const terminals: TestTerminal[] = [];
beforeAll(() => initUi({ heads: tuiHead, language: 'en-US' }));
afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});

describe('T101 plain color editors in the terminal', () => {
    test('a ColorSelect opens a ColorChoice whose wheel is bars of hue and saturation, made of cells', async () => {
        const color = holdValue('#ff0000');
        const t = await renderInColumn(<e.ColorSelect label="Color" value={color} noneLabel="Default" noneValue=""
                                                     allowTransparent/>);
        expect(t.screen()).toBe('Color         #ff0000                 ▾');
        await t.press('Tab', 'Tab', 'Enter');
        // The bars of hue, saturation, lightness and opacity, then two rows of preset colors
        expect(t.lines().slice(1, 13)).toEqual([
            '                            ┌────────────────────┐',
            '                            │ [ ] Default        │',
            '                            │                    │',
            '                            │ │                  │',
            '                            │                  │ │',
            '                            │          │         │',
            '                            │                  │ │',
            '                            │⡇⢸                  │', // the focused swatch
            '                            │                    │',
            '                            │ #ff0000            │',
            '                            └────────────────────┘',
            '',
        ]);
        // The first preset has the focus; the hue bar is four fields before it
        await t.press('Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'ArrowRight');
        expect([color.get(), t.lines()[0], t.lines()[4]]).toEqual(['#ff1500', 'Color         #ff1500                 ▾',
                                                                   '                            │ ◆                  │']);
    });

    test('clicking a cell of a bar or a preset stores its color; Enter in the text box stores a code', async () => {
        const color = holdValue(0xff0000);
        const t = await renderInColumn(<e.ColorChoice label="Color" value={color} presets={[['#123456']]}/>);
        // The bars of hue, saturation and lightness, from column 11 to 39, a row of presets, and a
        // text box
        expect(t.screen()).toBe([
            'Color      │',
            '                                       │',
            '                         │',
            '',
            '            #ff0000',
        ].join('\n'));
        await t.click(25, 0);
        expect([color.get(), t.lines()[0]]).toEqual([0x00ffff, 'Color' + ' '.repeat(20) + '◆']);
        await t.click(11, 3);
        expect(color.get()).toBe(0x123456);
        await t.click(15, 4);
        await t.press('Ctrl+A');
        await t.type('#abc');
        await t.press('Enter');
        expect(color.get()).toBe(0xaabbcc);
    });
});

/** Renders `content` in a column 40 cells wide, with labels 10 cells wide, in a terminal that exits
 *  after the test. */
async function renderInColumn(content: ReactNode) {
    const terminal = await renderForTest(
        <c.FlexCol style={{ width: 400, '--h-label-width': '100px' }}>{content}</c.FlexCol>, { columns: 50, rows: 20 });
    terminals.push(terminal);
    return terminal;
}
