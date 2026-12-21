// @vitest-environment node
import '@loyc/hydra/react/dateTimeBox';

import { getLanguage, holdValue, msPerMinute, setLanguage } from '@loyc/hydra';
import { c, e, initUi } from '@loyc/hydra/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';

import { renderForTest, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

// The plain date and time boxes (imported above, as an app would) in the terminal head

const defaultLanguage = getLanguage();
const terminals: TestTerminal[] = [];
beforeAll(() => initUi({ heads: tuiHead, language: 'en-US' }));
afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});
afterAll(() => setLanguage(defaultLanguage));

describe('T98 plain date and time boxes in the terminal', () => {
    test('ArrowDown in a DateBox opens a calendar of its month, where arrow keys and Enter choose a day', async () => {
        const date = holdValue(new Date(Date.UTC(2026, 11, 21)));
        const t = await renderInColumn(<e.DateBox label="Date" value={date}/>);
        expect(t.screen()).toBe('Date        12/21/2026                ▦');
        await t.press('Tab', 'ArrowDown');
        expect(t.screen()).toBe([
            'Date        12/21/2026                ▦',
            '      ┌──────────────────────────────────┐',
            '      │ ‹        December 2026        ›  │',
            '      │ S    M    T    W    T    F    S  │',
            '      │           1    2    3    4    5  │',
            '      │ 6    7    8    9    10   11   12 │',
            '      │ 13   14   15   16   17   18   19 │',
            '      │ 20   21   22   23   24   25   26 │',
            '      │ 27   28   29   30   31           │',
            '      └──────────────────────────────────┘',
        ].join('\n'));
        await t.press('ArrowRight', 'ArrowDown', 'Enter');
        expect([date.get(), t.screen()]).toEqual([new Date(Date.UTC(2026, 11, 29)),
                                                 'Date        12/29/2026                ▦']);
    });

    test('a TimeBox lists times from the nearest one; Enter on a DateTimeBox\'s day opens its times', async () => {
        const t = await renderInColumn(<>
            <e.TimeBox label="Time" value={holdValue(870 * msPerMinute)}/>
            <e.DateTimeBox label="When" value={holdValue(new Date(2026, 11, 21, 14, 30))}/>
        </>);
        expect(t.lines().slice(0, 2)).toEqual(['Time        2:30 PM                   ◷',
                                               'When        12/21/2026 2:30 PM     ▦  ◷']);
        await t.press('Tab', 'ArrowDown');
        expect(t.lines().slice(1, 4)).toEqual(['When        12/21/2026 2:30 PM┌──────────┐',
                                               '                              │ 10:00 AM │',
                                               '                              │ 10:30 AM │']);
        expect(t.lines()[11]).toBe('                              │ 2:30 PM  │');
        await t.press('Tab', 'ArrowDown', 'Enter');
        expect(t.screen()).toContain('│ 2:30 PM  │');
        await t.press('ArrowDown', 'Enter');
        expect(t.lines()[1]).toBe('When        12/21/2026 3:00 PM     ▦  ◷');
    });
});

/** Renders `content` in a column 40 cells wide, with labels 10 cells wide, in a terminal that exits
 *  after the test. */
async function renderInColumn(content: ReactNode) {
    const terminal = await renderForTest(
        <c.FlexCol style={{ width: 400, '--h-label-width': '100px' }}>{content}</c.FlexCol>, { columns: 42, rows: 14 });
    terminals.push(terminal);
    return terminal;
}
