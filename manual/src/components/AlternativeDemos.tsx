import { Children, cloneElement, isValidElement, useState, type ReactNode } from 'react';

import styles from './Playground.module.css';

/** Shows the first of two code blocks marked `tsx demo`, or the second while the reader checks a
 *  checkbox with this label. The playground keeps its tab when the code changes. */
export default function AlternativeDemos({ label, children }: { label: string; children: ReactNode }): ReactNode {
    const [isSecond, setIsSecond] = useState(false);
    const demo = Children.toArray(children).filter(isValidElement)[Number(isSecond)];
    return <>
        <label className={styles.alternative}>
            <input type="checkbox" checked={isSecond} onChange={event => setIsSecond(event.target.checked)}/>
            {label}
        </label>
        {/* The same key makes React update the playground instead of replacing it */}
        {cloneElement(demo, { key: 'demo' })}
    </>;
}
