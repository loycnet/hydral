// @vitest-environment node
import { holdValue, Unit } from '@loyc/hydral';
import { addDefaultStyles, addStyleRewrites } from '@loyc/hydral/css';
import { addTagConversions, createElement } from '@loyc/hydral/jsx';
import { c, e, initUi, installTheme, type LabelPlacement, LabelPlacementContext, m } from '@loyc/hydral/react';
import Visibility from '@loyc/hydral-icons/Visibility';
import { beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../../test-kit/editLog.js';
import { Attr, type CellBuffer } from '../cells/buffer.js';
import { renderForTest } from '../host/testing.js';
import type { TuiSession } from '../host/session.js';
import { tuiHead } from './head.js';

beforeAll(() => initUi({ heads: tuiHead }));

function Form(p: { placement: LabelPlacement }) {
    return (
        <LabelPlacementContext.Provider value={p.placement}>
            <c.FlexCol>
                <e.TextBox label="Name" value={holdValue('Tank 7')}/>
                <e.NumberBox label="Volume" value={holdValue(1.5)} unit={new Unit('L', 1000)} step={1}/>
                <e.RadioGroup label="Shape" value={holdValue('box')} list={['cylinder', 'box']}
                              style={{ '& frame': { flexDirection: 'row', columnGap: 20 } }}/>
                <e.CheckBox label="Heated" value={holdValue(true)}/>
            </c.FlexCol>
        </LabelPlacementContext.Provider>
    );
}

describe('T65 basic widgets', () => {
    test('installTheme styles widgets until the function that it returns is called', async () => {
        const remove = installTheme({ FlexCol: { paddingLeft: 30 } });
        try {
            expect((await renderForTest(<c.FlexCol>Tank</c.FlexCol>)).screen()).toBe('   Tank');
        } finally {
            remove();
        }
        expect((await renderForTest(<c.FlexCol>Tank</c.FlexCol>)).screen()).toBe('Tank');
    });

    test('the default styles of a library beat the head\'s, and themes beat them', async () => {
        const show = async () => (await renderForTest(<c.FlexCol class="acme">Tank</c.FlexCol>)).screen();
        expect(await show()).toBe('Tank');
        const remove = installTheme({ '.acme': { paddingLeft: 10 } });
        addDefaultStyles({ '.acme': { paddingLeft: 30 } });
        expect(await show()).toBe(' Tank');
        remove();
        expect(await show()).toBe('   Tank');
    });

    test('T82: apps can add tags and CSS, even after widgets have rendered', async () => {
        const onClick = vi.fn(), style = { paddingInline: 30 };
        const show = () => renderForTest(createElement('div', { style }, createElement('button', { onClick }, 'Go')));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        addTagConversions({ button: () => m.Button });
        const oldX = (await show()).screen().indexOf('Go');
        addStyleRewrites({ paddingInline: value => ({ paddingLeft: value, paddingRight: value }) });
        const t = await show();
        expect(t.screen().indexOf('Go')).toBeGreaterThan(oldX);
        await t.press('Tab', 'Enter');
        expect(onClick).toHaveBeenCalledOnce();
        warn.mockRestore();
    });

    test('Regression_2026_12_21: clicking the slider endpoints selects min and max', async () => {
        const value = holdValue(50);
        const t = await renderForTest(<e.Slider value={value} labelPlacement="none" style={{ width: 200 }}/>);
        await t.press('Tab');
        const box = (t.app as TuiSession).focused!.getContentBox();
        await t.click(box.x, box.y);
        expect(value.get()).toBe(0);
        await t.click(box.x + box.width - 1, box.y);
        expect(value.get()).toBe(100);
        t.app.exit();
    });

    test('dragging a Slider with preview previews values and stores the last on release, and Escape '
         + 'cancels a drag', async () => {
        const { log, ...edits } = logEdits(50);
        const t = await renderForTest(<e.Slider {...edits} labelPlacement="none" style={{ width: 200 }}/>);
        await t.press('Tab');
        const box = (t.app as TuiSession).focused!.getContentBox();
        await t.mouse('down', box.x, box.y);
        await t.mouse('move', box.x + box.width - 1, box.y);
        expect(edits.value.get()).toBe(50);
        await t.mouse('up', box.x + box.width - 1, box.y);
        await t.mouse('down', box.x, box.y);
        await t.press('Escape');
        await t.mouse('up', box.x, box.y);
        expect([edits.value.get(), log]).toEqual([100, [[0, false], [100, false], [100, true], ['set', 100],
                                                       [0, false], [100, false]]]);
        t.app.exit();
    });

    test('with labels on the left, each field takes one row, and the controls line up', async () => {
        const t = await renderForTest(<Form placement="left"/>, { columns: 36, rows: 6 });
        expect(t.screen()).toBe([
            'Name            Tank 7',
            'Volume          1,500           L ▴▾',
            'Shape          ( ) cylinder  (•) box',
            'Heated         [x]',
        ].join('\n'));
    });

    test('with labels on top, a field takes three rows: the label, the control and a blank one', async () => {
        const t = await renderForTest(<Form placement="top"/>, { columns: 24, rows: 12 });
        expect(t.lines().slice(0, 6)).toEqual(['Name', ' Tank 7', '', 'Volume', ' 1,500              L ▴▾', '']);
    });

    test('with labels in the border, the fields\' frames join into one grid of two rows per field', async () => {
        const t = await renderForTest(<Form placement="border"/>, { columns: 24, rows: 12 });
        expect(t.screen()).toBe([
            '┌─Name─────────────────┐',
            '│Tank 7                │',
            '├─Volume───────────────┤',
            '│1,500             L ▴▾│',
            '├─Shape────────────────┤',
            '│( ) cylinder  (•) box │',
            '├─Heated───────────────┤',
            '│[x]                   │',
            '└──────────────────────┘',
        ].join('\n'));
    });

    test('a TextBox stores what is typed, keeps unparseable text with its error, and Escape reverts it',
         async () => {
        const count = holdValue(1);
        const t = await renderForTest(
            <e.TextBox<number> label="Count" value={count} autoFocus
                               parse={text => /^\d+$/.test(text) ? Number(text) : new Error('Digits only')}/>,
            { columns: 30, rows: 3 });
        // (The caret starts at the end)
        await t.press('Backspace');
        await t.type('42');
        expect(count.get()).toBe(42);
        await t.type('x');
        expect([count.get(), t.lines()[1].trim()]).toEqual([42, 'Digits only']);
        await t.press('Escape');
        expect(t.lines()[0]).toBe('Count           42');
    });

    test('Ctrl+H deletes in a text box (it hovers elsewhere), and pasted text is inserted at the caret',
         async () => {
        const name = holdValue('ab');
        const t = await renderForTest(<e.TextBox label="Name" value={name} autoFocus/>, { columns: 30, rows: 3 });
        await t.press('End', 'Ctrl+H');
        await t.paste('c d');
        await t.press('Home', 'ArrowRight', 'Shift+ArrowRight', 'Delete');
        expect(name.get()).toBe('a d');
    });

    test('a NumberBox steps with arrow keys and its ▴▾ cells', async () => {
        const volume = holdValue(5);
        const t = await renderForTest(<e.NumberBox label="Volume" value={volume} step={1} autoFocus/>,
                                      { columns: 30, rows: 3 });
        await t.press('ArrowUp', 'ArrowUp');
        expect(volume.get()).toBe(7);
        const row = t.lines()[0];
        await t.click(row.indexOf('▾'), 0);
        expect(volume.get()).toBe(6);
    });

    test('a CheckBox toggles with Space and clicks; radio buttons move the choice with arrow keys', async () => {
        const heated = holdValue(false), shape = holdValue('cylinder');
        const t = await renderForTest(<c.FlexCol>
            <e.CheckBox label="Heated" value={heated} autoFocus/>
            <e.RadioGroup label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>
        </c.FlexCol>, { columns: 30, rows: 6 });
        await t.press('Space');
        expect(heated.get()).toBe(true);
        await t.click(t.lines()[0].indexOf('['), 0);
        expect(heated.get()).toBe(false);
        await t.press('Tab', 'ArrowDown', 'ArrowDown');
        expect(shape.get()).toBe('box');
        expect(t.lines().slice(1, 4).map(line => line.trim())).toEqual(['Shape          ( ) cylinder', '( ) sphere',
                                                                       '(•) box']);
    });

    test('Bug_2026_12_27: an empty text field is a row tall, like a browser\'s input', async () => {
        let buffer: CellBuffer | undefined;
        const t = await renderForTest(<c.FlexCol>
            {(['top', 'left', 'border'] as const).map(placement =>
                <e.TextBox key={placement} label={placement} labelPlacement={placement} value={holdValue('')}/>)}
            <e.NumberBox label="number" value={holdValue<number | undefined>(undefined)}/>
            end
        </c.FlexCol>, { columns: 30, rows: 10, onFrame: frame => buffer = frame.buffer });
        expect(t.screen()).toBe([
            'top',
            '',
            '',
            'left',
            '┌─border─────────────────────┐',
            '│                            │',
            '└────────────────────────────┘',
            'number',
            'end',
        ].join('\n'));
        // Each field's row is in the field color, unlike the page behind it
        const page = buffer!.get(28, 0)!.bg;
        expect([1, 3, 5, 7].map(y => buffer!.get(28, y)!.bg !== page)).toEqual([true, true, true, true]);
        t.app.exit();
    });

    test.each(['#101010', '#ffffff'])('Bug_2026_12_24: focused choice labels on %s', async background => {
        let buffer: CellBuffer | undefined;
        const t = await renderForTest(<c.FlexCol>
            <e.CheckBox label="Heated" labelAfter value={holdValue(false)}/>
            <e.Switch label="Alarms" labelAfter value={holdValue(true)}/>
            <e.RadioGroup label="Shape" value={holdValue('box')} list={['cylinder', 'box']}/>
            <e.SegmentedControl label="Size" value={holdValue('small')} list={['small', 'large']}/>
            <e.ToggleButtons label="Style" value={holdValue<readonly string[]>(['bold'])} list={['bold', 'italic']}/>
        </c.FlexCol>, { background, columns: 40, rows: 10, onFrame: frame => buffer = frame.buffer });
        for (const label of ['Heated', 'Alarms', 'box', 'small', 'bold']) {
            const before = getLook(label);
            await t.press('Tab');
            const after = getLook(label);
            expect([label, before.isUnderlined, after.isUnderlined, after.bg !== before.bg])
                .toEqual([label, false, true, true]);
        }
        t.app.exit();

        function getLook(label: string) {
            const lines = t.lines(), y = lines.findIndex(line => line.includes(label));
            const cell = buffer!.get(lines[y].indexOf(label), y)!;
            return { isUnderlined: !!(cell.attrs & Attr.Underline), bg: cell.bg };
        }
    });

    test.each(['#101010', '#ffffff'])('Bug_2026_12_25: focus look on %s', async background => {
        let buffer: CellBuffer | undefined;
        const t = await renderForTest(<c.FlexCol>
            <m.Button>Save</m.Button>
            <m.Link href="https://example.com">Visit</m.Link>
            <e.Stepper label="Count" value={holdValue(5)}/>
            <e.Slider label="Level" value={holdValue(50)}/>
            <c.Expander title="Details">Contents</c.Expander>
        </c.FlexCol>, { background, columns: 40, rows: 10, onFrame: frame => buffer = frame.buffer });
        try {
            for (const label of ['Save', 'Visit', '▴', '━', 'Details']) {
                const lines = t.lines(), y = lines.findIndex(line => line.includes(label));
                const x = lines[y].indexOf(label), before = buffer!.get(x, y)!;
                await t.press('Tab');
                const after = buffer!.get(x, y)!;
                // (A Button keeps its face: its frame shows the focus; see the next test)
                expect.soft([label, !!(after.attrs & Attr.Underline), after.bg !== before.bg])
                    .toEqual([label, true, label !== 'Save']);
            }
        } finally {
            t.app.exit();
        }
    });

    test.each(['#101010', '#ffffff'])('Bug_2026_12_26: a focused part of a field (a unit picker, a reveal button) '
                                      + 'looks unlike the focused text, on %s', async background => {
        let buffer: CellBuffer | undefined;
        const t = await renderForTest(<c.FlexCol>
            <e.NumberBox label="Volume" value={holdValue(1.5)} step={1}
                         atEnd={<e.Select label="Unit" labelPlacement="none" value={holdValue('gal')}
                                          list={['gal', 'm³']}/>}/>
            <e.TextBox label="Code" value={holdValue('hunter2')} isPassword/>
        </c.FlexCol>, { background, columns: 40, rows: 4, onFrame: frame => buffer = frame.buffer });
        try {
            const unfocused = [getBackground('1.5'), getBackground('•••')];
            await t.press('Tab');
            const focusedText = getBackground('1.5');
            expect(focusedText).not.toBe(unfocused[0]);
            // (A NumberBox's stepper is not in the Tab order: arrow keys step the value)
            // The reveal button's face is the text of its icon
            const reveal = Visibility.terminalText;
            for (const part of ['gal', reveal]) {
                await t.press(...(part === reveal ? ['Tab', 'Tab'] : ['Tab'])); // past the password's text
                const text = part === reveal ? '•••' : '1.5', partBackground = getBackground(part);
                expect.soft([part, getBackground(text), partBackground !== getBackground(text)])
                    .toEqual([part, unfocused[text === '1.5' ? 0 : 1], true]);
            }
            await t.press('Shift+Tab');
            expect(getBackground('•••')).not.toBe(unfocused[1]);
            await t.press('Shift+Tab', 'Shift+Tab');
            expect(getBackground('1.5')).toBe(focusedText);
        } finally {
            t.app.exit();
        }

        function getBackground(text: string) {
            const lines = t.lines(), y = lines.findIndex(line => line.includes(text));
            return buffer!.get(lines[y].indexOf(text), y)!.bg;
        }
    });

    test.each([0x101010, 0xffffff])('a Button clicks with Enter, Space and the mouse; its thin frame is dim, and '
                                    + 'focus brightens it (not the face) and wins the column between two frames, '
                                    + 'on %s', async background => {
        let clicks = 0, buffer: CellBuffer | undefined;
        const t = await renderForTest(<c.FlexRow style={{ padding: '20px 10px' }}>
            <m.Button onClick={() => clicks++}>Save</m.Button>
            <m.Button>Undo</m.Button>
        </c.FlexRow>, { columns: 20, rows: 3, background: '#' + background.toString(16).padStart(6, '0'),
                        onFrame: frame => buffer = frame.buffer });
        // The later frame gets the column between them, other things being equal
        expect(t.lines()).toEqual([' ▁▁▁▁▁▁ ▁▁▁▁▁▁', '▕ Save ▕ Undo ▏', ' ▔▔▔▔▔▔ ▔▔▔▔▔▔']);
        const [ring, face] = [buffer!.get(1, 0)!.fg, buffer!.get(1, 1)!.bg];
        await t.press('Tab');
        expect(t.lines()).toEqual([' ▁▁▁▁▁▁ ▁▁▁▁▁▁', '▕ Save ▏ Undo ▏', ' ▔▔▔▔▔▔ ▔▔▔▔▔▔']);
        const [focusRing, focusedFace] = [buffer!.get(1, 0)!.fg, buffer!.get(1, 1)!.bg];
        // Unfocused, the frame lies between the face and the background; focused, it is farther from the
        // background than the face is
        const distance = (a: number, b: number) =>
            [16, 8, 0].reduce((sum, shift) => sum + Math.abs((a >> shift & 255) - (b >> shift & 255)), 0);
        expect([distance(ring, background) < distance(face, background), distance(ring, face) > 0,
                distance(focusRing, background) > distance(face, background), focusedFace])
            .toEqual([true, true, true, face]);
        await t.press('Enter', 'Space');
        await t.click(3, 1);
        expect(clicks).toBe(3);
    });

    test('F1 shows the focused field\'s tooltip, and F1 again hides it', async () => {
        const t = await renderForTest(<e.TextBox label="Name" value={holdValue('')} tooltip="A unique name" autoFocus/>,
                                      { columns: 40, rows: 6 });
        expect(t.screen()).not.toContain('A unique name');
        await t.press('F1');
        expect(t.screen()).toContain('A unique name');
        await t.press('F1');
        expect(t.screen()).not.toContain('A unique name');
    });

    test('moving the mouse over ⓘ shows its bubble, and moving away hides it', async () => {
        const t = await renderForTest(<e.TextBox label="Name" value={holdValue('')} tooltip="A unique name"/>,
                                      { columns: 40, rows: 6 });
        const y = t.lines().findIndex(line => line.includes('ⓘ'));
        await t.mouse('move', t.lines()[y].indexOf('ⓘ'), y, -1);
        expect(t.screen()).toContain('A unique name');
        await t.mouse('move', 0, 5, -1);
        expect(t.screen()).not.toContain('A unique name');
    });

    test('an h1 has double lines above and below; h2 a heavy line and h3 a light one below', async () => {
        // (In a Div, margins collapse as in CSS: one blank row before each heading)
        const t = await renderForTest(<c.Div>
            <m.Heading level={1}>One</m.Heading>
            <m.Heading level={2}>Two</m.Heading>
            <m.Heading level={3}>Three</m.Heading>
            <m.Heading level={4}>Four</m.Heading>
        </c.Div>, { columns: 8, rows: 14 });
        expect(t.screen()).toBe(['', '════════', 'One', '════════', '', 'Two', '━━━━━━━━', '', 'Three', '────────', '',
                                 'Four']
            .join('\n'));
    });

    // Yoga, unlike browsers, shrinks flex items below their content (no `min-width: auto`), so
    // the head's flex bases are `auto`; with 0, these fields collapsed

    test('fields with labels on top, side by side, are as wide as their controls', async () => {
        const t = await renderForTest(<c.FlexRow gap={16}>
            <e.SegmentedControl label="Labels" labelPlacement="top" value={holdValue('left')}
                                list={['left', 'top', 'border', 'none']}/>
            <e.SegmentedControl label="Tooltips" labelPlacement="top" value={holdValue('infotip')}
                                list={['infotip', 'title']}/>
        </c.FlexRow>, { columns: 50, rows: 2 });
        expect(t.lines()).toEqual(['Labels                     Tooltips', ' left  top  border  none    infotip  title']);
    });

    test("an editor in a field's adornment shows", async () => {
        const unit = holdValue('L');
        const t = await renderForTest(<c.FlexCol>
            <e.NumberBox label="Volume" value={holdValue(1.5)}
                         atEnd={<e.Select value={unit} list={['L', 'm³']} labelPlacement="none" label="Unit"/>}/>
            <e.TextBox label="Name" value={holdValue('x')}
                       atEnd={<e.CheckBox value={holdValue(true)} labelPlacement="none" label="Check"/>}/>
        </c.FlexCol>, { columns: 50, rows: 2 });
        expect(t.lines()).toEqual(['Volume          1.5                           L ▾',
                                   'Name            x                             [x]']);
    });

    test('inline, the app stops growing at the screen\'s height, where a Scroller scrolls the rest', async () => {
        const t = await renderForTest(<c.Scroller sizing="fit" direction="vertical">
            {[1, 2, 3, 4, 5, 6].map(i => <c.Div key={i}>Line {i}</c.Div>)}
        </c.Scroller>, { columns: 12, rows: 3, inline: true });
        expect(t.lines()).toEqual(['Line 1     ▲', 'Line 2     █', 'Line 3     ▼']);
    });

    test('a tab panel taller than its room scrolls', async () => {
        const rows = <c.FlexCol>
            {[0, 1, 2, 3, 4, 5].map(i => <e.TextBox key={i} label={'Row ' + i} value={holdValue('v' + i)}/>)}
        </c.FlexCol>;
        const t = await renderForTest(<c.FlexCol>
            <c.Tabs tabs={[{ id: 'a', label: 'A', content: rows }]} selected={holdValue('a')}
                    style={{ height: 120, border: '1px solid #888' }}/>
            <m.Span>After</m.Span>
        </c.FlexCol>, { columns: 30, rows: 8 });
        expect(t.lines().slice(3, 8)).toEqual(['│ Row 0           v0        ▲│', '│ Row 1           v1        ▼│',
                                               '└────────────────────────────┘', 'After', '']);
    });
});
