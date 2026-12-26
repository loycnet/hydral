import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import { logEdits } from '../../../../../test-kit/editLog.js';
import { holdProps, holdTree, holdValue, type Holder } from '../../holders/holders.js';
import { Unit } from '../../all-purpose/units.js';
import { Message, type ValidationIssues } from '../../all-purpose/validation.js';
import { IssueScope, IssuesContext, LabelPlacementContext, ReadOnlyContext, TooltipModeContext } from '../framework/contexts.js';
import type { NumberEditorProps, StringEditorProps } from '../contracts/contracts.js';
import {
    getChoice, getSliderValue, useEditorAction, useField, useNumberEditing, useTextEditing, type TextEditingOptions,
} from './editing.js';

test('Regression_2026_12_E: slider endpoints stay on the step grid', () => {
    expect(getSliderValue(1, 0, 98, 5)).toBe(95);
    expect(getSliderValue(1, 0, 0.3, 0.1)).toBe(0.3);
    expect(getSliderValue(1, 0.2, 0.3, 0.1)).toBe(0.3);
});

describe('T14 useTextEditing', () => {
    test('stores valid text immediately', () => {
        const { result, value } = renderTextEditing({ value: holdValue('a') });
        act(() => result.current.onTextChange('abc'));
        expect([value.get(), result.current.text, result.current.error]).toEqual(['abc', 'abc', undefined]);
    });

    test('keeps unparseable text with an error, and reverts it on blur', () => {
        const { result, value } = renderTextEditing({ value: holdValue(1), parse: parseInteger });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('x'));
        expect([value.get(), result.current.text, result.current.error?.message]).toEqual([1, 'x', 'Not an integer']);
        act(() => result.current.onBlur());
        expect([result.current.text, result.current.error]).toEqual(['1', undefined]);
    });

    test('with keepBadText, keeps the text after blur and shows the error only then', () => {
        const { result } = renderTextEditing({ value: holdValue(1), parse: parseInteger, keepBadText: true });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('x'));
        expect(result.current.error).toBeUndefined();
        act(() => result.current.onBlur());
        expect([result.current.text, result.current.error?.message]).toEqual(['x', 'Not an integer']);
    });

    test('Escape reverts unsaved text', () => {
        const { result } = renderTextEditing({ value: holdValue(1), parse: parseInteger });
        act(() => result.current.onTextChange('x'));
        let used = false;
        act(() => { used = result.current.onKey('Escape'); });
        expect([used, result.current.text, result.current.error]).toEqual([true, '1', undefined]);
    });

    test('shows an error thrown by set()', () => {
        const value: Holder<string> = { get: () => 'a', set: () => { throw 'Read-only today'; } };
        const { result } = renderTextEditing({ value });
        act(() => result.current.onTextChange('b'));
        expect([result.current.text, result.current.error?.message]).toEqual(['b', 'Read-only today']);
    });

    test('keeps typed text while focused, so reformatting does not move the caret', () => {
        const { result, value } = renderTextEditing({ value: holdValue(1), parse: parseNumber });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('1.50'));
        expect([value.get(), result.current.text]).toEqual([1.5, '1.50']);
        act(() => result.current.onBlur());
        expect(result.current.text).toBe('1.5');
    });

    test('shows a value changed elsewhere while focused, e.g. a box cleared after sending its text', () => {
        const { result, value, rerender } = renderTextEditing({ value: holdValue('') });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('Hello'));
        value.set('');
        rerender();
        expect(result.current.text).toBe('');
        act(() => result.current.onTextChange('x'));
        expect([value.get(), result.current.text]).toEqual(['x', 'x']);
    });

    test('drops unparseable text and its error when the value changes elsewhere', () => {
        const { result, value, rerender } = renderTextEditing({ value: holdValue(1), parse: parseInteger });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('x'));
        value.set(2);
        rerender();
        expect([result.current.text, result.current.error]).toEqual(['2', undefined]);
    });
});

