// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import type { HostNode } from '../host/nodes.js';
import type { TuiSession } from '../host/session.js';
import { renderForTest as renderTerminal, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

// Tests of the list widgets of milestone M2: ListBox, Select (a drop-down list) and ComboBox.

beforeAll(() => {
    initUi({ heads: tuiHead });
});

const terminals: TestTerminal[] = [];

afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});

/** Renders in a test terminal, which exits after the test. */
async function renderForTest(...args: Parameters<typeof renderTerminal>): Promise<TestTerminal> {
    const terminal = await renderTerminal(...args);
    terminals.push(terminal);
    return terminal;
}

const fruits = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry'];
const numbers = Array.from({ length: 1000 }, (_, i) => `Option ${i + 1}`);

describe('T8 ListBox', () => {
    test('arrow keys, Home and End move the cursor and choose its row; a click chooses a row', async () => {
        const fruit = holdValue('Banana');
        const onPick = vi.fn();
        const t = await renderForTest(
            <e.ListBox label="Fruit" options={fruits} value={fruit} autoFocus onPick={onPick}/>,
            { columns: 30, rows: 8 });
        expect(t.screen()).toBe([
            'Fruit           Apple',
            '                Banana',
            '                Cherry',
            '                Date',
            '                Elderberry',
        ].join('\n'));
        await t.press('ArrowDown');
        expect(fruit.get()).toBe('Cherry');
        await t.press('End');
        expect(fruit.get()).toBe('Elderberry');
        await t.press('Home', 'Enter');
        expect(fruit.get()).toBe('Apple');
        expect(onPick).toHaveBeenCalledWith('Apple', 0);
        await t.click(18, 3);
        expect(fruit.get()).toBe('Date');
    });

    test('shows ten rows, scrolling to keep the cursor in view; the wheel scrolls it', async () => {
        const value = holdValue('Option 1');
        const t = await renderForTest(<e.ListBox label="N" options={numbers.slice(0, 30)} value={value} autoFocus/>,
                                      { columns: 30, rows: 14 });
        expect(t.lines().filter(line => line.includes('Option')).length).toBe(10);
        await t.press('PageDown');
        expect(value.get()).toBe('Option 11');
        expect(getRows(t)).toEqual(range(2, 11));
        await t.press('End');
        expect(getRows(t)).toEqual(range(21, 30));
        await wheel(t, 18, 3, 'up');
        expect(getRows(t)).toEqual(range(18, 27));
        await t.press('ArrowUp');
        expect(value.get()).toBe('Option 29');
        expect(getRows(t)).toEqual(range(20, 29)); // back in view, scrolling as little as it can
        await wheel(t, 18, 3, 'up', 10);
        expect(getRows(t)).toEqual(range(1, 10));
    });

    test('with 1000 options, it renders only rows near the visible part, and shows the chosen row', async () => {
        const value = holdValue('Option 500');
        const t = await renderForTest(<e.ListBox label="N" options={numbers} value={value} autoFocus/>,
                                      { columns: 30, rows: 14 });
        expect(getRows(t)).toEqual(range(491, 500));
        expect(countNodes(t, 'option')).toBeLessThan(60);
        await t.press('End');
        expect(value.get()).toBe('Option 1000');
        expect(getRows(t)).toEqual(range(991, 1000));
        await t.press('Home');
        expect(getRows(t)).toEqual(range(1, 10));
    });

    test('with multiple, Space toggles, Shift extends, Ctrl moves the cursor alone, Ctrl+A chooses all', async () => {
        const chosen = holdValue<string[]>(['Apple']);
        const t = await renderForTest(<e.ListBox label="Fruit" multiple options={fruits} value={chosen} autoFocus/>);
        await t.press('ArrowDown');
        expect(chosen.get()).toEqual(['Banana']);
        await t.press('Shift+ArrowDown', 'Shift+ArrowDown');
        expect(chosen.get()).toEqual(['Banana', 'Cherry', 'Date']);
        await t.press('Ctrl+ArrowDown', 'Space');
        expect(chosen.get()).toEqual(['Banana', 'Cherry', 'Date', 'Elderberry']);
        await t.press('Space');
        expect(chosen.get()).toEqual(['Banana', 'Cherry', 'Date']);
        await t.press('Ctrl+A');
        expect(chosen.get()).toEqual(fruits);
        await t.click(18, 0);
        expect(chosen.get()).toEqual(['Apple']);
    });

    test('shows its placeholder when it has no options', async () => {
        const t = await renderForTest(<e.ListBox label="Fruit" options={[]} value={holdValue('')} placeholder="None"/>);
        expect(t.screen()).toBe('Fruit           None');
    });
});

