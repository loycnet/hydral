import { useColorMode } from '@docusaurus/theme-common';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';

import type { HydraFraming, HydraScene as Scene } from '../hydra3d';
import { HydraDrawing } from './HydraDrawing';
import styles from './HydraScene.module.css';
import { hydraState } from './hydraState';
import type { LoadQueue } from './loadQueue';
import { useSeason } from './season';

export interface HydraSceneProps {
    /** The section behind whose first two pages the hydra stands. */
    section: RefObject<HTMLElement | null>;
    /** What covers the hydra on each page: a child of the page. */
    contents: readonly [RefObject<HTMLElement | null>, RefObject<HTMLElement | null>];
    queue: LoadQueue;
}

/** How often to start the scene again after the browser took its graphics away. */
const maxLosses = 3;

/** The hydra behind the homepage's first two pages, which stays in the window while they scroll: a
 *  3D scene, or a flat drawing if the browser cannot render that. */
export function HydraScene({ section, contents, queue }: HydraSceneProps): ReactNode {
    const container = useRef<HTMLDivElement>(null);
    const [scene, setScene] = useState<Scene>(), [isFlat, setIsFlat] = useState(false);
    const [losses, setLosses] = useState(0);
    const [framing, setFraming] = useState<HydraFraming>();
    const { heads, mood, fire, name } = useSyncExternalStore(hydraState.subscribe, hydraState.get, hydraState.get);
    const season = useSeason(), isDark = useColorMode().colorMode === 'dark';
    const look = { heads, mood, fire, season: season ?? 'regular', isDark };
    const latest = useRef({ look, framing });
    latest.current = { look, framing };

    useEffect(() => {
        let isUnmounted = false, mounted: Scene | undefined;
        const showDrawing = () => {
            if (!isUnmounted) {
                setScene(undefined);
                setIsFlat(true);
            }
        };
        // A browser takes the graphics away after a driver's reset, or when a page has too many
        // WebGL contexts, so a new one usually works
        const recover = () => {
            if (losses >= maxLosses)
                showDrawing();
            else if (!isUnmounted) {
                setScene(undefined);
                setLosses(losses + 1);
            }
        };
        void (async () => {
            await queue.waitForTurn('hydra');
            if (isUnmounted)
                return;
            try {
                const { mountHydraScene } = await import('../hydra3d');
                if (!isUnmounted) {
                    const { look, framing } = latest.current;
                    mounted = await mountHydraScene(container.current!, look, framing ?? measureFraming(contents),
                                                    recover);
                    if (isUnmounted)
                        mounted.dispose();
                    else
                        setScene(mounted);
                }
            } catch (error) {
                console.warn('The 3D hydra cannot be shown:', error);
                showDrawing();
            } finally {
                queue.finish('hydra');
            }
        })();
        return () => {
            isUnmounted = true;
            mounted?.dispose();
        };
    }, [contents, losses, queue]);
    useEffect(() => scene?.update({ heads, mood, fire, season: season ?? 'regular', isDark }),
              [scene, heads, mood, fire, season, isDark]);
    useEffect(() => {
        const measure = () => {
            // The page's elements go before this effect is cleaned up
            if (contents.every(({ current }) => current))
                setFraming(measureFraming(contents));
        };
        const observer = new ResizeObserver(measure);
        for (const { current } of contents)
            observer.observe(current!);
        addEventListener('resize', measure);
        return () => {
            observer.disconnect();
            removeEventListener('resize', measure);
        };
    }, [contents]);
    useEffect(() => {
        if (framing)
            scene?.setFraming(framing);
    }, [scene, framing]);
    useEffect(() => {
        if (scene) {
            const follow = () => {
                const firstPage = contents[0].current?.parentElement;
                if (section.current && firstPage)
                    scene.setProgress(getProgress(section.current, firstPage));
            };
            follow();
            addEventListener('scroll', follow, { passive: true });
            addEventListener('resize', follow);
            return () => {
                removeEventListener('scroll', follow);
                removeEventListener('resize', follow);
            };
        }
    }, [scene, section, contents]);

    return (
        <div ref={container} className={styles.scene} data-ready={scene !== undefined || isFlat}>
            {isFlat && framing &&
                <div className={styles.flat} style={toCss(framing.first)}>
                    <HydraDrawing {...{ heads, mood, fire, name }}/>
                </div>}
        </div>
    );
}

/** How far the reader has scrolled from the first page (0) to the second (1). */
function getProgress(section: HTMLElement, firstPage: Element): number {
    return Math.max(0, Math.min(1, -section.getBoundingClientRect().top / (firstPage.clientHeight || 1)));
}

/** Finds the part of the window below the navbar and beside or above what covers it, on each
 *  page. */
function measureFraming(contents: HydraSceneProps['contents']): HydraFraming {
    const top = document.querySelector('.navbar')?.clientHeight ?? 0;
    const [first, second] = contents.map(({ current }) => {
        const content = current!, { left } = content.getBoundingClientRect();
        const isBeside = left > innerWidth * 0.25, bottom = isBeside ? innerHeight : content.offsetTop;
        const width = isBeside ? left - 16 : innerWidth, height = Math.max(innerHeight * 0.2, bottom - top);
        return { x: 0, y: top / innerHeight, width: width / innerWidth, height: height / innerHeight };
    });
    return { first, second };
}

function toCss({ x, y, width, height }: HydraFraming['first']) {
    return { left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` };
}
