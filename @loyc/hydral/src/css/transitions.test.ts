import { describe, expect, test } from 'vitest';

import { StyleEngine } from './engine.js';
import {
    getTransitionsEnd, getTransitionValues, parseTransition, startTransitions, type RunningTransition,
} from './transitions.js';

const none: readonly RunningTransition[] = [];

/** Gets the value of `property` when `progress` of a linear transition has passed; undefined if the
 *  property changes at once. */
function mix(property: string, from: string | number | undefined, to: string | number | undefined, progress = 0.5) {
    const running = startTransitions({ [property]: from }, { [property]: to, transition: 'all 100ms linear' }, none, 0);
    return getTransitionValues(running, progress * 100)[property];
}

describe('parseTransition', () => {
    const parse = (text: string) => Object.fromEntries([...parseTransition(text)]
        .map(([name, { duration, delay }]) => [name, [duration, delay]]));

    test('reads properties, durations and delays', () => {
        expect(parse('opacity 150ms, background-color .2s ease-out 50ms')).toEqual({
            opacity: [150, 0], backgroundColor: [200, 50],
        });
        expect(parse('1s')).toEqual({ all: [1000, 0] });
        expect(parse('none')).toEqual({});
        expect(parse('gap 10ms')).toEqual({ rowGap: [10, 0], columnGap: [10, 0] });
    });

    test('later entries win', () => {
        expect(parse('all 1s, opacity 0s')).toEqual({ all: [1000, 0], opacity: [0, 0] });
        expect(parse('opacity 0s, all 1s')).toEqual({ all: [1000, 0] });
    });

    test('eases like CSS', () => {
        const ease = (easing: string, time: number) => parseTransition(`all 1s ${easing}`).get('all')!.ease(time);
        for (const easing of ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier(.3, 2, .5, 1)'])
            expect([ease(easing, 0), ease(easing, 1)]).toEqual([0, 1]);
        // From the CSS specification's curves
        expect(ease('linear', 0.3)).toBeCloseTo(0.3, 3);
        expect(ease('ease', 0.5)).toBeCloseTo(0.8024, 3);
        expect(ease('ease-in', 0.5)).toBeCloseTo(0.3154, 3);
        expect(ease('ease-in-out', 0.5)).toBeCloseTo(0.5, 3);
        expect(ease('cubic-bezier(.3, 2, .5, 1)', 0.5)).toBeGreaterThan(1);
    });
});

describe('transitions between values', () => {
    test('mix numbers, colors, percentages and texts of the same form', () => {
        expect(mix('width', 10, 20)).toBe(15);
        expect(mix('width', 0, '50%')).toBe('25%');
        expect(mix('backgroundColor', 0x000000, 0xffffff)).toBe(0x808080);
        expect(mix('backgroundColor', 0xff000000, 0x0000ff)).toBe(0x7f0000ff);
        expect(mix('backgroundColor', '#000000', '#ffffff')).toBe('#808080');
        expect(mix('transform', 'translateX(2px) rotate(-10deg)', 'translateX(4px) rotate(20deg)'))
            .toBe('translateX(3px) rotate(5deg)');
        expect(mix('boxShadow', '0px 1px 2px #000000', '0px 3px 6px #ffffff')).toBe('0px 2px 4px #808080');
    });

    test('`none` means no effect', () => {
        expect(mix('transform', 'none', 'translateX(10px) scale(2)')).toBe('translateX(5px) scale(1.5)');
        expect(mix('transform', 'scaleX(3)', undefined)).toBe('scaleX(2)');
        expect(mix('filter', 'brightness(0.5) blur(4px)', 'none')).toBe('brightness(0.75) blur(2px)');
        expect(mix('boxShadow', 'none', '0px 2px 8px #123456')).toBe('0px 1px 4px #123456');
    });

    test('neutral filters use 100 percent for multiplicative values', () => {
        expect(mix('filter', 'none', 'brightness(50%) contrast(200%) saturate(0%) opacity(50%)'))
            .toBe('brightness(75%) contrast(150%) saturate(50%) opacity(75%)');
        expect(mix('transform', 'none', 'scale(1e3)')).toBe('scale(500.5)');
    });

    test('values that cannot be mixed change at once', () => {
        for (const [property, from, to] of [
            ['width', 'auto', 10], ['width', 10, '50%'], ['maxWidth', 'none', 10], ['maxWidth', 'none', '50%'],
            ['justifyContent', 'flex-start', 'flex-end'], ['transform', 'scale(2)', 'translateX(1px)'],
            ['fontWeight', 400, 700], ['zIndex', 1, 2], ['backgroundColor', undefined, 0x123456],
        ] as const)
            expect(mix(property, from, to), property).toBeUndefined();
    });

    test('transforms without a neutral value change at once in both directions', () => {
        for (const transform of ['matrix(1, 0, 0, 1, 8, 0)', 'perspective(100px)']) {
            expect(mix('transform', 'none', transform)).toBeUndefined();
            expect(mix('transform', transform, 'none')).toBeUndefined();
        }
    });

    test('overshooting easing keeps percentage sizes nonnegative', () => {
        const running = startTransitions({ width: '50%' },
            { width: '0%', transition: 'width 100ms cubic-bezier(.3, 3, .5, 1)' }, none, 0);
        expect(getTransitionValues(running, 50).width).toBe('0%');
    });

    test('an easing that goes too far leaves colors and sizes valid', () => {
        const running = startTransitions({ width: 10, left: 10, color: 0xffffff },
            { width: 0, left: 0, color: 0x000000, transition: 'all 100ms cubic-bezier(.3, 3, .5, 1)' }, none, 0);
        const { width, left, color } = getTransitionValues(running, 50);
        expect([width, color]).toEqual([0, 0]);
        expect(left).toBeLessThan(0);
    });
});

describe('startTransitions', () => {
    const transition = 'opacity 100ms linear, width 200ms linear 50ms';

    test('starts transitions of the listed properties that changed', () => {
        const running = startTransitions({ opacity: 1, height: 1 }, { opacity: 0, height: 2, transition }, none, 1000);
        expect(getTransitionValues(running, 1025)).toEqual({ opacity: 0.75 });
        expect(getTransitionValues(running, 5000)).toEqual({ opacity: 0 });
        expect(getTransitionsEnd(running)).toBe(1100);
    });

    test('waits for the delay', () => {
        const running = startTransitions({ width: 0 }, { width: 10, transition }, none, 0);
        expect([0, 50, 150, 250].map(now => getTransitionValues(running, now).width)).toEqual([0, 0, 5, 10]);
        expect(getTransitionsEnd(running)).toBe(250);
    });

    test('keeps the running transitions that still have the right goal', () => {
        const target = { opacity: 0, width: 0, transition };
        const running = startTransitions({ opacity: 1, width: 0 }, target, none, 0);
        expect(startTransitions(target, { ...target, height: 5 }, running, 50)).toBe(running);
        const both = startTransitions(target, { ...target, width: 10 }, running, 50);
        expect(both).toHaveLength(2);
        expect(both[0]).toBe(running[0]);
    });

    test('goes back from the value shown when the style changes back midway', () => {
        const on = { opacity: 1, transition }, off = { opacity: 0, transition };
        const running = startTransitions(on, off, none, 0);
        const back = startTransitions(off, on, running, 25);
        expect([25, 75, 125].map(now => getTransitionValues(back, now).opacity)).toEqual([0.75, 0.875, 1]);
    });

    test('ends the transitions of a style that lists them no more', () => {
        const running = startTransitions({ opacity: 1 }, { opacity: 0, transition }, none, 0);
        expect(startTransitions({ opacity: 0, transition }, { opacity: 0 }, running, 10)).toEqual([]);
        expect(startTransitions({ opacity: 1 }, { opacity: 0 }, none, 10)).toBe(none);
    });

    test('works with styles from StyleEngine', () => {
        const warnings: string[] = [];
        const engine = new StyleEngine([{
            Box: { '--t': '100ms', backgroundColor: '#000', transition: 'background-color var(--t) linear',
                   '&:on': { backgroundColor: '#fff', transform: 'scale(2)' } },
        }], { onWarning: message => warnings.push(message) });
        const off = engine.computeStyle({ type: 'Box' });
        const on = engine.computeStyle({ type: 'Box', states: new Set(['on']) });
        expect(getTransitionValues(startTransitions(off, on, none, 0), 50)).toEqual({ backgroundColor: 0x808080 });
        expect(engine.computeStyle({ type: 'Text', parent: { type: 'Box' } }).transition).toBe('none');
        expect(warnings).toEqual([]);
    });
});