describe('T9 Select', () => {
    test('shows the chosen option and ▾; Enter opens its list, arrow keys and Enter choose a row', async () => {
        const fruit = holdValue('Banana');
        const t = await renderForTest(<SelectDemo value={fruit}/>);
        expect(t.screen()).toBe([
            ' Before',
            'Fruit           Banana      ▾',
            ' After',
        ].join('\n'));
        await t.press('Enter');
        expect(t.screen()).toBe([
            ' Before',
            'Fruit           Banana      ▾',
            ' After         ┌─────────────┐',
            '               │ Apple       │',
            '               │ Banana      │',
            '               │ Cherry      │',
            '               │ Date        │',
            '               │ Elderberry  │',
            '               └─────────────┘',
        ].join('\n'));
        expect(getFocused(t)?.props.role).toBe('combobox'); // the field keeps the focus
        await t.press('ArrowDown', 'Enter');
        expect(fruit.get()).toBe('Cherry');
        expect(t.screen()).toBe(' Before\nFruit           Cherry      ▾\n After');
        expect(getFocused(t)?.props.role).toBe('combobox');
    });

    test('Escape closes the list without choosing, and the focus returns to the field', async () => {
        const fruit = holdValue('Banana');
        const t = await renderForTest(<SelectDemo value={fruit}/>);
        await t.press('Space', 'ArrowDown', 'Escape');
        expect(fruit.get()).toBe('Banana');
        expect(t.screen()).toBe(' Before\nFruit           Banana      ▾\n After');
        expect(getFocused(t)?.props.role).toBe('combobox');
    });

    test('a click opens the list, and a click on a row chooses it', async () => {
        const fruit = holdValue('Banana');
        const t = await renderForTest(<SelectDemo value={fruit}/>);
        await t.click(20, 1);
        await t.click(18, 6);
        expect(fruit.get()).toBe('Date');
        expect(t.screen()).not.toContain('Apple');
    });

    test('a "(None)" row comes first with noneLabel; a value not among the options is shown in italics', async () => {
        const fruit = holdValue<string | undefined>('Kiwi');
        const t = await renderForTest(<SelectDemo value={fruit} noneLabel="(Nothing)"/>);
        expect(t.screen()).toContain('Kiwi');
        await t.press('Enter');
        expect(t.lines().slice(3, 10)).toEqual([
            '               │ (Nothing)   │', '               │ Apple       │', '               │ Banana      │',
            '               │ Cherry      │', '               │ Date        │', '               │ Elderberry  │',
            '               │ Kiwi        │',
        ]);
        await t.press('PageUp', 'Enter');
        expect(fruit.get()).toBeUndefined();
    });

    test('searchable: typing on the field opens the list and a search box, which lists the matches', async () => {
        const fruit = holdValue('Banana');
        const t = await renderForTest(<SelectDemo value={fruit} searchable/>);
        await t.type('e');
        expect(t.screen()).toBe([
            ' Before',
            'Fruit           Banana      ▾',
            ' After         ┌─────────────┐',
            '               │ e           │',
            '               │ Elderberry  │',
            '               │ Apple       │',
            '               │ Cherry      │',
            '               │ Date        │',
            '               └─────────────┘',
        ].join('\n'));
        await t.type('r');
        expect(t.lines().slice(3, 6)).toEqual(['               │ er          │', '               │ Cherry      │',
                                               '               │ Elderberry  │']);
        await t.press('Enter');
        expect(fruit.get()).toBe('Cherry');
    });

    test('searchable: the field keeps the focus; its keys edit the search and move through the list', async () => {
        const fruit = holdValue('Banana');
        const t = await renderForTest(<SelectDemo value={fruit} searchable/>);
        await t.press('Enter');
        await t.type('da');
        expect([t.lines()[3], getFocused(t)?.props.role]).toEqual(['               │ da          │', 'combobox']);
        await t.press('Backspace');
        expect(t.lines()[3]).toBe('               │ d           │');
        await t.type('x');
        expect(t.screen()).toContain('No matches');
        await t.press('Backspace', 'Backspace', 'ArrowDown', 'ArrowDown', 'Enter');
        expect(fruit.get()).toBe('Date');
    });

    test('at the ends of an open list, arrow keys do not scroll the page; the list follows the field', async () => {
        const t = await renderForTest(
            <c.Scroller style={{ height: 200 }}>
                <c.FlexCol style={{ width: 300 }}>
                    <e.Select label="Fruit" options={fruits} value={holdValue('Banana')} autoFocus/>
                    {range(1, 20).map(i => <m.Span key={i}>Line {i}</m.Span>)}
                </c.FlexCol>
            </c.Scroller>, { columns: 40, rows: 10 });
        await t.press('Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp');
        expect(t.lines().slice(0, 2).map(line => line.slice(0, 30)))
            .toEqual(['Fruit           Banana      ▾ ', 'Line 1         ┌─────────────┐']);
        // The page scrolls three rows, and so does the list
        await wheel(t, 2, 8, 'down');
        expect(t.lines().slice(0, 5).map(line => line.slice(0, 30))).toEqual([
            'Line 3         │ Banana      │', 'Line 4         │ Cherry      │', 'Line 5         │ Date        │',
            'Line 6         │ Elderberry  │', 'Line 7         └─────────────┘',
        ]);
    });

    test('a read-only Select does not open', async () => {
        const t = await renderForTest(<SelectDemo value={{ get: () => 'Banana' }}/>);
        await t.click(20, 1);
        expect(t.screen()).not.toContain('Apple');
    });
});

