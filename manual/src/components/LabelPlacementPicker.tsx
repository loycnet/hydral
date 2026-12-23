import type { LabelPlacement } from '@loyc/hydral/react';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

import styles from './LabelPlacementPicker.module.css';

const options: [label: string, placement?: LabelPlacement][] =
    [['Default'], ['Left', 'left'], ['Top', 'top'], ['Border', 'border']];

// Module state, since no component of the manual contains both the picker and the examples
let current: LabelPlacement | undefined;
const listeners = new Set<() => void>();

/** Chooses where the editors in all the page's examples put their labels. It stays in view while
 *  the reader scrolls, and has no effect on other pages. */
export function LabelPlacementPicker(): ReactNode {
    const placement = useLabelPlacement();
    useEffect(() => () => setLabelPlacement(undefined), []);
    return (
        <fieldset className={styles.picker}>
            <legend>Label placement</legend>
            {options.map(([label, value]) => (
                <label key={label} title={value ? undefined : 'Border in the MUI head, left in the others'}>
                    <input type="radio" name="label-placement" checked={placement === value}
                           onChange={() => setLabelPlacement(value)}/>
                    {label}
                </label>
            ))}
        </fieldset>
    );
}

/** Gets what the page's LabelPlacementPicker says, or undefined for each head's default. */
export function useLabelPlacement(): LabelPlacement | undefined {
    return useSyncExternalStore(subscribe, () => current, () => undefined);
}

function setLabelPlacement(placement: LabelPlacement | undefined) {
    current = placement;
    for (const listener of listeners)
        listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
