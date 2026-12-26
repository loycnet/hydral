import { describe, expect, test } from 'vitest';

import { mergeProps } from './events.js';

describe('T62 mergeProps', () => {
    test('runs every handler of an event in order, returning the last result; later plain props win', () => {
        const log: string[] = [];
        const merged = mergeProps({ id: 'a', onX: () => log.push('html') }, { id: 'b', onX: () => log.push('user') },
                                  { onX: () => 'own' });
        expect(merged.onX()).toBe('own');
        expect([merged.id, log]).toEqual(['b', ['html', 'user']]);
    });

    test('skips the widget\'s own handler of an event that a user\'s handler prevented', () => {
        const log: string[] = [];
        const merged = mergeProps(undefined, { onX: (e: Event) => e.prevent && (e.defaultPrevented = true) },
                                  { onX: () => log.push('own') });
        merged.onX({ prevent: false, defaultPrevented: false });
        merged.onX({ prevent: true, defaultPrevented: false });
        expect(log).toEqual(['own']);
    });

    test('Regression_2026_12_1: an ancestor can prevent an own handler with no earlier local handler', () => {
        const log: string[] = [];
        const merged = mergeProps(undefined, {}, { onX: (_e: Event) => log.push('own') });
        merged.onX({ prevent: true, defaultPrevented: true });
        expect(log).toEqual([]);
    });

    interface Event {
        prevent: boolean;
        defaultPrevented: boolean;
    }
});
