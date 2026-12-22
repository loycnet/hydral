import useBaseUrl from '@docusaurus/useBaseUrl';
import { useColorMode } from '@docusaurus/theme-common';
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';

import type { Demo as MountedDemo } from '../../heads/demoHost';
import { findComponentName } from '../exampleCode';
import { headLabels, headNames, loadHead, type HeadName } from '../heads';
import { CodeEditor } from './CodeEditor';
import { useLabelPlacement } from './LabelPlacementPicker';
import styles from './Playground.module.css';

export interface PlaygroundProps {
    /** The module to show at first (see `expandExample`). */
    code: string;
    /** 'tabs' (the default) has a tab per head and a "Code below" checkbox, which chooses between
     *  the code below the result and an "Edit code" tab. 'split' always has the editor beside the
     *  result. */
    layout?: 'tabs' | 'split';
    /** Whether "Code below" is checked at first (default false). */
    codeBelow?: boolean;
    /** The least height of the result, in pixels. */
    height?: number;
}

/** Shows a component in one head at a time, next to its code, which the reader can edit. */
export function Playground(p: PlaygroundProps): ReactNode {
    const { code: initialCode, layout = 'tabs', height } = p;
    const [code, setCode] = useState(initialCode);
    const [head, setHead] = useState<HeadName>('html');
    const [isEditTab, setIsEditTab] = useState(false);
    const [codeBelow, setCodeBelow] = useState(p.codeBelow ?? false);
    const isCodeBelow = layout === 'tabs' && codeBelow;
    const isEditing = layout === 'tabs' && !isCodeBelow && isEditTab;
    const isSplit = layout === 'split' || isEditing;
    const [error, setError] = useState<string>();
    const panelId = useId();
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
        <div className={`${styles.playground} ${isSplit ? styles.split : ''} ${layout === 'split' ? styles.full : ''}`}>
            {layout === 'tabs' && header}
            {/* The result keeps its place in React's tree, and so its state, when the code moves */}
            <div className={styles.panes} {...layout === 'tabs' && { id: panelId, role: 'tabpanel' }}>
                <div className={styles.result}>
                    {layout === 'split' && header}
                    <div {...layout === 'split' && { id: panelId, role: 'tabpanel' }}>
                        <Demo key={head} head={head} code={code} name={findComponentName(initialCode) ?? ''}
                              height={height} onError={setError}/>
                    </div>
                </div>
                {(isCodeBelow || isSplit) &&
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

interface DemoProps {
    head: HeadName;
    code: string;
    name: string;
    height?: number;
    onError(message: string | undefined): void;
}

/** The result of the code in one head, whose bundle loads when the demo scrolls into view. */
function Demo({ head, code, name, height, onError }: DemoProps): ReactNode {
    const element = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState<MountedDemo>();
    const isDark = useColorMode().colorMode === 'dark', labelPlacement = useLabelPlacement();
    const baseUrl = useBaseUrl('/');

    useEffect(() => {
        let demo: MountedDemo | undefined, isUnmounted = false;
        const observer = new IntersectionObserver(async entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                try {
                    const mountDemo = await loadHead(head, baseUrl);
                    if (!isUnmounted)
                        setMounted(demo = mountDemo(element.current!, report));
                } catch (e) {
                    report(`Could not load the ${headLabels[head]} head: ${e}`);
                }
            }
        }, { rootMargin: '300px' });
        observer.observe(element.current!);
        return () => {
            isUnmounted = true;
            observer.disconnect();
            demo?.unmount();
            onError(undefined);
        };

        // The error of a head that the reader has left would hide that of the current one
        function report(message: string | undefined) {
            if (!isUnmounted)
                onError(message);
        }
    }, [head, baseUrl, onError]);

    const shownCode = useRef(code);
    useEffect(() => {
        if (mounted) {
            // Wait for a pause in typing
            const timer = setTimeout(() => {
                shownCode.current = code;
                void mounted.show(code, name, { isDark, labelPlacement });
            }, code === shownCode.current ? 0 : 300);
            return () => clearTimeout(timer);
        }
    }, [mounted, code, name, isDark, labelPlacement]);

    return <div ref={element} className={styles.demo}
                style={{ minHeight: height, '--demo-height': height && `${height}px` } as CSSProperties}/>;
}
