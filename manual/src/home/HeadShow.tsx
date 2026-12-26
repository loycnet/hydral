import { useColorMode } from '@docusaurus/theme-common';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { HeadDemo } from '../components/HeadDemo';
import { headLabels, type HeadName } from '../heads';
import styles from './HeadShow.module.css';
import { lairState, measureAgain, panelState } from './lair/lairState';
import type { LoadQueue } from './loadQueue';

/** The heads in the order in which the panel shows them. */
export const panelHeads: HeadName[] = ['html', '3d', 'terminal', 'mui', 'native'];
const order = panelHeads;
/** How each head of `order` replaces another: classes of HeadShow.module.css, after the wipes of old
 *  films. The readme's picture shows the 3D head halfway over the terminal head, which needs a straight wipe. */
const wipes = ['sweep', 'diagonal', 'diagonal', 'iris', 'doors'] as const;
const secondsPerHead = 5, secondsAfterEdit = 10, preloadSeconds = 2.5, wipeMilliseconds = 1100,
    chosenWipeMilliseconds = wipeMilliseconds / 3;

/** The lair panel, in one head after another. All show the same state in the same places, so that
 *  only the look changes. It waits while the reader uses it, and until the page has loaded. */
export function HeadShow({ queue }: { queue: LoadQueue }): ReactNode {
    const slot = useRef<HTMLDivElement>(null), picker = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState<{ width: number; height: number }>();
    const [current, setCurrent] = useState(0);
    /** The head that is loading behind the current one, or wiping in. */
    const [next, setNext] = useState<{ index: number; isChosen?: boolean; isWiping?: boolean }>();
    const [isPaused, setIsPaused] = useState(false);
    const [isReducedMotion, setIsReducedMotion] = useState(false);
    const [errors, setErrors] = useState<(string | undefined)[]>([]);
    const [reportErrors] = useState(() => order.map((_, index) => (message: string | undefined) => {
        if (message !== undefined)
            queue.finish('panel');
        setErrors(errors => errors[index] === message ? errors :
            order.map((_, i) => i === index ? message : errors[i]));
    }));
    /** A reader who chose a head should not have to wait for it. */
    const wipeTime = next?.isChosen ? chosenWipeMilliseconds : wipeMilliseconds;
    const readyHeads = useRef(new Set<number>());
    /** When to show the next head. */
    const dueTime = useRef(0), isVisible = useIsVisible(slot), isDark = useColorMode().colorMode === 'dark';
    // Popup editors may render outside the frame, so DOM events alone cannot catch every edit.
    const [shared] = useState(() => ({ ...panelState, set(name: string, value: unknown) {
        waitForReader();
        panelState.set(name, value);
    } }));

    useEffect(() => {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        const followPreference = () => {
            setIsReducedMotion(preference.matches);
            if (preference.matches)
                setIsPaused(true);
        };
        followPreference();
        preference.addEventListener('change', followPreference);
        return () => preference.removeEventListener('change', followPreference);
    }, []);
    useEffect(() => lairState.set('isDark', isDark), [isDark]);
    useEffect(() => {
        let previous: typeof size;
        const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
            // Whole characters of a terminal
            const size = { width: Math.floor(width / 20) * 20, height: Math.floor(height / 20) * 20 };
            lairState.set('width', size.width);
            lairState.set('height', size.height);
            if (previous?.width !== size.width || previous.height !== size.height) {
                previous = size;
                readyHeads.current.clear();
                setNext(next => next && { ...next, isWiping: false });
                setSize(size);
            }
        });
        observer.observe(slot.current!);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        if (isVisible) {
            const timer = setInterval(measureAgain, 1000);
            return () => clearInterval(timer);
        }
    }, [isVisible]);

    useEffect(() => {
        if (isVisible)
            dueTime.current = Math.max(dueTime.current, performance.now() + secondsPerHead * 1000);
        else
            setNext(next => next?.isWiping ? { ...next, isWiping: false } : next);
    }, [isVisible, isPaused, current]);
    useEffect(() => {
        if (isVisible && !next?.isWiping && (!isPaused || next?.isChosen)) {
            const timer = setInterval(() => {
                const remaining = isPaused ? Infinity : dueTime.current - performance.now();
                if (!next && remaining < preloadSeconds * 1000 && queue.isIdle())
                    setNext({ index: (current + 1) % order.length });
                else if (next && readyHeads.current.has(next.index) && (next.isChosen || remaining <= 0))
                    setNext({ ...next, isWiping: true });
            }, 100);
            return () => clearInterval(timer);
        }
    }, [isVisible, isPaused, current, next, queue]);
    useEffect(() => {
        if (next?.isWiping) {
            const timer = setTimeout(() => {
                // The widget with the focus is about to go
                if (slot.current?.contains(document.activeElement))
                    picker.current?.querySelectorAll('button')[next.index]?.focus();
                readyHeads.current.delete(current);
                setCurrent(next.index);
                setNext(undefined);
            }, isReducedMotion ? 0 : wipeTime);
            return () => clearTimeout(timer);
        }
    }, [next, current, isReducedMotion, wipeTime]);

    const shown = next ? [current, next.index] : [current];
    const error = errors[current] ?? (next && errors[next.index]);
    return (
        <div className={styles.show}>
            <div ref={picker} className={styles.picker} role="group" aria-label="The panel’s head">
                {order.map((head, index) => (
                    <button key={head} type="button"
                            aria-pressed={index === (next?.isWiping || next?.isChosen ? next.index : current)}
                            onClick={() => chooseHead(index)}>{headLabels[head]}</button>
                ))}
                <button type="button" className={styles.pause}
                        aria-label={isPaused ? 'Switch heads automatically' : 'Stop switching heads'}
                        onClick={() => {
                            waitForReader();
                            setIsPaused(!isPaused);
                        }}>
                    {isPaused ? '▶' : '❚❚'}
                </button>
            </div>
            <div ref={slot} className={styles.slot}>
                <div className={styles.frame} style={size} onPointerDownCapture={waitForReader}
                     onKeyDownCapture={waitForReader} onInputCapture={waitForReader} onWheelCapture={waitForReader}
                     onFocusCapture={waitForReader}>
                    {size && shown.map(index => (
                        <div key={index} data-head={order[index]}
                             className={`${styles.layer} ${index === current ? '' : next?.isWiping
                                 ? `${styles.wiping} ${styles[wipes[index]]}` : styles.waiting}`}
                             style={{ '--wipe-time': `${wipeTime}ms` } as CSSProperties}
                             inert={index !== current || undefined}>
                            <HeadDemo head={order[index]} code={getPanelCode(order[index])} name="Lair" size={size}
                                      shared={shared} onError={reportErrors[index]}
                                      // The first head has a turn; one that the reader chose does not wait
                                      beforeLoad={index === 0 ? () => queue.waitForTurn('panel') : undefined}
                                      onOutOfView={() => queue.skip('panel')}
                                      onShown={() => {
                                          readyHeads.current.add(index);
                                          queue.finish('panel');
                                      }}/>
                        </div>
                    ))}
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
        </div>
    );

    function waitForReader() {
        dueTime.current = performance.now() + secondsAfterEdit * 1000;
        setNext(next => next?.isWiping || next?.isChosen ? { index: next.index } : next);
    }

    function chooseHead(index: number) {
        if (!next?.isWiping) {
            waitForReader();
            if (next && next.index !== index)
                readyHeads.current.delete(next.index); // since it unmounts
            setNext(index === current ? undefined : { index, isChosen: true });
        }
    }
}

/** The code that each head runs: the panel's module is part of its bundle. */
function getPanelCode(head: HeadName): string {
    return `import { holders } from './shared';
import { LairPanel } from './lair';
export function Lair() { return <LairPanel head="${head}" lair={holders}/>; }`;
}

/** Watches both scrolling and the browser tab; hidden panels do not need measurements or timers. */
function useIsVisible(element: { current: Element | null }): boolean {
    const [isVisible, setIsVisible] = useState(false);
    useEffect(() => {
        let isIntersecting = false;
        const followVisibility = () => setIsVisible(isIntersecting && !document.hidden);
        const observer = new IntersectionObserver(([entry]) => {
            isIntersecting = entry.isIntersecting;
            followVisibility();
        }, { threshold: 0.25 });
        observer.observe(element.current!);
        document.addEventListener('visibilitychange', followVisibility);
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', followVisibility);
        };
    }, [element]);
    return isVisible;
}