describe('T15 useNumberEditing', () => {
    test('groups digits except while editing', () => {
        const { result } = renderNumberEditing({ value: holdValue(12345.6) });
        expect(result.current.text).toBe('12,345.6');
        act(() => result.current.onFocus());
        expect(result.current.text).toBe('12345.6');
    });

    test('converts through a Unit and accepts its typed suffix', () => {
        const bbl = new Unit('bbl', 6.28981, { decimals: 1 });
        const { result, value } = renderNumberEditing({ value: holdValue(1), unit: bbl });
        expect([result.current.text, result.current.unitText]).toEqual(['6.3', 'bbl']);
        act(() => result.current.onTextChange('62.8981 bbl'));
        expect(value.get()).toBeCloseTo(10);
    });

    test('checks min, max and integer', () => {
        const { result, value } = renderNumberEditing({ value: holdValue(5), min: 0, max: 10, integer: true });
        for (const [text, error] of [['-1', 'The minimum is 0'], ['11', 'The maximum is 10'],
                                     ['2.5', 'Please enter a whole number'], ['', 'Please enter a number']]) {
            act(() => result.current.onTextChange(text));
            expect(result.current.error?.message).toBe(error);
        }
        expect(value.get()).toBe(5);
    });

    test('stores `blank` when the text is erased', () => {
        const value = holdValue<number | undefined>(5);
        const { result } = renderHook(() => useNumberEditing({ value, blank: undefined }, 'en-US'));
        act(() => result.current.onTextChange(''));
        expect([value.get(), result.current.error]).toEqual([undefined, undefined]);
    });

    test('arrow keys step the value within min and max', () => {
        const { result, value } = renderNumberEditing({ value: holdValue(0.2), step: 0.1, max: 0.35 });
        act(() => { result.current.onKey('ArrowUp'); });
        expect(value.get()).toBe(0.3);
        act(() => { result.current.onKey('ArrowUp'); });
        expect(value.get()).toBe(0.35);
    });

    test('Regression_2026_12_DecimalsOverrideUnitPrecision', () => {
        const { result } = renderNumberEditing({ value: holdValue(1.234), unit: new Unit('m', 1, { decimals: 1 }),
                                                decimals: 3 });
        expect(result.current.text).toBe('1.234');
    });

    test('displayRange sets min, max and step in displayed units, converting offsets and factors', () => {
        const fahrenheit = new Unit('°F', 1.8, { offset: 32, decimals: 1 });
        const { result, value } = renderNumberEditing({
            value: holdValue(0), unit: fahrenheit, displayRange: { min: 32, max: 212, step: 9 },
        });
        expect([result.current.min, result.current.max, result.current.step, result.current.hasStep])
            .toEqual([0, 100, 5, true]);
        act(() => { result.current.onKey('ArrowUp'); });
        expect(value.get()).toBe(5); // 32°F + 9°F = 41°F = 5°C
        act(() => result.current.onTextChange('30'));
        expect(result.current.error?.message).toBe('The minimum is 32°F');
        act(() => result.current.onTextChange('220'));
        expect(result.current.error?.message).toBe('The maximum is 212°F');
    });
});

describe('T15 storing numbers that were not typed', () => {
    test('Regression_2026_12_R2: stepping checks integer and shows errors thrown by set()', () => {
        const { result, value } = renderNumberEditing({ value: holdValue(1), step: 0.5, integer: true });
        act(() => { result.current.stepBy(1); });
        expect([value.get(), result.current.error?.message]).toEqual([1, 'Please enter a whole number']);
        const failing: Holder<number> = { get: () => 1, set: () => { throw new Error('Locked'); } };
        const locked = renderNumberEditing({ value: failing });
        act(() => { locked.result.current.stepBy(1); });
        expect(locked.result.current.error?.message).toBe('Locked');
    });

    test('Regression_2026_12_R1: the default step is one unit as shown', () => {
        const { result } = renderNumberEditing({ value: holdValue(1), unit: new Unit('L', 1000) });
        expect(result.current.step).toBe(0.001);
        expect(result.current.check(1.0005)).toBe(1.0005);
    });
});

