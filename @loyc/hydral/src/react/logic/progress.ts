import type { ProgressBarProps } from '../contracts/contracts.js';

/** What a head shows for `m.ProgressBar`. */
export interface ProgressLogic {
    /** The part of the task done, from 0 to 1. */
    fraction: number;
    /** The root's role and values for screen readers: `value` clamped to [0, `max`]. */
    attributes: {
        role: 'progressbar';
        'aria-valuemin': number;
        'aria-valuemax': number;
        'aria-valuenow': number;
    };
}

/** Gets how full an `m.ProgressBar` is: `value` out of `max` (1 by default), clamped to [0, `max`];
 *  a value that is not a number counts as 0. */
export function getProgress(p: Pick<ProgressBarProps, 'value' | 'max'>): ProgressLogic {
    const max = Math.max(0, p.max ?? 1);
    const now = Math.min(max, Math.max(0, p.value)) || 0;
    return {
        fraction: max > 0 ? now / max : 0,
        attributes: { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': now },
    };
}
