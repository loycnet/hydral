// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { Box, Text } from './components.js';
import type { HostStyle } from './nodes.js';
import { renderForTest } from './testing.js';

const line = '#5d6573';

describe('T102 a popup over lines of the page', () => {
    // The page has a frame, and a line down its middle
    const show = async (popup: HostStyle, layer: 'popup' | 'modal' = 'popup') => {
        const t = await renderForTest(<Box>
            <Box style={{ ...at(0, 0, 9, 5), ...border(line) }}/>
            <Box style={{ ...at(4, 1, 1, 3), borderLeftWidth: 1, borderLeftStyle: 'solid', borderLeftColor: line }}/>
            <Box layer={layer} style={{ backgroundColor: '#262b35', ...popup }}><Text>x</Text></Box>
        </Box>, { columns: 12, rows: 5, background: '#102030' });
        t.app.exit();
        return t.screen().split('\n');
    };

    test('its border joins the parts of the lines that are outside it, not those it hides', async () => {
        expect(await show({ ...at(2, 1, 5, 3), ...border(line) })).toEqual([
            '┌───────┐',
            '│ ┌─┴─┐ │',
            '│ │x  │ │',
            '│ └─┬─┘ │',
            '└───────┘',
        ]);
    });

    test('its border joins lines that it runs along', async () => {
        expect(await show({ ...at(6, 0, 5, 3), ...border(line) })).toEqual([
            '┌─────┬───┐',
            '│   │ │x  │',
            '│   │ └─┬─┘',
            '│   │   │',
            '└───────┘',
        ]);
    });

    test('its border joins lines of a similar color only', async () => {
        const at1 = at(2, 1, 5, 3);
        expect((await show({ ...at1, ...border('#666e7c') }))[1]).toBe('│ ┌─┴─┐ │');
        expect((await show({ ...at1, ...border('#4aa3ff') }))[1]).toBe('│ ┌───┐ │');
        // A dialog's backdrop darkens the page
        expect((await show({ ...at1, ...border(line) }, 'modal'))[1]).toBe('│ ┌───┐ │');
    });

    test('a popup two rows high hides the lines between its borders', async () => {
        // (The text, which has no row of its own, lands on the border)
        expect((await show({ ...at(2, 1, 5, 2), ...border(line) })).slice(1, 3)).toEqual(['│ ┌─┴─┐ │', '│ └x┬─┘ │']);
    });

    test('at a corner, a line joins if either border has a similar color', async () => {
        const popup = { ...at(0, 1, 5, 2), ...border(line), borderTopColor: '#f00' };
        expect((await show(popup)).slice(1, 3)).toEqual(['├───┤   │', '├x──┤   │']);
    });

    test('a translucent border is compared in the color that it has on the popup', async () => {
        const popup = { ...at(2, 1, 5, 3), ...border('#5d657380'), backgroundColor: '#fff' };
        expect((await show(popup))[1]).toBe('│ ┌───┐ │');
        // On white, this is #666666
        expect((await show({ ...popup, ...border('#00000099') }))[1]).toBe('│ ┌─┴─┐ │');
    });

    test('lines do not show in an invisible border', async () => {
        expect((await show({ ...at(2, 1, 5, 3), ...border('transparent') }))[1]).toBe('│ x     │');
        expect((await show({ ...at(2, 1, 5, 3), ...border(line), borderTopStyle: 'tight' }))[1]).toBe('│ │▁▁▁│ │');
    });

    test('lines show through a translucent popup, which joins them on both sides', async () => {
        expect((await show({ ...at(2, 1, 5, 3), ...border(line), backgroundColor: '#262b3580' })).slice(1, 4))
            .toEqual(['│ ┌─┼─┐ │', '│ │x│ │ │', '│ └─┼─┘ │']);
    });
});

function border(color: string): HostStyle {
    return Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap(side =>
        [[`border${side}Width`, 1], [`border${side}Style`, 'solid'], [`border${side}Color`, color]]));
}

/** Places a box at a cell of its parent or of the screen, with a size in cells. */
function at(x: number, y: number, width: number, height: number): HostStyle {
    return { position: 'absolute', left: x * 10, top: y * 20, width: width * 10, height: height * 20 };
}
