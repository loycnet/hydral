import useBaseUrl from '@docusaurus/useBaseUrl';
import { useEffect, useId, useState, type ReactNode } from 'react';

import { HeadDemo } from '../components/HeadDemo';
import { HeadTab, TabList } from '../components/HeadTabs';
import styles from '../components/Playground.module.css';
import { headNames, type HeadName } from '../heads';
import { iconPageCode } from './iconPageCode';
import { iconState } from './iconState';

/** The icon browser in the head that the reader chooses. The heads share its state. */
export default function IconPage(): ReactNode {
    const [head, setHead] = useState<HeadName>('html');
    const [error, setError] = useState<string>(), [loadError, setLoadError] = useState<string>();
    const panelId = useId(), folder = useBaseUrl('/icon-data/');
    useEffect(() => {
        loadIcons(folder).catch(e => setLoadError(`Could not load the icons: ${e}`));
    }, [folder]);
    return (
        <div className={styles.playground}>
            <div className={styles.header}>
                <TabList>
                    {headNames.map(name =>
                        <HeadTab key={name} head={name} isSelected={name === head} panelId={panelId}
                                 onSelect={() => setHead(name)}/>)}
                </TabList>
            </div>
            <div id={panelId} role="tabpanel">
                <HeadDemo key={head} head={head} code={iconPageCode} name="Icons" height={700} shared={iconState}
                          className={styles.demo} onError={setError}/>
            </div>
            {(loadError ?? error) && <pre className={styles.error} role="alert">{loadError ?? error}</pre>}
        </div>
    );
}

/** Loads the popular icons, and then the others, unless the page did so before. */
async function loadIcons(folder: string) {
    for (const [name, file] of [['popularIcons', 'hydral-icons'], ['moreIcons', 'hydral-icons-more']] as const) {
        if (!iconState.get()[name]) {
            const response = await fetch(`${folder}${file}.json`);
            if (!response.ok)
                throw new Error(`${response.status} ${response.statusText}`);
            iconState.set(name, await response.json());
        }
    }
}
