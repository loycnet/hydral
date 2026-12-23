// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import {
    box, c, dummyReactivityAdapter, e, initUi, m, MessageBox, showYesNoQuestion, simpleReactivityAdapter,
    useHeldState, type MenuItem, type MessageBoxFn, type ModalButton,
} from '@loyc/hydral/react';
import { useState, type ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { Box, Text } from '../host/components.js';
import type { CellBuffer } from '../cells/buffer.js';
import type { HostNode } from '../host/nodes.js';
import type { TuiSession } from '../host/session.js';
import { renderForTest as renderTerminal, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

// Tests of the overlay widgets of milestone M2: Modal (and the core's MessageBox on it), Menu,
// MenuButton, ContextMenu, Tabs and ButtonBar, and the host layer's fixes that they needed.

beforeAll(() => {
    initUi({ heads: tuiHead, reactivity: simpleReactivityAdapter });
});

afterAll(() => {
    initUi({ reactivity: dummyReactivityAdapter });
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

describe('T1 Modal', () => {
    test('Regression_2026_12_22: a modal without controls keeps keys away from the page', async () => {
        const open = box(false);
        let clicks = 0;
        const show = () => <>
            <m.Button autoFocus onClick={() => clicks++}>Outside</m.Button>
            <c.Modal open={open}><m.Span>Notice</m.Span></c.Modal>
        </>;
        const t = await renderForTest(show());
        open.set(true);
        await t.settle();
        await t.press('Space', 'Tab', 'Enter');
        expect(clicks).toBe(0);
        expect(getFocused(t)?.props.layer).toBe('modal');
        await t.press('Escape', 'Space');
        expect(clicks).toBe(1);
    });

    test('opens centered, with its title in its border and its buttons at the bottom right', async () => {
        const t = await renderForTest(<ModalDemo/>, { columns: 44, rows: 9 });
        await t.press('Enter');
        expect(t.screen()).toBe([
            ' Open ▏',
            '▔▔▔▔▔▔',
            '       ┌─ Delete tank ──────────────┐',
            '       │ Delete Tank 7?             │',
            '       │ Reason                     │',
            '       │                 ▁▁▁▁▁ ▁▁▁▁ │',
            '       │                ▕ Yes ▕ No ▏│', // the frames do not take the Modal's border
            '       └────────────────────────────┘',
        ].join('\n'));
    });

    test('focuses its first node, keeps Tab inside, and returns the focus when Escape closes it', async () => {
        const t = await renderForTest(<ModalDemo/>, { columns: 44, rows: 9 });
        await t.press('Enter');
        expect(getFocusedText(t)).toBe('');
        expect(getFocused(t)?.props.id).toBeDefined(); // the TextBox's input
        await t.press('Tab');
        expect(getFocusedText(t)).toBe('Yes');
        await t.press('Tab', 'Tab');
        expect(getFocusedText(t)).toBe(''); // around to the TextBox, not to Open
        await t.press('Shift+Tab');
        expect(getFocusedText(t)).toBe('No');
        await t.press('Escape');
        expect(t.screen()).not.toContain('Delete tank');
        expect(getFocusedText(t)).toBe('Open');
    });

    test('a button calls its onClick and closes it, unless onClick returns false', async () => {
        const onYes = vi.fn(() => false);
        const t = await renderForTest(<ModalDemo buttons={[{ label: 'Yes', onClick: onYes }, { label: 'No' }]}/>,
                                      { columns: 44, rows: 9 });
        await t.press('Enter', 'Tab', 'Enter');
        expect(onYes).toHaveBeenCalledTimes(1);
        expect(t.screen()).toContain('Delete tank');
        await t.press('Tab', 'Enter');
        expect(t.screen()).not.toContain('Delete tank');
    });

    test('closeOnBackdropClick closes it on a click outside the dialog, not inside', async () => {
        const t = await renderForTest(<ModalDemo closeOnBackdropClick/>, { columns: 44, rows: 9 });
        await t.press('Enter');
        await t.click(10, 3);
        expect(t.screen()).toContain('Delete tank');
        await t.click(1, 1);
        expect(t.screen()).not.toContain('Delete tank');
    });

    test('a click outside does not close it without closeOnBackdropClick', async () => {
        const t = await renderForTest(<ModalDemo/>, { columns: 44, rows: 9 });
        await t.press('Enter');
        await t.click(1, 1);
        expect(t.screen()).toContain('Delete tank');
    });
});

describe('T2 MessageBox', () => {
    test('showYesNoQuestion focuses the default button, and returns the button pressed', async () => {
        const show: { current: MessageBoxFn | undefined } = { current: undefined };
        const t = await renderForTest(<MessageBox show={show}/>, { columns: 40, rows: 8 });
        const answer = showYesNoQuestion(show, 'Save', 'Save the changes?', 'no');
        await t.settle();
        expect(t.screen()).toContain('┌─ Save ─');
        expect(t.screen()).toContain('Save the changes?');
        expect(getFocusedText(t)).toBe('No');
        await t.press('Shift+Tab', 'Enter');
        expect(await answer).toBe('yes');
        expect(t.screen()).toBe('');
    });

    test('Escape closes it, returning undefined', async () => {
        const show: { current: MessageBoxFn | undefined } = { current: undefined };
        const t = await renderForTest(<MessageBox show={show}/>, { columns: 40, rows: 8 });
        const answer = showYesNoQuestion(show, 'Save', 'Save the changes?');
        await t.settle();
        await t.press('Escape');
        expect(await answer).toBeUndefined();
    });
});

describe('T3 MenuButton and Menu', () => {
    test('Enter opens the menu under the button: checks, shortcuts, separators and submenu arrows', async () => {
        const t = await renderForTest(<MenuDemo/>);
        await t.press('Enter');
        expect(t.screen()).toBe([
            ' Format ▾ ▏',
            '┌──────────────────┐',
            '│ ✓ Bold    Ctrl+B │',
            '│   Italic  Ctrl+I │',
            '├──────────────────┤',
            '│   More         ▸ │',
            '└──────────────────┘',
        ].join('\n'));
        expect(getFocusedText(t)).toBe('✓BoldCtrl+B');
    });

    test('arrow keys skip separators and disabled items stay focusable; Enter runs a command', async () => {
        const run = vi.fn();
        const t = await renderForTest(<MenuDemo run={run}/>);
        await t.press('ArrowDown');
        expect(getFocusedText(t)).toBe('✓BoldCtrl+B'); // ArrowDown opens it too
        await t.press('ArrowDown');
        expect(getFocusedText(t)).toBe(' ItalicCtrl+I');
        await t.press('Enter');
        expect(t.screen()).toContain('Italic'); // disabled: nothing happens
        await t.press('ArrowDown', 'ArrowDown');
        expect(getFocusedText(t)).toBe('✓BoldCtrl+B'); // around, past the separator and More
        await t.press('ArrowUp', 'ArrowUp');
        expect(getFocusedText(t)).toBe(' Italic' + 'Ctrl+I');
        await t.press('ArrowUp', 'Enter');
        expect(run).toHaveBeenCalledWith('Bold');
        expect(t.screen()).toBe(' Format ▾ ▏\n▔▔▔▔▔▔▔▔▔▔');
        expect(getFocusedText(t)).toBe('Format▾');
    });

    test('choosing a check item toggles its holder; a letter moves to an item', async () => {
        const bold = holdValue(true);
        const t = await renderForTest(<MenuDemo bold={bold}/>);
        await t.press('Enter', 'i');
        expect(getFocusedText(t)).toBe(' ItalicCtrl+I');
        await t.press('b', 'Space');
        expect(bold.get()).toBe(false);
    });

    test('ArrowRight opens a submenu beside its item, and ArrowLeft or Escape closes it', async () => {
        const run = vi.fn();
        const t = await renderForTest(<MenuDemo run={run}/>);
        await t.press('Enter', 'End', 'ArrowRight');
        expect(t.screen()).toBe([
            ' Format ▾ ▏',
            '┌──────────────────┐',
            '│ ✓ Bold    Ctrl+B │',
            '│   Italic  Ctrl+I │',
            '├──────────────────┼──────────┐',
            '│   More         ▸ │ Sub one  │',
            '└──────────────────┤ Sub two  │',
            '                   └──────────┘',
        ].join('\n'));
        expect(getFocusedText(t)).toBe('Sub one');
        await t.press('ArrowLeft');
        expect(t.screen()).not.toContain('Sub one');
        expect(getFocusedText(t)).toBe(' More▸');
        await t.press('Enter', 'ArrowDown');
        expect(getFocusedText(t)).toBe('Sub two');
        await t.press('Escape');
        expect(getFocusedText(t)).toBe(' More▸');
        await t.press('Escape');
        expect(t.screen()).toBe(' Format ▾ ▏\n▔▔▔▔▔▔▔▔▔▔');
        expect(getFocusedText(t)).toBe('Format▾');
    });

    test('hovering an item focuses it and opens its submenu; clicking a command runs it', async () => {
        const run = vi.fn();
        const t = await renderForTest(<MenuDemo run={run}/>);
        await t.click(2, 0);
        expect(t.screen()).toContain('Bold');
        await t.mouse('move', 5, 3, -1);
        expect(getFocusedText(t)).toBe(' ItalicCtrl+I');
        await t.mouse('move', 5, 5, -1);
        expect(t.screen()).toContain('Sub one');
        expect(getFocusedText(t)).toBe(' More▸'); // the submenu opens without the focus
        await t.mouse('move', 22, 6, -1);
        await t.click(22, 6);
        expect(run).toHaveBeenCalledWith('Sub two');
        expect(t.screen()).toBe(' Format ▾ ▏\n▔▔▔▔▔▔▔▔▔▔');
    });

    test('a click outside closes the menu; a click on the button toggles it', async () => {
        const t = await renderForTest(<MenuDemo/>);
        await t.click(2, 0);
        await t.click(2, 0);
        expect(t.screen()).toBe(' Format ▾ ▏\n▔▔▔▔▔▔▔▔▔▔');
        await t.click(2, 0);
        await t.click(40, 10);
        expect(t.screen()).toBe(' Format ▾ ▏\n▔▔▔▔▔▔▔▔▔▔');
    });
});

describe('T4 ContextMenu', () => {
    test('a right click opens the menu at the pointer; choosing a command runs it', async () => {
        const run = vi.fn();
        const t = await renderForTest(
            <m.ContextMenu items={[{ label: 'Cut', run: () => run('Cut') }, { label: 'Copy', run: () => run('Copy') }]}>
                <m.Span>Right-click here</m.Span>
            </m.ContextMenu>);
        await t.click(3, 0, 2);
        expect(t.screen()).toBe([
            'Right-click here',
            '    ┌──────────┐',
            '    │ Cut      │',
            '    │ Copy     │',
            '    └──────────┘',
        ].join('\n'));
        await t.press('ArrowDown', 'Enter');
        expect(run).toHaveBeenCalledWith('Copy');
        expect(t.screen()).toBe('Right-click here');
    });

    test('Shift+F10 opens it under the focused node, and Escape returns the focus there', async () => {
        const t = await renderForTest(
            <m.ContextMenu items={[{ label: 'Cut' }, { label: 'Copy' }]}>
                <m.Span>Text</m.Span>
                <m.Button autoFocus>Press</m.Button>
            </m.ContextMenu>);
        await t.press('Shift+F10');
        expect(t.screen()).toBe([
            'Text',
            ' Press ▏',
            '┌──────────┐',
            '│ Cut      │',
            '│ Copy     │',
            '└──────────┘',
        ].join('\n'));
        expect(getFocusedText(t)).toBe('Cut');
        await t.press('Escape');
        expect(t.screen()).toBe('Text\n Press ▏\n▔▔▔▔▔▔▔');
        expect(getFocusedText(t)).toBe('Press');
    });

    test('a right click inside its menu does not open another', async () => {
        const t = await renderForTest(
            <m.ContextMenu items={[{ label: 'Cut' }]}><m.Span>Here</m.Span></m.ContextMenu>);
        await t.click(1, 0, 2);
        const before = t.screen();
        await t.click(3, 2, 2);
        expect(t.screen()).toBe(before);
    });
});

describe('T5 Tabs', () => {
    test('a strip of tabs over a line, and the selected tab\'s panel; arrow keys select tabs', async () => {
        const t = await renderForTest(<TabsDemo/>, { columns: 30, rows: 6 });
        expect(t.screen()).toBe([
            ' Name │ Other ×',
            '──────────────────────────────',
            ' Panel A',
        ].join('\n'));
        await t.press('Tab');
        expect(getFocusedText(t)).toBe('Name');
        await t.press('ArrowRight');
        expect(getFocusedText(t)).toBe('Other×');
        expect(t.screen()).toContain('Panel B');
        await t.press('Home');
        expect(t.screen()).toContain('Panel A');
    });

    test('atStart goes before the tabs, and atEnd at the far end of the strip', async () => {
        const tabs = [{ id: 'a', label: 'A', content: 'Panel A' }, { id: 'b', label: 'B' }];
        const t = await renderForTest(
            <c.Tabs tabs={tabs} selected={holdValue('a')} atStart="Tank" atEnd={<m.Span>Live</m.Span>}/>,
            { columns: 30, rows: 6 });
        expect(t.screen()).toBe([
            ' Tank  A │ B             Live',
            '──────────────────────────────',
            ' Panel A',
        ].join('\n'));
    });

    test('Regression_2026_12_22: the text of a panel is not black on a dark terminal', async () => {
        let buffer: CellBuffer | undefined;
        const tabs = [{ id: 'a', label: 'A', content: <m.Span>Panel A</m.Span> }];
        await renderForTest(<c.Tabs tabs={tabs} selected={holdValue('a')}/>,
                            { columns: 30, rows: 6, onFrame: frame => { buffer = frame.buffer; } });
        expect(buffer!.get(1, 2)!.ch).toBe('P');
        expect(buffer!.get(1, 2)!.fg).not.toBe(0);
    });

    test('Delete or a click on × closes a closable tab; a click on a tab selects it', async () => {
        const t = await renderForTest(<TabsDemo/>, { columns: 30, rows: 6 });
        await t.click(9, 0);
        expect(t.screen()).toContain('Panel B');
        await t.press('Delete');
        expect(t.screen()).toBe(' Name\n──────────────────────────────\n Panel A');
        const u = await renderForTest(<TabsDemo/>, { columns: 30, rows: 6 });
        await u.click(14, 0);
        expect(u.screen()).toBe(' Name\n──────────────────────────────\n Panel A');
    });

    test('keepMounted keeps the state of hidden panels', async () => {
        const t = await renderForTest(<TabsDemo keepMounted/>, { columns: 30, rows: 6 });
        await t.click(3, 2);
        await t.click(3, 2);
        expect(t.screen()).toContain('Panel A 2');
        await t.click(9, 0);
        expect(t.screen()).not.toContain('Panel A');
        await t.click(2, 0);
        expect(t.screen()).toContain('Panel A 2');
    });
});

describe('T6 ButtonBar', () => {
    test('joins its buttons in a row, with lines between them; a focused button\'s frame and the line before it '
         + 'are bright', async () => {
        let buffer: CellBuffer | undefined;
        const t = await renderTerminal(<c.FlexCol style={{ padding: '20px 10px' }}>
            <c.ButtonBar><m.Button>Save</m.Button><m.Button>Open</m.Button><m.Button>Close</m.Button></c.ButtonBar>
        </c.FlexCol>, { columns: 30, rows: 3, onFrame: frame => buffer = frame.buffer });
        expect(t.lines()).toEqual([' ' + '▁'.repeat(21), '▕ Save │ Open │ Close ▏', ' ' + '▔'.repeat(21)]);
        const line = buffer!.get(7, 1)!.fg;
        await t.press('Tab', 'Tab');
        // Open's frame takes the cell of the line before Close
        expect(t.lines()[1]).toBe('▕ Save │ Open ▏ Close ▏');
        const [before, after] = [buffer!.get(7, 1)!.fg, buffer!.get(14, 1)!.fg];
        expect([before === after, before !== line]).toEqual([true, true]);
    });

    test('vertical, its buttons stack', async () => {
        const t = await renderForTest(
            <c.ButtonBar vertical><m.Button>Save</m.Button><m.Button>Open</m.Button></c.ButtonBar>);
        expect(t.screen()).toBe(' Save ▏\n Open ▏\n▔▔▔▔▔▔');
    });
});

describe('T7 host layer fixes', () => {
    test('a separator that overlaps a border joins it as a T; one-row sides are vertical lines', async () => {
        const border = '1px solid white';
        const t = await renderForTest(
            <Box style={{ alignItems: 'flex-start' }}>
                <Box style={toLonghands({ border })}>
                    <Text>above</Text>
                    <Box style={{ height: 1, marginLeft: -10, marginRight: -10, backgroundColor: '#808080' }}/>
                    <Text>below</Text>
                </Box>
                <Box style={{ flexDirection: 'row' }}>
                    <Text>a</Text>
                    <Box style={toLonghands({ borderLeft: border, borderRight: border })}><Text>b</Text></Box>
                </Box>
            </Box>);
        expect(t.screen()).toBe([
            '┌─────┐',
            '│above│',
            '├─────┤',
            '│below│',
            '└─────┘',
            'a│b│',
        ].join('\n'));
    });

    test('the focus returns to where it was when a popup opened, even if its content took it', async () => {
        function Demo() {
            const open = useHeldState(false);
            return <>
                <m.Button autoFocus onClick={() => open.set(true)}>Before</m.Button>
                <c.Popup open={open} anchor={{ x: 0, y: 20 }}>
                    <m.Button autoFocus>Inside</m.Button>
                </c.Popup>
            </>;
        }
        const t = await renderForTest(<Demo/>);
        await t.press('Enter');
        expect(getFocusedText(t)).toBe('Inside');
        await t.press('Escape');
        expect(getFocusedText(t)).toBe('Before');
    });

    test('where the app sets a TextBox\'s text, the caret goes to its end', async () => {
        const name = holdValue('');
        function Demo() {
            const [text, setText] = useState('Tank');
            return <>
                <e.TextBox label="Name" value={{ get: () => text, set: setText }} autoFocus/>
                <m.Button onClick={() => setText('Pump')}>Set</m.Button>
                <e.TextBox label="Copy" value={name}/>
            </>;
        }
        const t = await renderForTest(<Demo/>);
        await t.type('s');
        expect(t.screen()).toContain('Tanks');
        await t.press('Home', 'Tab', 'Enter', 'Shift+Tab');
        await t.type('!');
        expect(t.screen()).toContain('Pump!');
    });

    test('a tuiBox ref on a Button leaves Enter clicking it', async () => {
        const onClick = vi.fn();
        const ref = { current: null as HostNode | null };
        const t = await renderForTest(<m.Button autoFocus tuiBox={{ ref }} onClick={onClick}>OK</m.Button>);
        await t.press('Enter');
        expect(onClick).toHaveBeenCalled();
        expect(ref.current?.isFocused()).toBe(true);
    });
});

function ModalDemo(p: { buttons?: ModalButton[]; closeOnBackdropClick?: boolean }) {
    const open = useHeldState(false);
    const reason = useHeldState('');
    return (
        <c.FlexCol>
            <m.Button onClick={() => open.set(true)} autoFocus>Open</m.Button>
            <c.Modal open={open} title="Delete tank" closeOnBackdropClick={p.closeOnBackdropClick}
                     buttons={p.buttons ?? [{ label: 'Yes' }, { label: 'No' }]}>
                <m.Span>Delete Tank 7?</m.Span>
                <e.TextBox label="Reason" value={reason}/>
            </c.Modal>
        </c.FlexCol>
    );
}

function MenuDemo(p: { run?(label: string): void; bold?: ReturnType<typeof holdValue<boolean>> }) {
    const command = (label: string) => ({ label, run: () => p.run?.(label) });
    const items: MenuItem[] = [
        { ...command('Bold'), shortcut: 'Ctrl+B', checked: p.bold ?? holdValue(true) },
        { ...command('Italic'), shortcut: 'Ctrl+I', disabled: true },
        '-',
        { label: 'More', submenu: [command('Sub one'), command('Sub two')] },
    ];
    return <m.MenuButton autoFocus items={items}>Format</m.MenuButton>;
}

function TabsDemo(p: { keepMounted?: boolean }) {
    const selected = useHeldState('a');
    const [tabs, setTabs] = useState([
        { id: 'a', label: 'Name', content: <Counter label="Panel A"/> },
        { id: 'b', label: 'Other', content: <m.Span>Panel B</m.Span>, closable: true },
    ]);
    return <c.Tabs selected={selected} tabs={tabs} keepMounted={p.keepMounted}
                   onClose={id => {
                       setTabs(tabs.filter(tab => tab.id !== id));
                       selected.set('a');
                   }}/>;
}

/** Text that counts the clicks on it. */
function Counter(p: { label: ReactNode }) {
    const [count, setCount] = useState(0);
    return <m.Span onClick={() => setCount(count + 1)}>{p.label}{count ? ' ' + count : ''}</m.Span>;
}

function getFocused(t: TestTerminal): HostNode | undefined {
    return (t.app as TuiSession).focused;
}

/** Gets the text inside the node that has the focus. */
function getFocusedText(t: TestTerminal): string | undefined {
    const node = getFocused(t);
    return node && getText(node);

    function getText(n: HostNode): string {
        return n.type === 'raw' ? n.text : n.children.filter(child => !child.props.layer).map(getText).join('');
    }
}

/** Expands `border`, `borderLeft` and `borderRight` shorthands into the longhands that computed
 *  styles have. */
function toLonghands(shorthands: { border?: string; borderLeft?: string; borderRight?: string }) {
    const style: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(shorthands)) {
        const sides = name === 'border' ? ['Top', 'Right', 'Bottom', 'Left'] : [name.slice(6)];
        const [width, lineStyle, color] = value.split(' ');
        for (const side of sides) {
            style[`border${side}Width`] = parseFloat(width);
            style[`border${side}Style`] = lineStyle;
            style[`border${side}Color`] = color;
        }
    }
    return style;
}
