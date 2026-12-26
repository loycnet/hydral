import type { LabelPlacement } from '@loyc/hydral/react';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

import type { EditorLook } from '../../heads/demoHost';
import styles from './EditorLookPicker.module.css';

const placements: [label: string, placement?: LabelPlacement][] =
    [['Default'], ['Left', 'left'], ['Top', 'top'], ['Border', 'border']];

// Module state, since no component of the manual contains both the picker and the examples
const defaultLook: EditorLook = {};
let current = defaultLook;
const listeners = new Set<() => void>();

/** Chooses where the editors in all the page's examples put their labels, how they show their
 *  tooltips, and whether they are read-only. It stays in view while the reader
 *  scrolls, and has no effect on other pages. */
export function EditorLookPicker(): ReactNode {
    const look = useEditorLook();
    useEffect(() => () => setEditorLook(defaultLook), []);
    return (
        <div className={styles.picker}>
            <fieldset>
                <legend>Label placement</legend>
                {placements.map(([label, labelPlacement]) => (
                    <label key={label}
                           title={labelPlacement ? undefined : 'Border in the MUI head, left in the others'}>
                        <input type="radio" name="label-placement" checked={look.labelPlacement === labelPlacement}
                               onChange={() => setEditorLook({ ...look, labelPlacement })}/>
                        {label}
                    </label>
                ))}
            </fieldset>
            <label title="If unchecked, a tooltip shows while the pointer is over its widget">
                <input type="checkbox" checked={look.tooltipMode !== 'title'}
                       onChange={event => setEditorLook({
                           ...look, tooltipMode: event.target.checked ? undefined : 'title',
                       })}/>
                Show tooltips as InfoTips
            </label>
            <label>
                <input type="checkbox" checked={!!look.readOnly}
                       onChange={event => setEditorLook({ ...look, readOnly: event.target.checked })}/>
                Read-only
            </label>
        </div>
    );
}

/** Gets what the page's EditorLookPicker says; a property is undefined for the default. */
export function useEditorLook(): EditorLook {
    return useSyncExternalStore(subscribe, () => current, () => defaultLook);
}

function setEditorLook(look: EditorLook) {
    current = look;
    for (const listener of listeners)
        listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
