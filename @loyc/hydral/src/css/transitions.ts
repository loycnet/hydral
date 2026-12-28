import { formatColorCode, mixColors, parseColorCode } from '../all-purpose/colors.js';
import { clamp } from '../all-purpose/numbers.js';
import { isColorProperty, isNonNegativeProperty, isShorthandName, shorthands } from './properties.js';
import type { ComputedValue } from './types.js';
import { splitTopLevel } from './values.js';

// CSS transitions for heads that do not render with a browser's CSS. When a node's style changes,
// the head calls `startTransitions`, then draws the node with `getTransitionValues` on top of its
// new style until `getTransitionsEnd`. Widgets that look alike share a styled part (see
// `makeEngineStyler`), so the head keeps the running transitions with each node that it draws.
// Times are in milliseconds, by any clock.

/** A property of a node on its way from one value to another. */
export interface RunningTransition {
    readonly property: string;
    readonly from: ComputedValue | undefined;
    readonly to: ComputedValue | undefined;
    /** When the value starts to change, after the delay. */
    readonly start: number;
    readonly timing: TransitionTiming;
}

/** A transition's duration and delay in milliseconds, and its easing curve. */
export interface TransitionTiming {
    readonly duration: number;
    readonly delay: number;
    /** Turns the fraction of the duration that has passed into the fraction of the change to show. */
    ease(time: number): number;
}

type StyleValues = { readonly [property: string]: ComputedValue | undefined };

/** Gets the transitions to run after a node's style changes from `oldStyle` to `newStyle`: those
 *  in `running` whose goal is still right, plus new ones for the other changed properties that
 *  `newStyle.transition` lists, starting from the values shown now. Properties whose values cannot
 *  be mixed, such as `auto` and 10, change at once. Returns `running` itself if it is still right. */
export function startTransitions(oldStyle: object, newStyle: object, running: readonly RunningTransition[],
                                 now: number): readonly RunningTransition[] {
    const oldValues = oldStyle as StyleValues, newValues = newStyle as StyleValues;
    const timings = parseTransition(String(newValues.transition ?? 'none'));
    const result: RunningTransition[] = [];
    if (timings.size) {
        const shown: StyleValues = { ...oldValues, ...getTransitionValues(running, now) };
        for (const property of new Set([...Object.keys(oldValues), ...Object.keys(newValues)])) {
            const timing = timings.get(property) ?? timings.get('all');
            const from = shown[property], to = newValues[property];
            const current = running.find(t => t.property === property && t.to === to && now < getEnd(t));
            if (timing && current)
                result.push(current);
            else if (timing && timing.delay + timing.duration > 0 && from !== to
                     && mixValues(property, from, to, 0) !== undefined)
                result.push({ property, from, to, start: now + timing.delay, timing });
        }
    }
    return result.length === running.length && result.every((t, i) => t === running[i]) ? running : result;
}

/** Gets the values, at the time `now`, of the properties that `running` changes. */
export function getTransitionValues(running: readonly RunningTransition[], now: number)
    : { [property: string]: ComputedValue } {
    return Object.fromEntries(running.map(({ property, from, to, start, timing }) => {
        const time = now < start ? 0 : now >= start + timing.duration ? 1 : (now - start) / timing.duration;
        return [property, mixValues(property, from, to, timing.ease(time))!];
    }));
}

/** Gets the time when the last of the transitions ends. */
export function getTransitionsEnd(running: readonly RunningTransition[]): number {
    return Math.max(...running.map(getEnd));
}

function getEnd({ start, timing }: RunningTransition): number {
    return start + timing.duration;
}

const parsedTransitions = new Map<string, ReadonlyMap<string, TransitionTiming>>();

/** Parses a value of the CSS property `transition`, such as `opacity 150ms ease-out, border-color
 *  0.2s`, into timings by longhand (in camelCase) or by `all`. A word that is neither a time nor an
 *  easing (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out` or `cubic-bezier()`) counts as a
 *  property. */
export function parseTransition(text: string): ReadonlyMap<string, TransitionTiming> {
    let timings = parsedTransitions.get(text);
    if (!timings) {
        // An app that computes durations would fill the cache
        if (parsedTransitions.size >= 500)
            parsedTransitions.clear();
        parsedTransitions.set(text, timings = parseTransitionCore(text));
    }
    return timings;
}

function parseTransitionCore(text: string): ReadonlyMap<string, TransitionTiming> {
    const timings = new Map<string, TransitionTiming>();
    for (const entry of splitTopLevel(text, ',')) {
        const times: number[] = [];
        let property = 'all', ease = getEasing('ease')!;
        for (const token of splitTopLevel(entry, ' ')) {
            const [, time, unit] = /^([+-]?(?:\d+\.?\d*|\.\d+))(m?s)$/i.exec(token) ?? [];
            const easing = getEasing(token);
            if (time)
                times.push(Number(time) * (unit.toLowerCase() === 's' ? 1000 : 1));
            else if (easing)
                ease = easing;
            else
                property = token.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
        }
        const [duration = 0, delay = 0] = times;
        // Later entries win, so `all` replaces those before it
        if (property === 'all')
            timings.clear();
        if (property !== 'none') {
            for (const name of isShorthandName(property) ? shorthands[property].longhands : [property])
                timings.set(name, { duration, delay, ease });
        }
    }
    return timings;
}