describe('T17 useField and contexts', () => {
    test('contexts set read-only, label placement and tooltip mode, and props override them', () => {
        const wrapper = ({ children }: { children?: ReactNode }) =>
            <ReadOnlyContext.Provider value={true}>
                <LabelPlacementContext.Provider value="top">
                    <TooltipModeContext.Provider value="title">{children}</TooltipModeContext.Provider>
                </LabelPlacementContext.Provider>
            </ReadOnlyContext.Provider>;
        const value = holdValue('x');
        const inContext = renderHook(() => useField({ value }), { wrapper }).result.current;
        expect(inContext).toMatchObject({ readOnly: true, labelPlacement: 'top', tooltipMode: 'title' });
        expect(inContext.states).toEqual(['read-only']);
        const overridden = renderHook(() => useField({ value, readOnly: false, labelPlacement: 'left',
                                                       tooltipMode: 'infotip' }), { wrapper }).result.current;
        expect(overridden).toMatchObject({ readOnly: false, labelPlacement: 'left', tooltipMode: 'infotip' });
    });

    test('a holder without set() is read-only', () => {
        expect(renderHook(() => useField({ value: { get: () => 1 } })).result.current.readOnly).toBe(true);
    });
});

describe('T18 validation messages', () => {
    const issues: ValidationIssues = new Map([
        ['hydraulics.pumpSize', [new Message('Too small', 'Warning'), new Message('Required')]],
        ['capacity', [new Message('Odd', 'Note')]],
    ]);

    test('editors find messages by holder name inside an IssueScope, most severe first', () => {
        const held = holdProps({ pumpSize: 1 }, ['pumpSize']);
        const wrapper = ({ children }: { children?: ReactNode }) =>
            <IssuesContext.Provider value={issues}><IssueScope prefix="hydraulics.">{children}</IssueScope>
            </IssuesContext.Provider>;
        const field = renderHook(() => useField({ value: held.pumpSize }), { wrapper }).result.current;
        expect([field.message?.message, field.states]).toEqual(['Required', ['invalid']]);
    });

    test('a holder prefix works without a scope, and less severe messages give the warning state', () => {
        const held = holdProps({ capacity: 1 }, ['capacity']);
        const wrapper = ({ children }: { children?: ReactNode }) =>
            <IssuesContext.Provider value={issues}>{children}</IssuesContext.Provider>;
        const field = renderHook(() => useField({ value: held.capacity }), { wrapper }).result.current;
        expect([field.message?.message, field.states]).toEqual(['Odd', ['warning']]);
    });

    test('holdTree nested holders resolve dotted names in IssuesContext automatically', () => {
        const held = holdTree({ hydraulics: { pumpSize: 1 } });
        const wrapper = ({ children }: { children?: ReactNode }) =>
            <IssuesContext.Provider value={issues}>{children}</IssuesContext.Provider>;
        const field = renderHook(() => useField({ value: held.hydraulics.pumpSize }), { wrapper }).result.current;
        expect([field.message?.message, field.states]).toEqual(['Required', ['invalid']]);
    });

    test("an editor's own error beats validation messages", () => {
        const own = new Message('Parse error');
        const field = renderHook(() => useField({ value: holdValue(1), messages: [new Message('Other')] }, own));
        expect(field.result.current.message).toBe(own);
    });
});

