/// <reference lib="dom" />
import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';

import { MsPerMinute } from '../../all-purpose/dates.js';
import { dateCodec } from '../../holders/codecs.js';
import { holdValue } from '../../holders/holders.js';
import { getLanguage, setLanguage, t } from '../../language/translation.js';
import type { ButtonProps, IconProps, PopupProps, TextBoxProps } from '../contracts/contracts.js';
import { PlainDateBox } from './dateBox.js';
import { stringifyValue } from '../logic/editing.js';
import { e, initUi, setRegistryDefaults, type Editors, type Head } from '../framework/registry.js';

// Plain widgets register themselves when their modules are imported, as this file does with
// dateBox.js. (All of them are in this package's TypeScript program, so `e.TimeBox` type-checks
// here; in an app that does not import its module, `<e.TimeBox>` is a type error.)

const defaultLanguage = getLanguage();
const dec21 = new Date(Date.UTC(2026, 11, 21)), dec22 = new Date(Date.UTC(2026, 11, 22));

describe('T96 plain widgets', () => {
    const saved = { e: { ...e } };
    beforeAll(() => setLanguage('en-US'));
    afterEach(() => {
        initUi({ heads: saved });
        cleanup();
    });
    afterAll(() => setLanguage(defaultLanguage));

    test('importing a module makes its widget the default, which heads replace, before or after', () => {
        const HeadDateBox: Editors['DateBox'] = () => 'head';
        initUi({ heads: fakeHead });
        expect(e.DateBox).toBe(PlainDateBox);
        initUi({ heads: { e: { DateBox: HeadDateBox } } });
        setRegistryDefaults({ e: { DateBox: PlainDateBox } });
        expect(e.DateBox).toBe(HeadDateBox);
        initUi({ heads: fakeHead });
        expect(e.DateBox).toBe(PlainDateBox);
    });

    test('importing a module also adds translations of its phrases, even if no head has any', () => {
        setLanguage('de');
        expect([t('Next month'), t('Search')]).toEqual(['Nächster Monat', 'Search']);
        setLanguage('en-US');
    });

    test('the entry of a plain widget whose module was not imported says which module to import', () => {
        expect(() => e.TimeBox({ value: holdValue(0) }))
            .toThrow("e.TimeBox is missing: import '@loyc/hydral/react/timeBox' (or '@loyc/hydral/react/plain')");
    });

    test('Regression_2026_12_3: defaults can add an entry that the registry did not already know', () => {
        const defaults = { e: { TextBox: e.TextBox, ReviewWidget: () => 'default' } };
        try {
            setRegistryDefaults(defaults);
            expect(Reflect.get(e, 'ReviewWidget')).toBe(defaults.e.ReviewWidget);
            const laterDefaults = { e: { ...defaults.e, ReviewWidget: () => 'later default' } };
            setRegistryDefaults(laterDefaults);
            expect(Reflect.get(e, 'ReviewWidget')).toBe(defaults.e.ReviewWidget);
        } finally {
            Reflect.deleteProperty(e, 'ReviewWidget');
        }
    });

    test('a module makes its entry required, so that it needs no check', () => {
        const entry: Editors['DateBox'] = e.DateBox;
        // @ts-expect-error A registry without DateBox is incomplete
        const incomplete: Editors = { ...e, DateBox: undefined };
        expect([entry, incomplete.DateBox]).toEqual([PlainDateBox, undefined]);
    });

    test('@loyc/hydral/react/plain provides the other plain widgets, each loaded when it first renders', async () => {
        await import('./plain.js');
        initUi({ heads: fakeHead });
        expect(e.DateBox).toBe(PlainDateBox);
        render(<e.TimeBox label="At" value={holdValue(870 * MsPerMinute)}/>);
        expect(await screen.findByDisplayValue(/^2:30\sPM$/)).toBeTruthy();
    });

    test('a DateBox without a codec writes the type it read: a Date, or a string for a string', () => {
        expect([dateCodec.decode(dec21), dateCodec.decode('2026-12-21'), dateCodec.decode(''),
                dateCodec.decode(undefined)]).toEqual([dec21, dec21, undefined, undefined]);
        expect([dateCodec.encode(dec22, dec21), dateCodec.encode(dec22, '2026-12-21'),
                dateCodec.encode(dec22, undefined)]).toEqual([dec22, '2026-12-22', dec22]);
    });
});

/** A head whose TextBox shows its text and adornments, and whose Popup shows its children. */
const fakeHead: Head = {
    e: { TextBox: FakeTextBox },
    m: {
        Button: (p: ButtonProps) => <button aria-label={p['aria-label']}>{p.children}</button>,
        Icon: (p: IconProps) => p.icon.terminalText,
    },
    c: { Popup: (p: PopupProps) => p.open.get() && p.children },
};

function FakeTextBox<T>(p: TextBoxProps<T>) {
    return <><input aria-label={String(p.label)} readOnly value={stringifyValue(p, p.value.get())}/>{p.atEnd}</>;
}
