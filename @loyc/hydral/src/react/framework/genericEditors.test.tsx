/// <reference lib="dom" />
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import type { NumberEditorProps, SelectionMode } from '../contracts/contracts.js';
import { e, initUi, type Editors, type Head } from './registry.js';
// Declare e.Date etc. without running the modules, so that their entries are missing
import type {} from '../widgets/plain.js';

const saved = { e: { ...e } };
const defaults = {
    Boolean: 'Switch', Number: 'NumberBox', String: 'TextBox', Choice: 'Select', MultiChoice: 'ToggleButtons',
    Date: 'DateBox', Time: 'TimeBox', DateTime: 'DateTimeBox', Color: 'ColorSelect',
} satisfies Partial<Record<keyof Editors, keyof Editors>>;
/** A head whose widgets show their names and, if it has one, their `max`. */
const fakeHead: Head = {
    e: Object.fromEntries([...Object.values(defaults), 'Slider', 'CheckBox'].map(name =>
        [name, (p: { max?: number }) => name + (p.max ?? '')])),
};
const flag = holdValue(true), count = holdValue(5);

beforeEach(() => initUi({ heads: fakeHead }));
afterEach(() => {
    initUi({ heads: saved });
    cleanup();
});

test.each(Object.entries(defaults))('T101 e.%s renders e.%s by default', (generic, target) => {
    const Generic = Reflect.get(e, generic);
    expect(getText(<Generic/>)).toBe(target);
});

test('T102 a generic editor passes its props on, and follows the replacement of the widget that it renders', () => {
    expect(getText(<e.Number value={count} max={9}/>)).toBe('NumberBox9');
    initUi({ heads: [fakeHead, { e: { NumberBox: () => 'mine' } }] });
    expect(getText(<e.Number value={count}/>)).toBe('mine');
});

test('T103 an app can change a default, before or after a head, even depending on the props', () => {
    const overrides: Head = { e: {
        Boolean: p => <e.CheckBox {...p}/>,
        Number: p => p.max === undefined ? <e.NumberBox {...p}/> : <e.Slider {...p}/>,
    } };
    for (const heads of [[fakeHead, overrides], [overrides, fakeHead]]) {
        initUi({ heads: [saved, ...heads] });
        expect([<e.Boolean value={flag}/>, <e.Number value={count}/>, <e.Number value={count} max={9}/>].map(getText))
            .toEqual(['CheckBox', 'NumberBox', 'Slider9']);
    }
});

test('T104 a generic editor takes the props of every standard editor of its type, and no others', () => {
    const common: NumberEditorProps = { value: count };
    render(<>
        <e.Number {...common} hideValue/>
        <e.String value={holdValue('')} placeholder="Name"/>
        <e.Choice value={holdValue('a')} list={['a', 'b']} searchable noneValue=""/>
        <e.Color value={holdValue('#fff')} allowTransparent/>
    </>);
    // @ts-expect-error A TextArea would show the password
    <e.String value={holdValue('')} isPassword/>;
    // @ts-expect-error A TextArea would not show the unit
    <e.String value={holdValue('')} unit="kg"/>;
    // @ts-expect-error A Switch has no `min`
    <e.Boolean value={flag} min={0}/>;
    // @ts-expect-error `e.Number` does not edit strings
    <e.Number value={holdValue('')}/>;
    // @ts-expect-error The options are required
    <e.Choice value={holdValue('a')}/>;
});

test('T109 a ListBox can be the default editor of a choice or of several', () => {
    const several = holdValue(['a']), selMode: SelectionMode = several.get().length > 0 ? 'multi' : 'single';
    initUi({ heads: { e: {
        ListBox: p => p.selection ? 'several' : p.value ? 'one' : 'none',
        Choice: p => <e.ListBox {...p}/>,
        MultiChoice: ({ value, ...p }) => <e.ListBox {...p} selection={value}/>,
    } } });
    expect(getText(<e.Choice value={holdValue('a')} list={['a', 'b']}/>)).toBe('one');
    expect(getText(<e.MultiChoice value={several} list={['a', 'b']}/>)).toBe('several');
    expect(getText(<e.ListBox selection={several} selMode={selMode} list={['a', 'b']}/>)).toBe('several');
    e.Choice = e.ListBox;
    const optional = holdValue<string | undefined>('a');
    expect(getText(<e.Choice value={optional} list={['a', 'b']} noneLabel="(Any)"/>)).toBe('one');
    // @ts-expect-error `value` cannot hold undefined, so the "(None)" option needs a `noneValue`
    <e.ListBox value={holdValue('a')} list={['a', 'b']} noneLabel="(Any)"/>;
    // @ts-expect-error An empty `selection` already means none
    <e.ListBox selection={several} list={['a', 'b']} noneLabel="(Any)"/>;
    // @ts-expect-error `value` holds one option
    <e.ListBox value={several} list={['a', 'b']}/>;
    // @ts-expect-error `selection` holds an array
    <e.ListBox selection={holdValue('a')} list={['a', 'b']}/>;
    // @ts-expect-error `selMode="multi"` requires `selection`
    <e.ListBox value={holdValue('a')} list={['a', 'b']} selMode="multi"/>;
    // @ts-expect-error A list has one holder
    <e.ListBox value={holdValue('a')} selection={several} list={['a', 'b']}/>;
});

test('T105 the generic editor of a plain widget whose module was not imported says which module to import', () => {
    initUi({ heads: saved });
    expect(() => render(<e.Date value={holdValue(new Date())}/>))
        .toThrow("e.DateBox is missing: import '@loyc/hydral/react/dateBox'");
});

function getText(element: React.ReactElement): string | null {
    return render(element).container.textContent;
}