describe('T10 ComboBox', () => {
    test('typing lists the matching options; arrow keys and Enter store one', async () => {
        const fruit = holdValue('');
        const t = await renderForTest(<ComboDemo value={fruit}/>);
        await t.type('er');
        expect(fruit.get()).toBe('er');
        expect(t.screen()).toBe([
            ' Before',
            'Fruit           er          ▾',
            ' After         ┌─────────────┐',
            '               │ Cherry      │',
            '               │ Elderberry  │',
            '               └─────────────┘',
        ].join('\n'));
        await t.press('ArrowDown', 'ArrowDown', 'Enter');
        expect(fruit.get()).toBe('Elderberry');
        expect(t.screen()).toBe(' Before\nFruit           Elderberry  ▾\n After');
        await t.type('!');
        expect(fruit.get()).toBe('Elderberry!'); // the caret went to the end
    });

    test('Escape closes the list, then reverts the text', async () => {
        const fruit = holdValue<number>(0);
        const t = await renderForTest(<ComboDemo value={fruit} parse={parseNumber}/>);
        await t.type('x');
        expect(t.screen()).toContain('0x');
        await t.press('ArrowDown');
        expect(t.screen()).toContain('│ 1');
        await t.press('Escape');
        expect(t.screen()).toBe(' Before\nFruit           0x          ▾\n               Not a number\n After');
        await t.press('Escape');
        expect(t.screen()).toBe(' Before\nFruit           0           ▾\n After');
    });

    test('ArrowDown or the arrow lists every option; a click on one stores it and keeps the focus', async () => {
        const fruit = holdValue('Date');
        const t = await renderForTest(<ComboDemo value={fruit}/>);
        await t.press('ArrowDown');
        expect(t.lines().slice(3, 8)).toEqual([
            '               │ Apple       │', '               │ Banana      │', '               │ Cherry      │',
            '               │ Date        │', '               │ Elderberry  │',
        ]);
        await t.click(18, 4);
        expect(fruit.get()).toBe('Banana');
        expect(t.screen()).not.toContain('Apple');
        await t.click(28, 1);
        expect(t.screen()).toContain('Apple');
        await t.click(28, 1);
        expect(t.screen()).not.toContain('Apple');
        expect(getFocused(t)?.props.role).toBe('combobox');
    });

    test('Tab closes the list', async () => {
        const t = await renderForTest(<ComboDemo value={holdValue('')}/>);
        await t.type('a');
        expect(t.screen()).toContain('Banana');
        await t.press('Tab');
        expect(t.screen()).not.toContain('Banana');
    });
});

