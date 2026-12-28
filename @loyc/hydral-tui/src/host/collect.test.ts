// @vitest-environment node
import { describe, expect, test } from 'vitest';

import type { CellBuffer, Rect } from '../cells/buffer.js';
import { DisplayList, type BorderEntry } from '../cells/displayList.js';
import { plainBackend } from '../cells/plainBackend.js';
import { collectTree } from './collect.js';
import { HostNode, type HostStyle } from './nodes.js';

const screen: Rect = { x: 0, y: 0, width: 8, height: 6 };
const outline: HostStyle = { outlineWidth: 2, outlineStyle: 'solid', outlineColor: 'white' };
const tight: HostStyle = { ...outline, outlineWidth: 2.5, outlineStyle: 'tight' };

describe('outline painting', () => {
    test.each([
        [{ x: -1, y: 1, width: 3, height: 2 }, ['', '  │', '  │', '', '', '']],
        [{ x: 8, y: 2, width: 1, height: 1 }, ['', '', '       │', '', '', '']],
    ] as const)('Regression_2026_12_10: an off-screen box %j keeps the sides with room', (box, expected) => {
        expect(drawTree(makeBox(box)).toLines()).toEqual(expected);
    });

    test('clips sides and corners independently', () => {
        const buffer = drawTree(makeBox({ x: 2, y: 2, width: 2, height: 2 }), { x: 2, y: 1, width: 6, height: 5 });
        expect(buffer.toLines()).toEqual(['', '  ──┐', '    │', '    │', '  ──┘', '']);
    });

    test('a one-cell box has four sides and four corners', () => {
        expect(drawTree(makeBox({ x: 2, y: 2, width: 1, height: 1 })).toLines())
            .toEqual(['', ' ┌─┐', ' │ │', ' └─┘', '', '']);
    });

    test.each([
        [20, { x: 3, y: 2, width: 2, height: 2 },
         ['┌──────┐', '│      │', '│      │', '│      │', '│      │', '└──────┘']],
        [-20, { x: 3, y: 2, width: 4, height: 3 },
         ['', '', '    ┌┐', '    ││', '    └┘', '']],
    ] as const)('offset %i rounds separately for rows and columns', (offset, box, expected) => {
        expect(drawTree(makeBox(box, { ...outline, outlineOffset: offset })).toLines()).toEqual(expected);
    });

    test('a different background suppresses its side, and an occupied corner stays as it is', () => {
        const buffer = drawTree(makeBox(screen, {}, [
            makeBox({ x: 1, y: 2, width: 1, height: 2 }, { backgroundColor: '#123456' }),
            makeBox({ x: 4, y: 1, width: 1, height: 1 }, { backgroundColor: '#654321' }),
            makeBox({ x: 2, y: 2, width: 2, height: 2 }),
        ]));
        expect(buffer.toLines()).toEqual(['', '  ──', '    │', '    │', '  ──┘', '']);
        expect([buffer.get(1, 2)?.bg, buffer.get(4, 1)?.bg]).toEqual([0x123456, 0x654321]);
    });

    test('later siblings paint over an earlier tight outline', () => {
        expect(drawTree(makeBox(screen, {}, [
            makeBox({ x: 2, y: 2, width: 2, height: 1 }, tight),
            makeBox({ x: 1, y: 1, width: 4, height: 1 }, { backgroundColor: '#f00' }),
        ])).toLines()).toEqual(['', '', ' ▕  ▏', '  ▔▔', '', '']);
    });

    test('an outline in a translucent box also leaves text behind the box alone', () => {
        for (const opacity of [1, 0.99]) {
            const list = new DisplayList(screen.width, screen.height);
            list.add({ kind: 'character', text: 'x', x: 10, width: 10,
                       style: { color: 0xffffff, attrs: 0, underlineColor: undefined, link: undefined } },
                     { x: 1, y: 2, width: 1, height: 1 });
            collectTree(makeBox({ x: 2, y: 2, width: 2, height: 1 }, { ...outline, opacity }), list, screen);
            expect(plainBackend.draw(list, 0).toLines()).toEqual(['', '  ──┐', ' x  │', '  ──┘', '', '']);
        }
    });

    test('of two equal tight outlines that want the column between them, the right one gets it', () => {
        expect(drawTree(makeBox(screen, {}, [
            makeBox({ x: 1, y: 1, width: 1, height: 1 }, tight), makeBox({ x: 3, y: 1, width: 1, height: 1 }, tight),
        ])).toLines()).toEqual([' ▁ ▁', '▕ ▕ ▏', ' ▔ ▔', '', '', '']);
    });

    test('a translucent tight outline leaves a border alone; an opaque one leaves a heavy line above it', () => {
        const paint = (outlineColor: string) => drawTree(makeBox(screen, {}, [
            makeBox({ x: 0, y: 0, width: 5, height: 1 }, { ...getBorder('Top', 5, 'solid') }),
            makeBox({ x: 1, y: 1, width: 3, height: 1 }, { ...tight, outlineColor }),
        ])).toLines();
        expect(paint('#ffffff80')).toEqual(['━━━━━', '▕   ▏', ' ▔▔▔', '', '', '']);
        expect(paint('#fff')).toEqual(['━━━━━', '▕   ▏', ' ▔▔▔', '', '', '']);
    });
});

