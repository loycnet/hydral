// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { defaultColor } from '../ansi/colors.js';
import { CellBuffer, type Rect } from '../cells/buffer.js';
import { HostNode, type HostStyle } from './nodes.js';
import { paintTree } from './paint.js';

const screen: Rect = { x: 0, y: 0, width: 8, height: 6 };
const outline: HostStyle = { outlineWidth: 1, outlineStyle: 'solid', outlineColor: 'white' };

describe('outline painting', () => {
    test.each([
        [{ x: -1, y: 1, width: 3, height: 2 }, ['', '  │', '  │', '', '', '']],
        [{ x: 8, y: 2, width: 1, height: 1 }, ['', '', '       │', '', '', '']],
    ] as const)('Regression_2026_12_10: an off-screen box %j keeps the sides with room', (box, expected) => {
        const buffer = new CellBuffer(screen.width, screen.height);
        paintTree(makeBox(box), buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(expected);
    });

    test('clips sides and corners independently', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        paintTree(makeBox({ x: 2, y: 2, width: 2, height: 2 }), buffer,
                  { x: 2, y: 1, width: 6, height: 5 }, defaultColor);
        expect(buffer.toLines()).toEqual(['', '  ──┐', '    │', '    │', '  ──┘', '']);
    });

    test('a one-cell box has four sides and four corners', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        paintTree(makeBox({ x: 2, y: 2, width: 1, height: 1 }), buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(['', ' ┌─┐', ' │ │', ' └─┘', '', '']);
    });

    test.each([
        [20, { x: 3, y: 2, width: 2, height: 2 },
         ['┌──────┐', '│      │', '│      │', '│      │', '│      │', '└──────┘']],
        [-20, { x: 3, y: 2, width: 4, height: 3 },
         ['', '', '    ┌┐', '    ││', '    └┘', '']],
    ] as const)('offset %i rounds separately for rows and columns', (offset, box, expected) => {
        const buffer = new CellBuffer(screen.width, screen.height);
        paintTree(makeBox(box, { ...outline, outlineOffset: offset }), buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(expected);
    });

    test('a different background suppresses its side, and occupied corners keep their text', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        buffer.fill({ x: 1, y: 2, width: 1, height: 2 }, 0x123456, screen);
        buffer.writeText(4, 1, 'x', { fg: defaultColor, attrs: 0 }, screen);
        paintTree(makeBox({ x: 2, y: 2, width: 2, height: 2 }), buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(['', '  ──x', '    │', '    │', '  ──┘', '']);
        expect(buffer.get(1, 2)?.bg).toBe(0x123456);
    });

    test('later siblings paint over an earlier tight outline', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        const root = makeBox(screen, {});
        root.children.push(makeBox({ x: 2, y: 2, width: 2, height: 1 }, { ...outline, outlineStyle: 'tight' }),
                           makeBox({ x: 1, y: 1, width: 4, height: 1 }, { backgroundColor: '#f00' }));
        paintTree(root, buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(['', '', ' ▕  ▏', '  ▔▔', '', '']);
    });

    test('tight sides stop before perpendicular box-drawing sides', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        const node = makeBox({ x: 0, y: 0, width: 4, height: 3 }, {
            borderTopWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1, borderRightWidth: 1,
            borderTopStyle: 'tight', borderBottomStyle: 'tight', borderLeftStyle: 'solid', borderRightStyle: 'solid',
        });
        node.cells = { borderTopWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1, borderRightWidth: 1 };
        paintTree(node, buffer, screen, defaultColor);
        expect(buffer.toLines()).toEqual(['│▁▁│', '│  │', '│▔▔│', '', '', '']);
    });

    test('Regression_2026_12_11: a zero-height box does not decorate neighboring rows', () => {
        const buffer = new CellBuffer(screen.width, screen.height);
        paintTree(makeBox({ x: 2, y: 2, width: 2, height: 0 }, {
            borderTopWidth: 1, borderTopStyle: 'solid', borderBottomWidth: 1, borderBottomStyle: 'solid',
        }), buffer, screen, defaultColor);
        expect(buffer.cells.every(cell => cell.attrs === 0)).toBe(true);
    });
});

/** Makes a laid-out box without involving the quantizer. */
function makeBox(rect: Rect, style: HostStyle = outline): HostNode {
    return Object.assign(new HostNode('box', { style }), rect);
}
