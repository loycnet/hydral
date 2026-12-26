import { holdTree, holdValue, makeReactiveState, type ReactivityAdapter } from '@loyc/hydral';
import { c, e, initUi, reactive, simpleReactivityAdapter } from '@loyc/hydral/react';
import type { AnyComponent } from '@loyc/hydral/impl';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { htmlHead } from './head.js';

// Performance budgets: these tests count work instead of timing it, so that they give the same
// result on any machine. If a change raises a count, find out why before you change the number.

/** How many times each `reactive` widget has rendered, by its name. */
let renders: Record<string, number> = {};
const countingAdapter: ReactivityAdapter = {
    ...simpleReactivityAdapter,
    observer<F extends (props: never) => unknown>(component: F): F {
        const render = component as AnyComponent;
        return simpleReactivityAdapter.observer(((props: never) => {
            renders[component.name] = (renders[component.name] ?? 0) + 1;
            return render(props);
        }) as F);
    },
};

beforeEach(() => {
    renders = {};
    initUi({ heads: htmlHead, reactivity: countingAdapter });
});
afterEach(cleanup);

test('T114 editing one of 100 fields renders that field alone', () => {
    const names = Array.from({ length: 100 }, (_, i) => 'field' + i);
    const held = holdTree(makeReactiveState(Object.fromEntries(names.map(name => [name, '']))));
    const Form = reactive(function Form() {
        return <c.FlexCol>{names.map(name => <e.TextBox key={name} label={name} value={held[name]}/>)}</c.FlexCol>;
    });
    render(<Form/>);
    expect(renders).toEqual({ Form: 1, FlexCol: 1, TextBox: 100, FieldEditorFrame: 100 });
    renders = {};
    fireEvent.change(screen.getByLabelText('field7'), { target: { value: 'x' } });
    expect(renders).toEqual({ TextBox: 1, FieldEditorFrame: 1 });
});

test('T115 moving the cursor in a list of 10,000 options formats only the options shown', () => {
    const list = Array.from({ length: 10000 }, (_, i) => 'Item ' + i), getLabel = vi.fn((item: string) => item);
    const item = makeReactiveState({ value: 'Item 0' });
    render(<e.ListBox label="Items" list={list} getLabel={getLabel} value={holdTree(item).value}/>);
    fireEvent.focus(screen.getByRole('listbox'));
    getLabel.mockClear();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' });
    expect(item.value).toBe('Item 1');
    expect(getLabel.mock.calls.length).toBeLessThan(100);
});

test('T116 a letter typed in the search box of a Select searches 10,000 options at most twice', () => {
    const list = Array.from({ length: 10000 }, (_, i) => 'Item ' + i), getLabel = vi.fn((item: string) => item);
    render(<e.Select label="Item" list={list} getLabel={getLabel} value={holdValue('Item 0')}/>);
    fireEvent.click(screen.getByRole('combobox'));
    getLabel.mockClear();
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: '9' } });
    expect(getLabel.mock.calls.length).toBeLessThan(2.1 * list.length);
});
