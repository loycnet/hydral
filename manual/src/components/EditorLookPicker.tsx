import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { EditorLook } from '../../heads/demoHost';
import { makeSharedState } from '../sharedState';
import styles from './EditorLookPicker.module.css';
import { HeadDemo } from './HeadDemo';

/** What the picker shows. Its './shared' has the holders of `editorLook`. */
export const pickerCode = `import { c, e } from '@loyc/hydral/react';
import { holders as look } from './shared';

const usesInfoTips = {
    get: () => look.tooltipMode.get() === 'infotip',
    set: value => look.tooltipMode.set(value ? 'infotip' : 'title'),
};

function Picker() {
    return (
        <c.FlexRow style={{ flexWrap: 'wrap', alignItems: 'center', columnGap: 30, rowGap: 5 }}>
            <e.SegmentedControl label="Label placement" labelPlacement="top" value={look.labelPlacement}
                                list={['left', 'top', 'border']}
                                getLabel={placement => placement[0].toUpperCase() + placement.slice(1)}
                                noneLabel="Default"
                                tooltip="The default is Border in the MUI head, and Left in the others"/>
            <e.CheckBox label="Show tooltips as InfoTips" labelAfter labelPlacement="top" value={usesInfoTips}
                        tooltip="If unchecked, a tooltip shows while the pointer is over its widget"/>
            <e.CheckBox label="Read-only" labelAfter labelPlacement="top" value={look.readOnly}/>
        </c.FlexRow>
    );
}`;

// (Pick makes a type that, unlike an interface, can be a SharedState's record)
const defaultLook: Pick<EditorLook, keyof EditorLook> =
    { labelPlacement: undefined, tooltipMode: 'infotip', readOnly: false };

/** What the page's EditorLookPicker says. It is module state, since no component of the manual
 *  contains both the picker and the examples. */
export const editorLook = makeSharedState(defaultLook);

/** Chooses where the editors in all the page's examples put their labels, how they show their
 *  tooltips, and whether they are read-only. It stays in view while the reader
 *  scrolls, and has no effect on other pages. */
export function EditorLookPicker(): ReactNode {
    const [error, setError] = useState<string>();
    useEffect(() => () => {
        for (const [name, value] of Object.entries(defaultLook))
            editorLook.set(name, value);
    }, []);
    return (
        <div className={styles.picker}>
            <HeadDemo head="html" code={pickerCode} name="Picker" shared={editorLook} height={30} onError={setError}/>
            {error && <p role="alert">{error}</p>}
        </div>
    );
}

/** Gets the label placement, tooltip mode and read-only state chosen by the page's picker. */
export function useEditorLook(): EditorLook {
    return useSyncExternalStore(editorLook.subscribe, editorLook.get, () => defaultLook);
}
