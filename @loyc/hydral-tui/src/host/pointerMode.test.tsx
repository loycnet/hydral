// @vitest-environment node
import type { Direction } from '@loyc/hydral';
import type { ElementKeyEvent, ElementPointerEvent, ElementWheelEvent } from '@loyc/hydral/react';
import { afterEach, describe, expect, test } from 'vitest';

import { Attr } from '../cells/buffer.js';
import { Box, Text } from './components.js';
import type { HostProps } from './nodes.js';
import type { PointerControl, PointerModeOptions } from './pointerMode.js';
import type { TuiApp, TuiFrame } from './session.js';
import { renderForTest } from './testing.js';

const apps: TuiApp[] = [];

afterEach(() => {
    for (const app of apps.splice(0))
        app.exit();
});

/** A stop of pointer mode `width` cells wide on row `y` from column `x`, which logs its pointer
 *  events as "name.event:pointerType", with " shift" if the Shift key is held. */
function Stop(p: HostProps & { name: string; log: string[]; x: number; y: number; width?: number }) {
    const { name, log, x, y, width, ...props } = p;
    const record = (event: string) => (e: ElementPointerEvent) =>
        log.push(`${name}.${event}:${e.pointerType}${e.shiftKey ? ' shift' : ''}`);
    return <Box pointerTarget onClick={record('click')} onPointerDown={record('down')} onPointerUp={record('up')}
                onContextMenu={record('menu')} onKeyDown={(e: ElementKeyEvent) => log.push(`${name}.key ${e.key}`)}
                style={{ position: 'absolute', left: x * 10, top: y * 20, width: (width ?? 2) * 10, height: 20 }}
                {...props}>
        <Text>{name}</Text>
    </Box>;
}

/** Renders stops on a 60×20 screen, whose center (where the pointer starts if nothing has the
 *  focus) is the top left corner of cell (30, 10), in a box that logs the wheel and that arrows
 *  scroll (it has `scrollTop`) when they find no stop. */
async function renderStops(children: React.ReactNode, log: string[], options: Partial<PointerModeOptions> = {}) {
    let frame: TuiFrame | undefined;
    let control: PointerControl | undefined;
    const t = await renderForTest(
        <Box style={{ width: 600, height: 400 }} scrollTop={0}
             onWheel={(e: ElementWheelEvent) => log.push(`wheel ${e.deltaX},${e.deltaY}`)}>
            {children}
        </Box>,
        { onFrame: f => frame = f, pointerMode: { ...options, onKey: (e, pointer) => {
            control = pointer;
            return options.onKey?.(e, pointer) ?? false;
        } } });
    apps.push(t.app);
    return {
        ...t,
        /** The cell that shows the pointer (in reverse video), if one does. */
        pointerCell() {
            t.lines();
            const buffer = frame!.buffer;
            for (let y = 1; y < buffer.height; y++) {
                for (let x = 0; x < buffer.width; x++) {
                    if (buffer.get(x, y)!.attrs & Attr.Inverse)
                        return [x, y];
                }
            }
            return undefined;
        },
        isInverse(x: number, y: number) {
            t.lines();
            return !!(frame!.buffer.get(x, y)!.attrs & Attr.Inverse);
        },
        /** Where the terminal's cursor is (the focused text field's caret), if it is shown. */
        get caret() {
            t.lines();
            return frame!.caret;
        },
        get pointer() {
            return [control!.x, control!.y];
        },
        /** Pointer mode's `PointerControl`, once a key has gone to it after F8. */
        get control() {
            return control!;
        },
    };
}

/** A box `width` cells wide on row `y` from column `x`. */
function at(x: number, y: number, width = 2, height = 1) {
    return { position: 'absolute', left: x * 10, top: y * 20, width: width * 10, height: height * 20 } as const;
}

/** Lists the stops that the pointer visits, as their `id`s, while it jumps in `direction` from a
 *  point until no stop is left in view. */
