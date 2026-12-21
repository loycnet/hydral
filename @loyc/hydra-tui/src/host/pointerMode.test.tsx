// @vitest-environment node
import type { WidgetKeyEvent, WidgetPointerEvent, WidgetWheelEvent } from '@loyc/hydra/react';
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
    const record = (event: string) => (e: WidgetPointerEvent) =>
        log.push(`${name}.${event}:${e.pointerType}${e.shiftKey ? ' shift' : ''}`);
    return <Box pointerTarget onClick={record('click')} onPointerDown={record('down')} onPointerUp={record('up')}
                onContextMenu={record('menu')} onKeyDown={(e: WidgetKeyEvent) => log.push(`${name}.key ${e.key}`)}
                style={{ position: 'absolute', left: x * 10, top: y * 20, width: (width ?? 2) * 10, height: 20 }}
                {...props}>
        <Text>{name}</Text>
    </Box>;
}

/** Renders stops on a 60×20 screen, whose center (where the pointer starts if nothing has the
 *  focus) is the top left corner of cell (30, 10). */
async function renderStops(children: React.ReactNode, log: string[], options: Partial<PointerModeOptions> = {}) {
    let frame: TuiFrame | undefined;
    let control: PointerControl | undefined;
    const t = await renderForTest(
        <Box style={{ width: 600, height: 400 }}
             onWheel={(e: WidgetWheelEvent) => log.push(`wheel ${e.deltaX},${e.deltaY}`)}>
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
        get pointer() {
            return [control!.x, control!.y];
        },
    };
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

    test('arrows jump to the nearest stop in their 90° cone, the smaller of two as near; Enter and Space click '
         + 'and the Menu key right-clicks at the pointer, as no pointing device would', async () => {
        const log: string[] = [];
        const t = await renderStops(<>
            <Stop name="big" log={log} x={10} y={9} width={10}/>
            <Stop name="small" log={log} x={14} y={10}/>
            <Stop name="right" log={log} x={40} y={10}/>
            <Stop name="below" log={log} x={35} y={14}/>
        </>, log);
        await t.press('F8');
        expect(t.pointerCell()).toEqual([30, 10]);
        await t.press('ArrowLeft', 'Enter');
        expect(t.pointer).toEqual([150, 210]);
        expect(log).toEqual(['small.down:', 'small.up:', 'small.click:']);
        log.length = 0;
        await t.press('ArrowRight', 'ContextMenu');
        expect(t.pointer).toEqual([360, 290]);
        expect(log).toEqual(['below.down:', 'below.menu:', 'below.up:']);
        log.length = 0;
        await t.press('ArrowUp', 'Space');
        expect(t.pointer).toEqual([410, 210]);
        expect(log).toEqual(['right.down:', 'right.up:', 'right.click:']);
    });

    test('Shift+arrows move one cell; with no stop in the cone, arrows scroll one row or column, and the '
         + 'wheel keys three', async () => {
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
            onPointerEnter: (e: WidgetPointerEvent) => log.push(`${name}.enter:${e.pointerType}:${e.pointerId}`),
            onPointerLeave: (e: WidgetPointerEvent) => log.push(`${name}.leave:${e.pointerType}`),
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
