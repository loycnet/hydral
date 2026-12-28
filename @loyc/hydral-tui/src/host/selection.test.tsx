// @vitest-environment node
import type { HeadClipboard } from '@loyc/hydral';
import { initUi, useClipboard, type ModifierKeys } from '@loyc/hydral/react';
import { describe, expect, test } from 'vitest';

import { Attr } from '../cells/buffer.js';
import { tuiHead } from '../widgets/head.js';
import { Box, Text } from './components.js';
import { CopyAidHeading } from './copyAid.js';
import { renderTui, type TuiFrame, type TuiOptions } from './session.js';
import { renderForTest, type TestTerminal } from './testing.js';
import { TextInput } from './TextInput.js';

const lines = ['alpha beta', 'gamma delta', 'epsilon'];
const notice = 'Copied. Press Ctrl+C again to quit';

/** Three rows of static text in a terminal of 40 by 5 cells. */
async function renderText(options: TuiOptions = {}) {
    const t = await renderForTest(<Box>{lines.map(line => <Text key={line}>{line}</Text>)}</Box>,
                                  { columns: 40, rows: 5, ...options });
    let exited = false;
    t.app.exited.then(() => exited = true);
    return { t, hasExited: async () => (await t.settle(), exited) };
}

/** Drags with the main button from one cell to another, with Alt held if `alt`. */
async function drag(t: TestTerminal, [x0, y0]: number[], [x1, y1]: number[], alt = false) {
    const flags = alt ? 8 : 0;
    await t.mouse('down', x0, y0);
    t.app.feed(`\x1b[<${32 + flags};${x1 + 1};${y1 + 1}M`);
    await t.mouse('up', x1, y1);
}

/** Gets the texts that the app put on the clipboard through OSC 52. */
function getCopied(t: TestTerminal): string[] {
    return [...t.output.matchAll(/\x1b\]52;c;([A-Za-z0-9+/=]*)\x1b\\/g)]
        .map(m => new TextDecoder().decode(Uint8Array.from(atob(m[1]), ch => ch.charCodeAt(0))));
}

