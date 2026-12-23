// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import Visibility from '@loyc/hydral-icons/Visibility';
import VisibilityOff from '@loyc/hydral-icons/VisibilityOff';
import type { ReactNode } from 'react';
import { beforeAll, describe, expect, test } from 'vitest';

import type { TuiOptions } from '../host/session.js';
import { alignEnd, renderForTest } from '../host/testing.js';
import { tuiHead } from './head.js';

beforeAll(() => initUi({ heads: tuiHead }));

describe('T92 password boxes, progress bars, images and links', () => {
    test('a password box shows a bullet per character and stores the real text; its eye reveals it', async () => {
        // The text of the reveal button's icon ends the row
        const endWith = (start: string, isHidden: boolean) =>
            alignEnd(start, (isHidden ? Visibility : VisibilityOff).terminalText, 24);
        const password = holdValue('abc');
        const t = await renderInColumn(<e.TextBox label="Password" value={password} isPassword/>);
        expect(t.screen()).toBe(endWith('Password    •••', true));
        await t.press('Tab', 'End');
        await t.type('d');
        expect([password.get(), t.screen()]).toEqual(['abcd', endWith('Password    ••••', true)]);
        await t.press('Tab', 'Enter');
        expect(t.screen()).toBe(endWith('Password    abcd', false));
    });

    test('an Icon shows its terminal text, or its emoji in a terminal that shows emoji', async () => {
        const clock = { terminalText: '◷', terminalEmoji: '⏰', layers: [{ d: 'M0 0h24v24z' }] };
        const row = <c.FlexRow>
            <m.Icon icon={clock}/>
            <m.Icon icon={{ ...clock, terminalEmoji: undefined }}/>
        </c.FlexRow>;
        expect(await getScreen({})).toBe('◷ ◷');
        expect(await getScreen({ emoji: true })).toBe('⏰ ◷');
        // By default, from environment variables of terminals known to show emoji
        expect(await getScreen({ emoji: undefined, env: { TERM_PROGRAM: 'WezTerm' } })).toBe('⏰ ◷');
        expect(await getScreen({ emoji: undefined, env: { TERM: 'xterm-256color' } })).toBe('◷ ◷');

        async function getScreen(options: TuiOptions) {
            const t = await renderForTest(row, { columns: 10, rows: 1, ...options });
            const screen = t.screen();
            t.app.exit();
            return screen;
        }
    });

    test('a password box with isPassword="alwaysHide" has no button to reveal it', async () => {
        const t = await renderInColumn(<e.TextBox label="PIN" value={holdValue('1234')} isPassword="alwaysHide"/>);
        expect(t.screen()).toBe('PIN         ••••');
    });

    test('a ProgressBar fills its width with full blocks, then a partial block to the nearest eighth', async () => {
        const t = await renderInColumn(<>
            <m.ProgressBar value={0.55}/>
            <m.ProgressBar value={30} max={40} style={{ width: 80 }}/>
            <m.ProgressBar value={2}/>
        </>);
        expect(t.lines().slice(0, 3)).toEqual(['█████████████▊', '██████', '█████████████████████████']);
    });

    test('an Image shows its alt text in brackets, cut off at its width', async () => {
        const t = await renderInColumn(<>
            <m.Image src="tank.png" alt="A tank"/>
            <m.Image src="tank.png" alt="A tank" style={{ width: 50, height: 40 }}/>
        </>);
        expect(t.lines().slice(0, 3)).toEqual(['[A tank]', '[A t…', '']);
    });

    test('a Link is a hyperlink (OSC 8) that takes the focus, and Enter clicks it', async () => {
        const clicks: string[] = [];
        const t = await renderInColumn(<c.Div>
            See <m.Link href="https://loyc.net" onClick={() => clicks.push('click')}>the site</m.Link>.
        </c.Div>);
        expect(t.screen()).toBe('See the site.');
        expect(t.output).toMatch(/\x1b]8;;https:\/\/loyc\.net\x1b\\the site(\x1b\[[\d;]*m)?\x1b]8;;\x1b\\\./);
        await t.press('Tab', 'Enter');
        expect(clicks).toEqual(['click']);
    });
});

/** Renders `content` in a column 25 cells wide, with labels 10 cells wide. */
function renderInColumn(content: ReactNode) {
    return renderForTest(<c.FlexCol style={{ width: 250, '--h-label-width': '100px' }}>{content}</c.FlexCol>,
                         { columns: 30, rows: 6 });
}
