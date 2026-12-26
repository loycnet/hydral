// @vitest-environment node
import { expect, test } from 'vitest';

import { readWidgets } from '../scripts/readWidgets.js';

const { widgets, aliases } = readWidgets();

test('every widget has a description and an example', () => {
    expect(widgets.length).toBeGreaterThan(50);
    const incomplete = [...widgets, ...aliases].filter(widget => !widget.description || !widget.examples.length);
    expect(incomplete.map(widget => widget.name)).toEqual([]);
});

test('the first example of every editor shows it in one line of at most 94 characters', () => {
    const editors = [...widgets, ...aliases].filter(widget => widget.registry === 'e');
    const others = editors.filter(({ name, examples }) => !examples[0].split('\n')
        .map(line => line.replace(/^ *(return )?|;$/g, ''))
        .some(jsx => jsx.startsWith(`<e.${name} `) && jsx.endsWith('/>') && jsx.length <= 94));
    expect(others.map(widget => widget.name)).toEqual([]);
});

test('aliases are apart from the widgets', () => {
    expect(aliases.map(alias => alias.name).sort()).toEqual(
        ['Boolean', 'Choice', 'Color', 'Date', 'DateTime', 'MultiChoice', 'Number', 'String', 'Time']);
    expect(widgets.filter(widget => aliases.some(alias => alias.name === widget.name))).toEqual([]);
});

test('props are in groups: own ones, those of heads, then those of ever more common interfaces', () => {
    const { own, groups, links } = getProps('Select');
    expect(own.map(prop => prop.name)).toEqual(['searchable?']);
    const names = groups.map(group => group.from ?? group.head!.packageName);
    expect(names.slice(0, 4)).toEqual(['@loyc/hydral-html', '@loyc/hydral-tui', 'NoneOptionProps', 'ChoiceEditorProps']);
    expect(names.slice(-3)).toEqual(['ElementProps', 'ElementAccessibilityProps', 'ElementEventProps']);
    expect(groups.filter(group => group.head).every(group => group.isCollapsed)).toBe(true);
    expect(groups.find(group => group.from === 'EditorProps')).toMatchObject({ isCollapsed: false });
    expect(links.ChoiceEditorProps).toBe('/api/@loyc/hydral/react/interfaces/ChoiceEditorProps');
});

test('reads the type and description of a prop', () => {
    expect(getProps('Slider').groups.flatMap(group => group.props).concat(getProps('Slider').own)
        .find(prop => prop.name === 'value')).toEqual({
        name: 'value', type: 'ReadOnlyHolder<T>',
        description: 'The value. The editor is read-only if the holder has no `set` function.',
    });
});

test('shows types as they are for the widget, including props of some members of a union', () => {
    expect(getType('CheckBox', 'value')).toBe('ReadOnlyHolder<boolean>');
    expect(getType('ToggleButtons', 'preview?')).toMatch(/^\(value: readonly T\[\], .* => void$/);
    expect(getType('Select', 'noneValue?')).toBe('NoInfer<T>');
    expect(getType('ListBox', 'selMode?')).toBe('SelectionMode');
    expect(getType('ListBox', 'value?')).toBe('ReadOnlyHolder<T>');
    expect(getType('ListBox', 'preview?')).toMatch(/^\(\(value: T, .* => void\) \| \(\(value: readonly T\[\], .* => void\)$/);
    expect(getType('ListBox', 'selection?')).toBe('ReadOnlyHolder<readonly T[], T[]>');
    expect(getType('ListBox', 'list')).toBe('readonly T[]');
});

test('does not link a type of a head to a type of the core with the same name', () => {
    expect(getType('Button', 'muiButton?')).toContain('ButtonProps');
    expect(getProps('Button').links.ButtonProps).toBeUndefined();
});

function getType(widget: string, prop: string) {
    const { own, groups } = getProps(widget);
    return [...own, ...groups.flatMap(group => group.props)].find(p => p.name === prop)?.type;
}

function getProps(name: string) {
    return widgets.find(widget => widget.name === name)!.props;
}