/** The points of `cubic-bezier()` for each of CSS's names. */
const easings: { readonly [name: string]: readonly number[] } = {
    linear: [0, 0, 1, 1], ease: [.25, .1, .25, 1], 'ease-in': [.42, 0, 1, 1], 'ease-out': [0, 0, .58, 1],
    'ease-in-out': [.42, 0, .58, 1],
};

function getEasing(text: string): ((time: number) => number) | undefined {
    const points = easings[text] ?? /^cubic-bezier\((.*)\)$/i.exec(text)?.[1].split(',').map(Number);
    return points?.length === 4 && points.every(Number.isFinite) ? time => computeBezier(points, time) : undefined;
}

function computeBezier([x1, y1, x2, y2]: readonly number[], time: number): number {
    if (time <= 0 || time >= 1 || x1 === y1 && x2 === y2)
        return time;
    // The curve's x is the time, which only grows along the curve, so bisection finds the place
    let low = 0, high = 1;
    for (let i = 0; i < 16; i++) {
        const middle = (low + high) / 2;
        if (getCoordinate(x1, x2, middle) < time)
            low = middle;
        else
            high = middle;
    }
    return getCoordinate(y1, y2, low);

    function getCoordinate(a: number, b: number, place: number) {
        return 3 * (1 - place) ** 2 * place * a + 3 * (1 - place) * place ** 2 * b + place ** 3;
    }
}

/** Mixes two values of a property, or returns undefined if they cannot be mixed. */
function mixValues(property: string, from: ComputedValue | undefined, to: ComputedValue | undefined,
                   progress: number): ComputedValue | undefined {
    // React Native takes only multiples of 100 as `fontWeight`, and whole numbers as `zIndex`
    if (property === 'fontWeight' || property === 'zIndex')
        return undefined;
    if (typeof from === 'number' && typeof to === 'number') {
        const value = isColorProperty(property) ? mixColors(from, to, clamp(progress, 0, 1))
            : mixNumbers(from, to, progress);
        return isNonNegativeProperty(property) ? Math.max(0, value) : value;
    }
    if (/^(transform|filter|boxShadow)$/.test(property)) {
        from ??= 'none';
        to ??= 'none';
        // Matrices need decomposition, and perspective's neutral distance is infinite.
        if ((from === 'none' || to === 'none') && /\b(matrix(?:3d)?|perspective)\(/i.test(`${from} ${to}`))
            return undefined;
        return mixTexts(from === 'none' ? getNeutralText(to) : from, to === 'none' ? getNeutralText(from) : to, progress);
    }
    const value = from === undefined || to === undefined ? undefined
        : mixTexts(from === 0 && isPercentage(to) ? '0%' : from, to === 0 && isPercentage(from) ? '0%' : to, progress);
    return value !== undefined && isNonNegativeProperty(property) && isPercentage(value)
        ? `${Math.max(0, parseFloat(value))}%` : value;
}

function isPercentage(value: ComputedValue): boolean {
    return /^[\d.+-]+%$/.test(String(value));
}

/** Mixes the numbers and # colors in two texts that are otherwise the same, such as
 *  `translateX(0px)` and `translateX(9px)`. */
function mixTexts(from: ComputedValue, to: ComputedValue, progress: number): string | undefined {
    // The pattern's group makes `split` put the numbers and colors at odd indexes
    const a = String(from).split(numberPattern), b = String(to).split(numberPattern);
    const mixed = a.map((piece, i) => {
        const colorA = parseColorCode(piece), colorB = parseColorCode(b[i] ?? '');
        return i % 2 === 0 ? piece === b[i] ? piece : undefined
            : colorA !== undefined && colorB !== undefined
                ? formatColorCode(mixColors(colorA, colorB, clamp(progress, 0, 1)))
            : colorA !== colorB ? undefined
            : String(+mixNumbers(Number(piece), Number(b[i]), progress).toFixed(4));
    });
    return a.length === 1 || a.length !== b.length || mixed.includes(undefined) ? undefined : mixed.join('');
}

const numberPattern = /(#[\da-f]{3,8}\b|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/i;

/** Gets a text like `text` that has no effect, for a transition between it and `none`: `scale(1)`
 *  for `scale(2)`, and `translateX(0px)` for `translateX(9px)`. */
function getNeutralText(text: ComputedValue): string {
    return String(text).replace(/([a-z][\w-]*)\([^()]*\)|#[\da-f]+|[+-]?[\d.]+/gi, (match, name?: string) =>
        match[0] === '#' || /^(rgb|hsl)/i.test(name ?? '') ? match
            : (name ?? '') + match.slice(name?.length ?? 0).replace(
                /#[\da-f]+|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi, (value, offset: number, text: string) =>
                    value[0] === '#' ? value : /^(scale|brightness|contrast|saturate|opacity)/i.test(name ?? '')
                        ? text[offset + value.length] === '%' ? '100' : '1' : '0'));
}

function mixNumbers(from: number, to: number, progress: number): number {
    return from + (to - from) * progress;
}
