import type { KeyboardEvent, ReactNode } from 'react';

import { headLabels, type HeadName } from '../heads';
import styles from './Playground.module.css';

/** A tab's selection and the panel it controls, shared by Playground and IconPage. */
export interface TabProps {
    isSelected: boolean;
    /** The id of the element that shows what the tab selects. */
    panelId: string;
    onSelect(): void;
}

/** A tab that shows its panel in a head. */
export function HeadTab({ head, ...p }: TabProps & { head: HeadName }): ReactNode {
    return <Tab {...p}>{headLabels[head]}</Tab>;
}

/** A row of `Tab`s. The arrow keys, Home and End move the focus between them, and Enter or Space
 *  selects one, since selecting a head loads it. */
export function TabList({ children }: { children: ReactNode }): ReactNode {
    return <div className={styles.tabs} role="tablist" onKeyDown={moveFocus}>{children}</div>;

    function moveFocus(event: KeyboardEvent<HTMLElement>) {
        const tabs = [...event.currentTarget.children] as HTMLElement[];
        const index = tabs.indexOf(event.target as HTMLElement);
        const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: -1 }[event.key];
        if (next !== undefined) {
            event.preventDefault();
            tabs.at(next % tabs.length)!.focus();
        }
    }
}

/** Selects its panel when clicked or activated with Enter or Space. */
export function Tab(p: TabProps & { children: ReactNode }): ReactNode {
    return (
        <button type="button" role="tab" aria-selected={p.isSelected} aria-controls={p.panelId}
                tabIndex={p.isSelected ? 0 : -1} onClick={p.onSelect}
                className={`${styles.tab} ${p.isSelected ? styles.selected : ''}`}>{p.children}</button>
    );
}