/** The style of the buttons before and after the field: without the frames of buttons (S4.2), which
 *  would add rows to every screen of these tests. */
const unframed = { outline: 'none' };

function SelectDemo(p: { value: { get(): string | undefined; set?(v: string | undefined): void }; searchable?: boolean;
                         noneLabel?: string }) {
    return (
        <c.FlexCol style={{ width: 300 }}>
            <m.Button style={unframed}>Before</m.Button>
            <e.Select label="Fruit" options={fruits} value={p.value} searchable={p.searchable} noneLabel={p.noneLabel}
                      autoFocus/>
            <m.Button style={unframed}>After</m.Button>
        </c.FlexCol>
    );
}

function ComboDemo<T>(p: { value: { get(): T; set?(v: T): void }; parse?(text: string): T }) {
    const options = (p.parse ? [1, 2, 3] : fruits) as T[];
    return (
        <c.FlexCol style={{ width: 300 }}>
            <m.Button style={unframed}>Before</m.Button>
            <e.ComboBox<T> label="Fruit" options={options} value={p.value} parse={p.parse} autoFocus/>
            <m.Button style={unframed}>After</m.Button>
        </c.FlexCol>
    );
}

/** Parses a number, failing (with an error the ComboBox shows) on other text. */
function parseNumber(text: string): number {
    const number = Number(text);
    if (isNaN(number))
        throw new Error('Not a number');
    return number;
}

/** Sends turns of the mouse wheel at a cell. */
async function wheel(t: TestTerminal, x: number, y: number, direction: 'up' | 'down', turns = 1) {
    for (let i = 0; i < turns; i++)
        t.app.feed(`\x1b[<${direction === 'up' ? 64 : 65};${x + 1};${y + 1}M`);
    await t.settle();
}

/** Gets the numbers of the rows of `numbers` on the screen. */
function getRows(t: TestTerminal): number[] {
    return t.lines().flatMap(line => /Option (\d+)/.exec(line)?.[1] ?? []).map(Number);
}

function range(first: number, last: number): number[] {
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

function getFocused(t: TestTerminal): HostNode | undefined {
    return (t.app as TuiSession).focused;
}

/** Gets the text of the row of the focused list that has the cursor. */
function getCursorRow(t: TestTerminal): string | undefined {
    const list = getFocused(t);
    const index = list?.props['aria-activedescendant'];
    return list?.children.find(row => row.props.id === index)?.children[0]?.children[0]?.text;
}

/** Counts the host nodes with a role. */
function countNodes(t: TestTerminal, role: string): number {
    return count((t.app as TuiSession).root);

    function count(node: HostNode): number {
        return (node.props.role === role ? 1 : 0) + node.children.reduce((sum, child) => sum + count(child), 0);
    }
}
