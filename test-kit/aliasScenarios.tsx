import { holdValue, Message } from '@loyc/hydral';
import { e, initUi, type Head } from '@loyc/hydral/react';
import type { ReactNode } from 'react';
import { afterAll, describe, expect, test } from 'vitest';

import type { Driver } from './driver.js';

/** What an alias must do, whichever standard editor renders it. */
interface AliasCase {
    widgets: string[];
    value: unknown;
    /** Props that the widgets must honor, and props that they may ignore. */
    props?: object;
    /** What the editor must show before the edit. */
    shows?: string;
    /** Edits the value, unless the editor is read-only. */
    edit?(d: Driver): Promise<void>;
    /** The value after the edit. */
    edited?: unknown;
}

const list = ['oil', 'water'];
const aliases: Record<string, AliasCase> = {
    Boolean: { widgets: ['Switch', 'CheckBox'], value: false, props: { labelAfter: true },
               edit: d => d.click('Field'), edited: true },
    Number: { widgets: ['NumberBox', 'Slider', 'Stepper'], value: 5, props: { unit: 'kg' }, shows: 'kg' },
    String: { widgets: ['TextBox', 'TextArea'], value: 'a', edit: d => d.change('Field', 'b'), edited: 'b' },
    // The first click opens a searchable Select, and changes nothing in the other editors
    Choice: { widgets: ['Select', 'RadioGroup', 'SegmentedControl', 'ListBox'], value: 'oil',
              props: { list, noneLabel: '(Any)', searchable: true }, shows: 'oil',
              edit: d => clickIfShown(d, 'oil', '(Any)'), edited: undefined },
    MultiChoice: { widgets: ['ToggleButtons', 'CheckBoxGroup'], value: ['oil'], props: { list }, shows: 'water',
                   edit: d => d.click('water'), edited: list },
};
const cases = Object.entries(aliases).flatMap(([alias, c]) => c.widgets.map(widget => [alias, widget, c] as const));

export function describeAliases(head: Head, d: Driver) {
    describe('T113 an app can change the widget of an alias without losing required behavior', () => {
        afterAll(() => initUi({ heads: head }));

        test.each(cases)('e.%s as an e.%s', async (alias, widget, { value, props, shows = '', edit, edited }) => {
            initUi({ heads: [head, { e: { [alias]: Reflect.get(e, widget) } }] });
            const Alias: (props: Record<string, unknown>) => ReactNode = Reflect.get(e, alias);
            for (const readOnly of [false, true]) {
                const held = holdValue(value);
                await d.render(<Alias {...props} label="Field" value={held} readOnly={readOnly}
                                      messages={[new Message('Too heavy')]}/>);
                expect(d.text()).toContain(shows);
                expect(d.text()).toContain('Too heavy');
                await edit?.(d);
                expect(held.get()).toEqual(edit && !readOnly ? edited : value);
            }
        });

        test('a Slider whose value is undefined shows no thumb, and tells screen readers "(None)"', async () => {
            const level = holdValue<number | undefined>(undefined);
            await d.render(<e.Slider label="Level" value={level} blank={undefined}/>);
            expect(getSliderText()).toMatch(d.dom ? /^\(None\)$/ : /^[^●]*$/);
            level.set(5);
            await d.render(<e.Slider label="Level" value={level} blank={undefined}/>);
            expect(getSliderText()).toMatch(d.dom ? /^5?$/ : /●/);
        });
    });

    /** Gets what a Slider tells screen readers in place of its number, or how a terminal shows it. */
    function getSliderText() {
        return d.dom ? d.dom.screen.getByRole('slider').getAttribute('aria-valuetext') ?? '' : d.text();
    }
}

async function clickIfShown(d: Driver, ...texts: string[]) {
    for (const text of texts) {
        if (d.text().includes(text))
            await d.click(text);
    }
}