describe('getChoice', () => {
    test('finds the selected option and stores chosen options', () => {
        const value = holdValue('b');
        const choice = getChoice({ value, list: ['a', 'b'], getLabel: o => o.toUpperCase() });
        expect([choice.selectedIndex, choice.rows.map(row => row.label)]).toEqual([1, ['A', 'B']]);
        choice.rows[0].choose();
        expect(value.get()).toBe('a');
    });

    test('puts the "(None)" option first', () => {
        const value = holdValue<string | undefined>(undefined);
        const getRows = () => getChoice({ value, list: ['a', 'none'], getKey: o => o ?? '', noneLabel: '(Any)' });
        const { rows, selectedIndex } = getRows();
        expect([selectedIndex, rows.map(row => row.label)]).toEqual([0, ['(Any)', 'a', 'none']]);
        expect(new Set(rows.map(row => row.key)).size).toBe(3);
        rows[2].choose();
        expect([value.get(), getRows().selectedIndex]).toEqual(['none', 2]);
        rows[0].choose();
        expect(value.get()).toBeUndefined();
    });

    test('uses equals to match non-identical option objects', () => {
        const options = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
        const choice = getChoice({ value: holdValue({ id: 2, name: 'B' }), list: options,
                                   equals: (a, b) => a.id === b.id });
        expect(choice.selectedIndex).toBe(1);
    });
});

