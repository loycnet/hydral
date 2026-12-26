import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

import { findComponentName } from '../exampleCode';
import { headLabels, headNames, type HeadName } from '../heads';
import { CodeEditor } from './CodeEditor';
import { useEditorLook } from './EditorLookPicker';
import { HeadDemo } from './HeadDemo';
import styles from './Playground.module.css';

export interface PlaygroundProps {
    /** The module to show until the reader edits it (see `expandExample`). If it changes, the new one
     *  shows, and the edits return with the old one. */
    code: string;
    /** 'tabs' (the default) has a tab per head and a "Code below" checkbox, which chooses between
     *  the code below the result and an "Edit code" tab, which shows the code instead of the
     *  result. 'split' always has the editor beside the result. */
    layout?: 'tabs' | 'split';
    /** Whether "Code below" is checked at first (default false). */
    codeBelow?: boolean;
    /** The least height of the result, in pixels. */
    height?: number;
    /** The greatest width of the result, in pixels, without its padding. */
    maxWidth?: number;
}

/** Shows a component in one head at a time, next to its code, which the reader can edit. */
export function Playground(p: PlaygroundProps): ReactNode {
    const { code: initialCode, layout = 'tabs', height, maxWidth } = p;
    const [edits, setEdits] = useState<Record<string, string>>({});
    const code = edits[initialCode] ?? initialCode;
    const [head, setHead] = useState<HeadName>('html');
    const [isEditTab, setIsEditTab] = useState(false);
    const [codeBelow, setCodeBelow] = useState(p.codeBelow ?? false);
    const isCodeBelow = layout === 'tabs' && codeBelow;
    const isEditing = layout === 'tabs' && !isCodeBelow && isEditTab;
    const [error, setError] = useState<string>();
    const panelId = useId(), editorLook = useEditorLook();
    const header = (
        <div className={styles.header}>
            <TabList>
                {headNames.map(name => (
                    <Tab key={name} isSelected={head === name && !isEditing} panelId={panelId}
                         onSelect={() => { setHead(name); setIsEditTab(false); }}>{headLabels[name]}</Tab>
                ))}
                {layout === 'tabs' && !isCodeBelow &&
                    <Tab isSelected={isEditing} panelId={panelId} onSelect={() => setIsEditTab(true)}>Edit code</Tab>}
            </TabList>
            {layout === 'tabs' &&
                <label className={styles.option}>
                    <input type="checkbox" checked={isCodeBelow}
                           onChange={event => setCodeBelow(event.target.checked)}/>
                    Code below
                </label>}
        </div>
    );
    return (
        <div className={`${styles.playground} ${layout === 'split' ? styles.split : ''}`}>
            {layout === 'tabs' && header}
            {/* The result stays in React's tree, and so keeps its state, when the code moves or hides it */}
            <div className={styles.panes} {...layout === 'tabs' && { id: panelId, role: 'tabpanel' }}>
                <div className={styles.result} hidden={isEditing}>
                    {layout === 'split' && header}
                    {/* 2rem is the padding of styles.demo */}
                    <div {...layout === 'split' && { id: panelId, role: 'tabpanel' }}
                         style={{ maxWidth: maxWidth && `calc(${maxWidth}px + 2rem)` }}>
                        <HeadDemo key={head} head={head} code={code} name={findComponentName(initialCode) ?? ''}
                                  height={height} {...editorLook} className={styles.demo}
                                  onError={setError}/>
                    </div>
                </div>
                {(isCodeBelow || isEditing || layout === 'split') &&
                    <div className={styles.code}>
                        {/* Below each example, an editor that takes the Tab key would trap the keyboard */}
                        <CodeEditor code={code} onChange={setCode} takesTab={!isCodeBelow}/>
                        {code !== initialCode &&
                            <div className={styles.note}>
                                Your changes will be lost when you leave this page.
                                <button type="button" className="button button--sm button--secondary"
                                        onClick={() => setCode(initialCode)}>Reset</button>
                            </div>}
                    </div>}
            </div>
            {error && <pre className={styles.error} role="alert">{error}</pre>}
        </div>
    );

    function setCode(edited: string) {
        setEdits(old => ({ ...old, [initialCode]: edited }));
    }
}

/** A row of `Tab`s. The arrow keys, Home and End move the focus between them, and Enter or Space
 *  selects one, since selecting a head loads it. */
function TabList({ children }: { children: ReactNode }): ReactNode {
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

function Tab(p: { isSelected: boolean; panelId: string; onSelect(): void; children: ReactNode }): ReactNode {
    return (
        <button type="button" role="tab" aria-selected={p.isSelected} aria-controls={p.panelId}
                tabIndex={p.isSelected ? 0 : -1} onClick={p.onSelect}
                className={`${styles.tab} ${p.isSelected ? styles.selected : ''}`}>{p.children}</button>
    );
}