function visitStops(control: PointerControl, direction: Direction, x: number, y: number): string[] {
    const ids: string[] = [];
    control.moveTo(x, y);
    for (let stop = control.findStop(direction); stop && !stop.scroller; stop = control.findStop(direction)) {
        ids.push(String(stop.node.props.id));
        control.moveTo(stop.x, stop.y);
    }
    return ids;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe('T102 pointer mode', () => {
    test('F8 shows the pointer at the focused node\'s center and "Esc/F1" at the top right; Escape leaves',
         async () => {
        const log: string[] = [];
        const t = await renderStops(<Stop name="a" log={log} x={10} y={5} width={4} tabIndex={0} autoFocus/>, log);
        expect(t.pointerCell()).toBeUndefined();
        await t.press('F8');
        expect(t.pointerCell()).toEqual([12, 5]);
        expect(t.lines()[0]).toMatch(/ Esc\/F1$/);
        await t.press('Escape');
        expect([t.pointerCell(), t.lines()[0]]).toEqual([undefined, '']);
        expect(log).toEqual(['a.key F8']);
    });

    test('arrows jump to the nearest stop with a part in their 90° cone, measuring to its nearest point, the '
         + 'smaller of two as near, but first to stops in line with the one that the pointer is on; Enter and '
         + 'Space click and the Menu key right-clicks at the pointer, as no pointing device would', async () => {
        const log: string[] = [];
        const t = await renderStops(<>
            <Stop name="big" log={log} x={10} y={9} width={10}/>
            <Stop name="small" log={log} x={18} y={10}/>
            <Stop name="right" log={log} x={40} y={10}/>
            <Stop name="below" log={log} x={35} y={14}/>
        </>, log);
        await t.press('F8');
        expect(t.pointerCell()).toEqual([30, 10]);
        // The pointer keeps its row on a stop that it crosses, and else goes to the stop's center
        await t.press('ArrowLeft', 'Enter');
        expect(t.pointer).toEqual([190, 200]);
        expect(log).toEqual(['small.down:', 'small.up:', 'small.click:']);
        log.length = 0;
        await t.press('ArrowRight', 'ContextMenu');
        expect(t.pointer).toEqual([410, 200]);
        expect(log).toEqual(['right.down:', 'right.menu:', 'right.up:']);
        log.length = 0;
        await t.press('ArrowDown', 'Space');
        expect(t.pointer).toEqual([360, 290]);
        expect(log).toEqual(['below.down:', 'below.up:', 'below.click:']);
    });

    test('Shift+arrows move one cell; with no stop in the cone, arrows scroll what the pointer is on (a node '
         + 'with scrollTop) one row or column, and the wheel keys turn the wheel three', async () => {
        const log: string[] = [];
        const t = await renderStops(null, log);
        await t.press('F8', 'Shift+ArrowRight', 'Shift+ArrowDown');
        expect(t.pointerCell()).toEqual([31, 11]);
        await t.press('ArrowUp', 'ArrowLeft', '-', '=');
        await t.type('+');
        await t.press('[', ']');
        expect(log).toEqual(['wheel 0,-20', 'wheel -10,0', 'wheel 0,-60', 'wheel 0,60', 'wheel 0,60', 'wheel -30,0',
                             'wheel 30,0']);
    });

    test('hover starts after the pointer rests 0.3 s on a stop that only hovers, 1 s on one that clicks', async () => {
        const log: string[] = [];
        const hover = (name: string) => ({
            onPointerEnter: (e: ElementPointerEvent) => log.push(`${name}.enter:${e.pointerType}:${e.pointerId}`),
            onPointerLeave: (e: ElementPointerEvent) => log.push(`${name}.leave:${e.pointerType}`),
        });
        const t = await renderStops(<>
            <Box pointerTarget style={{ position: 'absolute', left: 400, top: 200, width: 20, height: 20 }}
                 {...hover('h')}/>
            <Stop name="c" log={log} x={10} y={10} {...hover('c')}/>
        </>, log);
        await t.press('F8', 'ArrowRight');
        await wait(150);
        expect(log).toEqual([]);
        await wait(250);
        expect(log).toEqual(['h.enter::-1']);
        await t.press('ArrowLeft');
        await wait(400);
        expect(log).toEqual(['h.enter::-1', 'h.leave:']);
        await wait(700);
        expect(log).toEqual(['h.enter::-1', 'h.leave:', 'c.enter::-1']);
    });

    test('Alt+arrows start a sticky drag (Alt+Shift with shiftKey), which Space ends; Escape during a drag goes to '
         + 'the app, then releases the button', async () => {
        const log: string[] = [];
        const t = await renderStops(<>
            <Stop name="a" log={log} x={10} y={10} tabIndex={0} autoFocus/>
            <Stop name="b" log={log} x={40} y={10} tabIndex={0} onPointerMove={() => log.push('b.move')}/>
        </>, log);
        await t.press('F8');
        log.length = 0;
        await t.press('Alt+Shift+ArrowRight', 'Space');
        expect(log).toEqual(['a.down: shift', 'b.move', 'b.up: shift']);
        log.length = 0;
        await t.press('Alt+ArrowLeft', 'Escape');
        expect(log).toEqual(['b.down:', 'b.key Escape', 'a.up:']);
        expect(t.lines()[0]).toMatch(/Esc\/F1$/);
    });

    test('Shift+F10 right-clicks at the pointer, and so does Shift+Enter where the terminal tells it apart from '
         + 'Enter (the kitty keyboard protocol), which F1 then lists', async () => {
        const log: string[] = [];
        const t = await renderStops(<Stop name="a" log={log} x={10} y={10}/>, log);
        await t.press('F8', 'ArrowLeft', 'Shift+F10');
        expect(log).toEqual(['a.down:', 'a.menu:', 'a.up:']);
        await t.press('F1');
        expect(t.screen()).toContain('│Shift+F10, Menu: right-click');
        await t.press('x');
        log.length = 0;
        await t.type('\x1b[?3u'); // the terminal's kitty keyboard flags
        await t.type('\x1b[13;2u\x1b[13;2:3u'); // Shift+Enter, pressed and released
        expect(log).toEqual(['a.down:', 'a.menu:', 'a.up:']);
        await t.press('F1');
        expect(t.screen()).toContain('│Shift+F10, Menu, Shift+Enter: right-click');
    });

    test('where the terminal reports key releases, holding a click key while pressing arrows drags', async () => {
        const log: string[] = [];
        const t = await renderStops(<>
            <Stop name="a" log={log} x={10} y={10} tabIndex={0} autoFocus/>
            <Stop name="b" log={log} x={40} y={10} onPointerMove={() => log.push('b.move')}/>
        </>, log);
        await t.type('\x1b[?3u'); // the terminal's kitty keyboard flags: 3 includes releases
        await t.press('F8');
        log.length = 0;
        await t.type('\x1b[13u');
        expect(log).toEqual(['a.down:']);
        await t.type('\x1b[13;1:2u'); // a repeat
        await t.press('ArrowRight');
        await t.type('\x1b[13;1:3u');
        expect(log).toEqual(['a.down:', 'b.move', 'b.up:']);
    });

    test('Regression_2026_12_pointer_mode_keeps_repeated_arrows_and_wheel_keys', async () => {
        const log: string[] = [];
        const t = await renderStops(<Stop name="a" log={log} x={10} y={10} tabIndex={0} autoFocus/>, log);
        await t.press('F8');
        log.length = 0;
        await t.type('\x1b[1;2:2C'); // Shift+Right repeat in the kitty keyboard protocol
        expect(t.pointerCell()).toEqual([12, 10]);
        await t.type('\x1b[45;1:2u'); // hyphen repeat
        expect(log).toEqual(['wheel 0,-60']);
    });

    test('Regression_2026_12_pointer_mode_exit_removes_open_help', async () => {
        let control: PointerControl | undefined;
        const t = await renderStops(null, [], { onKey: (_, pointer) => {
            control = pointer;
            return false;
        } });
        await t.press('F8', 'F1');
        expect(t.screen()).toContain('pointer mode');
        control!.exit();
        expect(t.screen()).not.toContain('pointer mode');
        expect(t.pointerCell()).toBeUndefined();
    });

    test('Regression_2026_12_pointer_mode_printableCharsExit_includes_emoji', async () => {
        const t = await renderStops(null, [], { printableCharsExit: true });
        await t.press('F8');
        await t.type('😀');
        expect(t.pointerCell()).toBeUndefined();
    });

    test('Regression_2026_12_pointer_mode_keeps_the_pointer_visible_after_resize', async () => {
        const t = await renderStops(null, []);
        await t.press('F8');
        t.app.resize(10, 4);
        await t.settle();
        expect(t.pointerCell()).toEqual([9, 3]);
    });

    test('other keys go to the focused node and the mode stays, but keys of pointer mode act in it; with '
         + 'printableCharsExit, a printable key leaves the mode first', async () => {
        for (const printableCharsExit of [false, true]) {
            const log: string[] = [];
            const t = await renderStops(<Stop name="a" log={log} x={10} y={10} tabIndex={0} autoFocus/>, log,
                                        { printableCharsExit });
            await t.press('F8', 'x', '-');
            expect(log).toEqual(['a.key F8', 'a.key x', printableCharsExit ? 'a.key -' : 'wheel 0,-60']);
            expect(t.pointerCell()).toEqual(printableCharsExit ? undefined : [11, 10]);
        }
    });

    test('F1 shows what pointer mode is and its keys, until any key', async () => {
        const log: string[] = [];
        const t = await renderStops(null, log);
        await t.press('F8', 'F1');
        expect(t.lines().slice(3, 5)).toEqual([' ┌─────────────────────────────────────────────────────────┐',
                                               ' │F8 took you to pointer mode, which simulates a mouse with│']);
        expect(t.screen()).toContain('│F8, Esc: leave pointer mode');
        await t.press('x');
        expect(t.screen()).not.toContain('pointer mode');
        expect(t.lines()[0]).toMatch(/Esc\/F1$/);
    });

    test('focusable nodes are stops, as are those with pointerTarget; of a stop and one inside it with about the '
         + 'same area, only the outer one counts; pointerTarget={false} removes a node and the focusable ones in it',
         async () => {
        const t = await renderStops(<>
            <Box id="outer" pointerTarget onClick={() => {}} style={at(10, 5, 6, 3)}>
                <Box id="inner" tabIndex={0} style={at(1, 1, 4)}/>
            </Box>
            <Box id="focusable" tabIndex={0} style={at(20, 6)}/>
            <Box id="roving" tabIndex={-1} style={at(25, 6)}/>
            <Box id="disabled" tabIndex={0} aria-disabled style={at(30, 6)}/>
            <Box id="removed" pointerTarget={false} style={at(35, 5, 10, 3)}>
                <Box id="removedInner" tabIndex={0} style={at(1, 1)}/>
                <Box id="kept" pointerTarget style={at(6, 1)}/>
            </Box>
            <Box id="wide" tabIndex={0} style={at(10, 9, 20)}>
                <Box id="nested" tabIndex={0} style={at(2, 0)}/>
            </Box>
        </>, []);
        await t.press('F8', 'x');
        expect(visitStops(t.control, 'right', 0, 130)).toEqual(['outer', 'focusable', 'roving', 'kept']);
        expect(visitStops(t.control, 'down', 125, 0)).toEqual(['outer', 'nested']);
    });

    test('of two stops as near, the one nearer the pointer\'s column wins; the pointer keeps its column on a stop '
         + 'that it crosses, even one whose center is outside the cone', async () => {
        const t = await renderStops(<>
            <Box id="wide" tabIndex={0} style={at(20, 7, 40)}/>
            <Box id="left" tabIndex={0} style={at(10, 7, 9)}/>
            <Box id="small" tabIndex={0} style={at(30, 9)}/>
        </>, []);
        await t.press('F8', 'x');
        t.control.moveTo(305, 110);
        expect(t.control.findStop('down')).toMatchObject({ x: 305, y: 150 });
        expect(visitStops(t.control, 'down', 305, 110)).toEqual(['wide', 'small']);
        expect(t.pointer).toEqual([305, 190]);
    });

    test('Regression_2026_12_pointer_mode_keeps_a_child_larger_than_its_pointerTarget_parent', async () => {
        const t = await renderStops(
            <Box id="outer" pointerTarget style={at(10, 5)}>
                <Box id="larger" tabIndex={0} style={at(0, 0, 10)}/>
            </Box>, []);
        await t.press('F8', 'x');
        t.control.moveTo(180, 50);
        expect(t.control.findStop('down')?.node.props.id).toBe('larger');
    });

    test('from a stop, the cone starts at its edge: a narrow stop beside the pointer\'s column, under the stop, '
         + 'wins over one straight below but further', async () => {
        const t = await renderStops(<>
            <Box id="field" tabIndex={0} style={at(10, 5, 30)}/>
            <Box id="checkBox" tabIndex={0} style={at(10, 7, 3)}/>
            <Box id="next" tabIndex={0} style={at(10, 9, 30)}/>
        </>, []);
        await t.press('F8', 'x');
        expect(visitStops(t.control, 'down', 305, 110)).toEqual(['checkBox', 'next']);
        expect(visitStops(t.control, 'up', 305, 190)).toEqual(['checkBox', 'field']);
    });

    test('F8 puts the pointer on the focused text field\'s caret, and the terminal\'s cursor hides while the pointer '
         + 'is on it', async () => {
        const t = await renderStops(<Box tabIndex={0} autoFocus caret={{ x: 3, y: 0 }} style={at(10, 5, 10)}/>, []);
        expect(t.caret).toEqual({ x: 13, y: 5 });
        await t.press('F8');
        expect([t.pointerCell(), t.caret]).toEqual([[13, 5], undefined]);
        await t.press('Shift+ArrowRight');
        expect([t.pointerCell(), t.caret]).toEqual([[14, 5], { x: 13, y: 5 }]);
    });

    test('Regression_2026_12_pointer_mode_shows_on_wide_characters_and_under_the_indicator', async () => {
        const t = await renderStops(<Box style={at(10, 5)}><Text>界</Text></Box>, []);
        await t.press('F8', 'x');
        t.control.moveTo(115, 110);
        expect([t.isInverse(10, 5), t.pointerCell()]).toEqual([true, [10, 5]]);
        t.control.moveTo(595, 10);
        expect(t.lines()[0]).toMatch(/Esc\/F1$/);
        expect([t.isInverse(58, 0), t.isInverse(59, 0)]).toEqual([true, false]);
    });

    test('Regression_2026_12_pointer_mode_hides_the_caret_on_the_painted_half_of_a_wide_character',
         async () => {
        const t = await renderStops(
            <Box tabIndex={0} autoFocus caret={{ x: 0, y: 0 }} style={at(10, 5)}><Text>界</Text></Box>, []);
        await t.press('F8', 'Shift+ArrowRight');
        expect([t.isInverse(10, 5), t.caret]).toEqual([true, undefined]);
    });

    test('Regression_2026_12_pointer_mode_skips_stops_scrolled_out_of_view_behind_a_modal', async () => {
        const t = await renderStops(<>
            <Box id="behind" tabIndex={0} style={at(10, 25)}/>
            <Box layer="modal" style={at(0, 0, 60, 20)}>
                <Box id="a" tabIndex={0} style={at(10, 5)}/>
                <Box id="b" tabIndex={0} style={at(20, 15)}/>
            </Box>
        </>, []);
        await t.press('F8', 'x');
        expect(visitStops(t.control, 'down', 105, 110)).toEqual(['b']);
    });

    test('onKey runs first and drives the pointer through PointerControl', async () => {
        const log: string[] = [];
        const t = await renderStops(<Stop name="a" log={log} x={10} y={10} tabIndex={0} autoFocus/>, log, {
            onKey: (e, pointer) => {
                if (e.key !== 'h')
                    return false;
                pointer.moveBy(-10, 0);
                return true;
            },
        });
        await t.press('F8', 'h', 'h');
        expect([t.pointer, t.pointerCell(), log]).toEqual([[90, 210], [9, 10], ['a.key F8']]);
    });
});
