import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { HeadDemo } from '../components/HeadDemo';
import { headNames, type HeadName } from '../heads';
import { formCode } from './formCode';
import styles from './FormStack.module.css';
import { headInfo } from './heads';
import { hydraState } from './hydraState';
import type { LoadQueue } from './loadQueue';
import { placeWindows, type Size } from './placeWindows';

/** The same small form in every head, all of which share the hydra's state. The windows are
 *  side by side where they fit, and overlap where they do not; the one in use comes forward. */
export function FormStack({ queue }: { queue: LoadQueue }): ReactNode {
    const stack = useRef<HTMLDivElement>(null);
    const [area, setArea] = useState<Size>({ width: 0, height: 0 });
    const [sizes, setSizes] = useState<Size[]>([]);
    const [front, setFront] = useState<HeadName>('html');
    useIsomorphicLayoutEffect(() => {
        const observer = new ResizeObserver(() => {
            const windows = [...stack.current!.children] as HTMLElement[];
            setArea({ width: stack.current!.clientWidth, height: stack.current!.clientHeight });
            setSizes(windows.map(window => ({ width: window.offsetWidth, height: window.offsetHeight })));
        });
        for (const element of [stack.current!, ...stack.current!.children])
            observer.observe(element);
        return () => observer.disconnect();
    }, []);
    useEffect(() => hydraState.subscribe(() => flashOtherWindows(stack.current!)), []);
    const places = placeWindows(area, sizes);
    return (
        <div ref={stack} className={styles.stack}>
            {headNames.map((head, i) => (
                <FormWindow key={head} head={head} queue={queue} onUse={() => setFront(head)}
                            style={{ left: places[i]?.x, top: places[i]?.y, zIndex: head === front ? 9 : i }}/>
            ))}
        </div>
    );
}

interface FormWindowProps {
    head: HeadName;
    queue: LoadQueue;
    onUse(): void;
    style: CSSProperties;
}

function FormWindow({ head, queue, onUse, style }: FormWindowProps): ReactNode {
    const [error, setError] = useState<string>();
    const reportError = useCallback((message: string | undefined) => {
        if (message !== undefined)
            queue.finish(head);
        setError(message);
    }, [queue, head]);
    const { target, package: packageName } = headInfo[head];
    return (
        <article className={styles.window} data-head={head} style={style} onPointerDownCapture={onUse} onFocusCapture={onUse}>
            <h3 className={styles.title}>{target} <code>{packageName}</code></h3>
            <div className={styles.screen}>
                <HeadDemo head={head} bundle={head === 'custom' ? 'customHome' : head} code={formCode} name="HydraForm"
                          shared={hydraState} height={176}
                          labelPlacement="border" isDark={head === 'terminal' || undefined} onError={reportError}
                          beforeLoad={() => queue.waitForTurn(head)} onOutOfView={() => queue.skip(head)}
                          onShown={() => queue.finish(head)}/>
                {error && <p role="alert">{error}</p>}
            </div>
        </article>
    );
}

/** Lights up the windows that follow a change made in another one. */
function flashOtherWindows(stack: HTMLElement) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const window of stack.children) {
            if (!window.matches(':focus-within, :hover'))
                window.animate([{ boxShadow: '0 0 0 4px var(--accent)' }, { boxShadow: '0 0 0 4px transparent' }], 700);
        }
    }
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