describe('T82 preview', () => {
    test('Regression_2026_12_RoundedPreview: an external edit survives blur despite identical text', () => {
        const edits = logEdits(1.21);
        const { result, value, rerender } = renderTextEditing({
            ...edits, parse: Number, stringify: n => n.toFixed(1),
        });
        act(() => result.current.onTextChange('2'));
        value.set(1.23);
        rerender();
        expect(result.current.text).toBe('1.2');
        act(() => result.current.onBlur());
        expect(value.get()).toBe(1.23);
    });

    test('Regression_2026_12_RoundedError: a new value clears invalid text even if it looks the same', () => {
        const { result, value, rerender } = renderTextEditing({
            value: holdValue(1.21), parse: parseNumber, stringify: n => n.toFixed(1),
        });
        act(() => result.current.onTextChange('x'));
        value.set(1.23);
        rerender();
        expect([result.current.text, result.current.error]).toEqual(['1.2', undefined]);
    });

    test('equals keeps a pending edit when get returns a fresh object', () => {
        let stored = 1;
        const { result } = renderTextEditing({
            value: { get: () => ({ n: stored }), set: v => { stored = v.n; } },
            parse: text => ({ n: Number(text) }), equals: (a, b) => a.n === b.n, preview() {},
        });
        act(() => result.current.onTextChange('2'));
        act(() => result.current.onBlur());
        expect(stored).toBe(2);
    });

    test('NumberBox can treat undefined and zero as equal while editing', () => {
        const value = holdValue<number | undefined>(undefined);
        const { result, rerender } = renderHook(() => useNumberEditing({
            value, equals: (a, b) => (a ?? 0) === (b ?? 0), preview() {},
        }));
        act(() => result.current.onTextChange('2'));
        value.set(0);
        rerender();
        expect(result.current.text).toBe('2');
        act(() => result.current.onBlur());
        expect(value.get()).toBe(2);
    });

    test('a text box previews each keystroke that parses, and stores the value on blur', () => {
        const { log, ...edits } = logEdits(1);
        const { result, value } = renderTextEditing({ ...edits, parse: parseInteger });
        act(() => result.current.onFocus());
        act(() => result.current.onTextChange('12'));
        act(() => result.current.onTextChange('12x'));
        expect([value.get(), result.current.text, log]).toEqual([1, '12x', [[12, false]]]);
        act(() => result.current.onTextChange('123'));
        act(() => result.current.onBlur());
        expect([value.get(), result.current.text, log]).toEqual([123, '123', [[12, false], [123, false],
                                                                             [123, true], ['set', 123]]]);
    });

    test('Enter stores the value, except in a multi-line box', () => {
        for (const multiline of [false, true]) {
            const { log, ...edits } = logEdits('a');
            const { result, value } = renderTextEditing(edits, { multiline });
            act(() => result.current.onTextChange('b'));
            let used = true;
            act(() => { used = result.current.onKey('Enter'); });
            expect([used, value.get(), log.length]).toEqual([false, multiline ? 'a' : 'b', multiline ? 1 : 3]);
        }
    });

    test('Escape, or leaving unparseable text, reverts it and previews the stored value', () => {
        const { log, ...edits } = logEdits(1);
        const { result, value } = renderTextEditing({ ...edits, parse: parseInteger });
        act(() => result.current.onTextChange('5'));
        act(() => { result.current.onKey('Escape'); });
        expect([value.get(), result.current.text, log]).toEqual([1, '1', [[5, false], [1, false]]]);
        act(() => result.current.onTextChange('x'));
        act(() => result.current.onBlur());
        expect(log).toHaveLength(2); // Nothing was previewed since the Escape
        act(() => result.current.onTextChange('6'));
        act(() => result.current.onTextChange('6x'));
        act(() => result.current.onBlur());
        expect([value.get(), result.current.text, log.slice(2)]).toEqual([1, '1', [[6, false], [1, false]]]);
    });

    test('a gesture previews values, shows the last, and commit() stores it', () => {
        const { log, ...edits } = logEdits(1);
        const { result, value } = renderNumberEditing(edits);
        act(() => result.current.preview(30));
        act(() => result.current.preview(40));
        expect([value.get(), result.current.getShownValue(), result.current.text]).toEqual([1, 40, '40']);
        act(() => result.current.commit());
        expect([value.get(), log]).toEqual([40, [[30, false], [40, false], [40, true], ['set', 40]]]);
    });

    test('revert() cancels a gesture, previewing the stored value, or without preview, restoring it', () => {
        const { log, ...edits } = logEdits(1);
        const previewed = renderNumberEditing(edits).result;
        act(() => previewed.current.preview(30));
        act(() => previewed.current.revert());
        act(() => previewed.current.commit());
        expect([edits.value.get(), log]).toEqual([1, [[30, false], [1, false]]]);
        const { result, value } = renderNumberEditing({ value: holdValue(5) });
        act(() => result.current.preview(30));
        expect(value.get()).toBe(30);
        act(() => result.current.revert());
        expect(value.get()).toBe(5);
    });

    test('held steps preview from the value shown, and commit() stores the last; keys store at once', () => {
        const { log, ...edits } = logEdits(1);
        const { result, value } = renderNumberEditing(edits);
        act(() => {
            // As timers do while a button is held, without rendering in between
            result.current.stepBy(1, true);
            result.current.stepBy(2, true);
        });
        act(() => result.current.commit());
        act(() => { result.current.onKey('ArrowUp'); });
        expect([value.get(), log]).toEqual([5, [[2, false], [4, false], [4, true], ['set', 4],
                                                [5, true], ['set', 5]]]);
    });

    test('useEditorAction and getChoice preview each value with isBeingSet before storing it', () => {
        const { value, log, preview } = logEdits('a');
        const { result } = renderHook(() => useEditorAction({ value, preview }));
        act(() => result.current.set('b'));
        act(() => result.current.preview('c'));
        getChoice({ value, preview, list: ['a', 'd'] }).rows[1].choose();
        expect(log).toEqual([['b', true], ['set', 'b'], ['c', false], ['d', true], ['set', 'd']]);
        const readOnly = renderHook(() => useEditorAction({ value, preview, readOnly: true }));
        act(() => readOnly.result.current.set('e'));
        act(() => readOnly.result.current.preview('e'));
        expect([value.get(), log.length]).toEqual(['d', 5]);
    });
});

function renderTextEditing<T>(p: StringEditorProps<T> & { value: Holder<T> }, options?: TextEditingOptions<T>) {
    return { ...renderHook(() => useTextEditing(p, options)), value: p.value };
}

function renderNumberEditing(p: NumberEditorProps & { value: Holder<number> }) {
    return { ...renderHook(() => useNumberEditing(p, 'en-US')), value: p.value };
}

function parseInteger(text: string): number | Error {
    return /^-?\d+$/.test(text) ? Number(text) : new Error('Not an integer');
}

function parseNumber(text: string): number | Error {
    return isNaN(Number(text)) ? new Error('Not a number') : Number(text);
}
