import { clamp } from './numbers.js';

/** Which way items flow for arrow-key navigation: down, left to right, or right to left. */
export type FlowAxis = 'vertical' | 'ltr' | 'rtl';

/** Gets the axis of items that run down if `vertical`, and otherwise in the direction of text. */
export function getFlowAxis(vertical: boolean, isRtl: boolean): FlowAxis {
    return vertical ? 'vertical' : isRtl ? 'rtl' : 'ltr';
}

/** Finds the index that a navigation key moves to among `count` items, of which number `index`
 *  has the focus (-1 if none does): the next or previous item for the arrow keys of the list's
 *  `axis` (ArrowLeft goes to the next item if it is `rtl`), wrapping around, the first for Home
 *  and the last for End, skipping items for which `canFocus` is false. Returns undefined for
 *  other keys, or if no item can be focused. */
export function getRovingIndex(key: string, index: number, count: number, axis: FlowAxis,
                               canFocus: (i: number) => boolean = () => true): number | undefined {
    const [previousKey, nextKey] = axis === 'vertical' ? ['ArrowUp', 'ArrowDown']
        : axis === 'rtl' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const step = key === nextKey ? 1 : key === previousKey ? -1 : 0;
    let start: number | undefined, delta = step;
    if (step)
        start = index < 0 ? (step > 0 ? 0 : count - 1) : index + step;
    else if (key === 'Home')
        [start, delta] = [0, 1];
    else if (key === 'End')
        [start, delta] = [count - 1, -1];
    if (start !== undefined) {
        for (let n = 0; n < count; n++) {
            const i = ((start + n * delta) % count + count) % count;
            if (canFocus(i))
                return i;
        }
    }
    return undefined;
}

/** Finds the row that a key moves the keyboard cursor to in a list whose rows are numbered from
 *  `first` (-1 if a "(None)" row precedes row 0) to `count - 1`, from row `cursor` (or from none,
 *  if it is less than `first`): ArrowDown and ArrowUp move one row, PageDown and PageUp
 *  `pageSize` rows, and Home and End to the first and last rows. Returns undefined for other keys,
 *  and for keys that would move the cursor past either end, so that a widget around the list can
 *  use them. */
export function getListKeyTarget(key: string, cursor: number, count: number, pageSize: number, first = 0)
    : number | undefined {
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : key === 'PageDown' ? pageSize
        : key === 'PageUp' ? -pageSize : 0;
    let target: number | undefined;
    if (count > first) {
        if (key === 'Home' || key === 'End')
            target = key === 'Home' ? first : count - 1;
        else if (step && cursor < first)
            target = step > 0 ? first : count - 1;
        else if (step)
            target = clamp(cursor + step, first, count - 1);
    }
    return target === cursor ? undefined : target;
}

/** Gets the steps that a key takes in a number editor: 1 for ArrowUp, -1 for ArrowDown, else 0. */
export function getStepsForKey(key: string): number {
    return key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0;
}