describe('border painting', () => {
    test('tight sides stop before perpendicular box-drawing sides', () => {
        const node = makeBox({ x: 0, y: 0, width: 4, height: 3 }, {
            ...getBorder('Top', 2.5, 'tight'), ...getBorder('Bottom', 2.5, 'tight'),
            ...getBorder('Left', 2, 'solid'), ...getBorder('Right', 2, 'solid'),
        });
        expect(drawTree(node).toLines()).toEqual(['│▁▁│', '│  │', '│▔▔│', '', '', '']);
    });

    test('Regression_2026_12_11: a zero-height box does not decorate neighboring rows', () => {
        const buffer = drawTree(makeBox({ x: 2, y: 2, width: 2, height: 0 },
                                        { ...getBorder('Top', 2, 'solid'), ...getBorder('Bottom', 2, 'solid') }));
        expect(buffer.toLines()).toEqual(['', '', '', '', '', '']);
    });

    test('lines thinner than 3px lie in one pixel column and row of the plain backend, others in the middle', () => {
        const getRect = (width: number) => {
            const list = new DisplayList(screen.width, screen.height);
            const sides = ['Top', 'Right', 'Bottom', 'Left'].map(side => getBorder(side, width, 'solid'));
            collectTree(makeBox({ x: 1, y: 1, width: 3, height: 2 }, Object.assign({}, ...sides)), list, screen);
            return (list.get(1, 1)[0] as BorderEntry).rect;
        };
        // The lines are centered 6.25px from the left and 8.75px from the top of their cells...
        expect(getRect(1)).toEqual({ x: 15.75, y: 30.75, width: 21, height: 21 });
        expect(getRect(2)).toEqual({ x: 15.25, y: 30.25, width: 22, height: 22 });
        // ...or 5px and 10px
        expect(getRect(4)).toEqual({ x: 13, y: 28, width: 24, height: 24 });
    });
});

/** Collects a tree and draws it with the plain backend. */
function drawTree(node: HostNode, clip = screen): CellBuffer {
    const list = new DisplayList(screen.width, screen.height);
    collectTree(node, list, clip);
    return plainBackend.draw(list, 0);
}

function getBorder(side: string, width: number, style: string): HostStyle {
    return { [`border${side}Width`]: width, [`border${side}Style`]: style, [`border${side}Color`]: 'white' };
}

/** Makes a laid-out box without involving the quantizer. */
function makeBox(rect: Rect, style: HostStyle = outline, children: HostNode[] = []): HostNode {
    const cells = Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap(side =>
        style[`border${side}Width`] ? [[`border${side}Width`, 1]] : []));
    return Object.assign(new HostNode('box', { style }), rect, { cells, children });
}