describe('T104 selecting the screen\'s text and copying it', () => {
    test('a drag selects in reading order, either way; Ctrl+C copies the rows without trailing spaces, says so, '
         + 'and a second Ctrl+C quits', async () => {
        const { t, hasExited } = await renderText();
        await drag(t, [6, 0], [4, 2]);
        await t.press('Ctrl+C');
        await drag(t, [4, 2], [6, 0]);
        await t.press('Ctrl+C');
        expect(getCopied(t)).toEqual(['beta\ngamma delta\nepsil', 'beta\ngamma delta\nepsil']);
        expect(t.lines()[4]).toBe(notice);
        expect(await hasExited()).toBe(false);
        await t.press('Ctrl+C');
        expect(await hasExited()).toBe(true);
    });

    test('with Alt, a drag selects a rectangle', async () => {
        const { t } = await renderText();
        await drag(t, [3, 2], [1, 0], true);
        await t.press('Ctrl+C');
        expect(getCopied(t)).toEqual(['lph\namm\npsi']);
    });

    test('Regression_2026_12_22: modifier keys alone, which DOM hosts pass on (repeating while held), do not end '
         + 'the selection', async () => {
        const copied: string[] = [];
        const { t } = await renderText({ onClipboard: text => copied.push(text) });
        const press = (key: string, modifiers: Partial<ModifierKeys>, event: 'press' | 'repeat' = 'press') =>
            t.app.dispatchInput({ type: 'key', key, code: '', event, ...noModifierKeys, ...modifiers });
        const move = (x: number, y: number) => t.app.feed(`\x1b[<40;${x + 1};${y + 1}M`);
        await t.mouse('down', 3, 2);
        press('Alt', { altKey: true });
        move(2, 1);
        press('Alt', { altKey: true }, 'repeat');
        move(1, 0);
        await t.mouse('up', 1, 0);
        press('Control', { ctrlKey: true });
        press('c', { ctrlKey: true });
        expect(copied).toEqual(['lph\namm\npsi']);
    });

    test('a double click selects a word, and a triple click a row', async () => {
        const { t } = await renderText();
        await t.click(7, 0);
        await t.click(7, 0);
        await t.press('Ctrl+C');
        for (let i = 0; i < 3; i++)
            await t.click(2, 1);
        await t.press('Ctrl+C');
        expect(getCopied(t)).toEqual(['beta', 'gamma delta']);
    });

    test('a click or Escape ends the selection, and then Ctrl+C quits; a drag from something that takes '
         + 'clicks selects nothing', async () => {
        for (const end of ['click', 'Escape', 'clickable']) {
            const t = await renderForTest(<Box>
                <Text onClick={() => {}}>clickable</Text>
                <Text>static text</Text>
            </Box>, { columns: 20, rows: 3 });
            let exited = false;
            t.app.exited.then(() => exited = true);
            await drag(t, end === 'clickable' ? [0, 0] : [0, 1], [5, 1]);
            if (end === 'click')
                await t.click(9, 1);
            else if (end === 'Escape')
                await t.press('Escape');
            await t.press('Ctrl+C');
            await t.settle();
            expect([end, getCopied(t), exited]).toEqual([end, [], true]);
        }
    });

    test('the selection shows in reverse video, and in a host without streams, Ctrl+C copies it through '
         + 'onClipboard', async () => {
        const frames: TuiFrame[] = [], copied: string[] = [];
        const app = await renderTui(<Text>hello world</Text>, {
            columns: 12, rows: 2, background: '#000000', onFrame: frame => frames.push(frame),
            onClipboard: text => copied.push(text),
        });
        const mouse = (action: 'down' | 'move' | 'up', x: number) => app.dispatchInput({
            type: 'mouse', action, button: 0, x, y: 0, deltaX: 0, deltaY: 0, ...noModifierKeys,
        });
        mouse('down', 0);
        mouse('move', 4);
        mouse('up', 4);
        app.flush();
        const cells = frames.at(-1)!.buffer.cells.slice(0, 6);
        expect(cells.map(cell => (cell.attrs & Attr.Inverse) !== 0)).toEqual([true, true, true, true, true, false]);
        app.dispatchInput({ type: 'key', key: 'c', code: 'KeyC', event: 'press', ...noModifierKeys, ctrlKey: true });
        app.flush();
        expect([copied, frames.at(-1)!.buffer.toLines()]).toEqual([['hello'], ['hello world', 'Copied. Pres']]);
        app.exit();
    });

    test('Ctrl+C in a text box with a selection copies and says so; without exitOnCtrlC, it says only that',
         async () => {
        for (const exitOnCtrlC of [true, false]) {
            const t = await renderForTest(<TextInput value="hello" autoFocus/>, { columns: 40, rows: 2, exitOnCtrlC });
            await t.press('Ctrl+A', 'Ctrl+C');
            expect([getCopied(t), t.lines()[1]]).toEqual([['hello'], exitOnCtrlC ? notice : 'Copied']);
            t.app.exit();
        }
    });

    test('pointer mode drags select too', async () => {
        // The pointer starts at the screen's center, cell (10, 1)
        const t = await renderForTest(<Box><Text>top</Text><Text>0123456789abcdefghij</Text></Box>,
                                      { columns: 20, rows: 3 });
        await t.press('F8', 'Alt+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Enter',
                      'Escape', 'Ctrl+C');
        expect(getCopied(t)).toEqual(['abcd']);
    });
});

describe('T105 the copy aid', () => {
    test('with copyAid "always", copying shows the text on the whole screen with the mouse off, until Escape',
         async () => {
        const { t } = await renderText({ copyAid: 'always' });
        await drag(t, [0, 0], [4, 1]);
        await t.press('Ctrl+C');
        const before = t.output.length;
        expect(t.lines()).toEqual(['Select with the mouse and copy with your', "terminal's copy key; Esc closes",
                                   'alpha beta', 'gamma', '']);
        await t.press('Escape');
        expect(t.lines().slice(0, 3)).toEqual(lines);
        expect(t.output.slice(before)).toContain('\x1b[?1000h');
    });

    test('it takes no pastes; Ctrl+C closes it and says that Ctrl+C again quits, since a text box that keeps '
         + 'its selection would copy again', async () => {
        const changes: string[] = [];
        const t = await renderForTest(<TextInput value="hello" autoFocus onChangeText={text => changes.push(text)}/>,
                                      { columns: 80, rows: 3, copyAid: 'always' });
        await t.press('Ctrl+A', 'Ctrl+C');
        await t.paste('hidden edit');
        await t.press('Ctrl+C');
        expect([changes, t.lines()]).toEqual([[], ['hello', '', notice]]);
        await t.paste('visible edit'); // ends the notice, as other input does
        expect([changes, t.lines()[2]]).toEqual([['visible edit'], '']);
        t.app.exit();
    });

    test('long text scrolls with the keys', async () => {
        const { t } = await renderText({ copyAid: 'always', columns: 80 });
        t.app.setClipboard(Array.from({ length: 10 }, (_, i) => `line ${i}`).join('\n'));
        expect(t.lines()).toEqual([CopyAidHeading + '; arrows', 'scroll', 'line 0', 'line 1', 'line 2']);
        await t.press('End');
        expect(t.lines().slice(2)).toEqual(['line 7', 'line 8', 'line 9']);
        await t.press('ArrowUp');
        expect(t.lines()[2]).toBe('line 6');
    });

    test.each([
        ['GNOME Terminal (VTE)', '\x1b[>65;7600;1c', true], ['PuTTY', '\x1b[>0;136;0c', true],
        ['Windows Terminal', '\x1b[>0;10;1c', false], ['xterm', '\x1b[>41;388;0c', false],
        ['xterm as a VT525', '\x1b[>65;388;0c', false],
    ])('%s: the terminal says what it is at startup, which decides whether the copy aid opens',
       async (_, reply, opens) => {
        let send: ((data: string) => void) | undefined;
        const app = await renderTui(<Text>x</Text>, {
            columns: 80, rows: 3, focusFirst: false, env: {},
            input: { on: (_, listener) => send = listener, removeListener: () => {} },
            output: {
                write: data => {
                    if (data.includes('\x1b[c'))
                        setTimeout(() => send?.(reply + '\x1b[?62;22c'));
                },
            },
        });
        app.setClipboard('copied');
        app.flush();
        expect(app.getLines()[0]).toBe(opens ? CopyAidHeading : 'x');
        app.exit();
    });

    test('a VTE_VERSION in the environment opens it', async () => {
        const { t } = await renderText({ env: { VTE_VERSION: '7600' } });
        t.app.setClipboard('copied');
        expect(t.lines()[0]).toBe('Select with the mouse and copy with your');
    });
});

describe('T106 useClipboard in the terminal head', () => {
    test('writes through OSC 52, and reads the terminal\'s answer, or undefined when none comes', async () => {
        initUi({ heads: tuiHead });
        let clipboard: HeadClipboard | undefined;
        function Probe() {
            clipboard = useClipboard();
            return null;
        }
        const t = await renderForTest(<Probe/>, { queryTimeout: 30 });
        clipboard!.writeText('hi');
        expect(getCopied(t)).toEqual(['hi']);
        const reading = clipboard!.readText();
        expect(t.output).toContain('\x1b]52;c;?\x1b\\');
        t.app.feed('\x1b]52;c;aMOpIQ==\x1b\\');
        expect(await reading).toBe('hé!');
        expect(await clipboard!.readText()).toBeUndefined();
        t.app.exit();
    });
});

const noModifierKeys = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
