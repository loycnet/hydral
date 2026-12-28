// For the examples that use datatable-tree, whose bundles cannot load a style sheet
import 'datatable-tree/datatable.css';

import useBaseUrl from '@docusaurus/useBaseUrl';
import { useColorMode } from '@docusaurus/theme-common';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import type { Demo as MountedDemo, DemoLook, EditorLook, SharedState } from '../../heads/demoHost';
import { headLabels, loadHead, type HeadBundle, type HeadName } from '../heads';

export interface HeadDemoProps extends EditorLook {
    head: HeadName;
    /** The bundle that has the head, if it is not named after it. */
    bundle?: HeadBundle;
    /** A module, and the name of its component to show. */
    code: string;
    name: string;
    /** The least height of the result, in pixels. */
    height?: number;
    /** See `DemoLook`. Not for changing often. */
    size?: DemoLook['size'];
    /** Whether to use dark colors (by default, if the page does). */
    isDark?: boolean;
    /** State that the code can import from './shared'. The first one stays in use. */
    shared?: SharedState;
    className?: string;
    onError(message: string | undefined): void;
    /** Called when the code has rendered. */
    onShown?(): void;
    /** Called when the demo is in or near the window; the head's bundle loads after what it returns. */
    beforeLoad?(): Promise<void>;
    /** Called if the demo is not near the window at first, so that it does not load yet. */
    onOutOfView?(): void;
}

/** The result of the code in one head, whose bundle loads when the demo scrolls into view. */
export function HeadDemo(p: HeadDemoProps): ReactNode {
    const { head, code, name, height, labelPlacement, tooltipMode, readOnly, size, onError } = p, bundle = p.bundle ?? head;
    const element = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState<MountedDemo>();
    const isPageDark = useColorMode().colorMode === 'dark', isDark = p.isDark ?? isPageDark;
    const baseUrl = useBaseUrl('/'), shared = useRef(p.shared);
    const latest = useRef(p);
    latest.current = p;

    useEffect(() => {
        let demo: MountedDemo | undefined, isUnmounted = false;
        const observer = new IntersectionObserver(async entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                try {
                    await latest.current.beforeLoad?.();
                    if (!isUnmounted) {
                        const mountDemo = await loadHead(bundle, baseUrl);
                        if (!isUnmounted)
                            setMounted(demo = mountDemo(element.current!, report, shared.current));
                    }
                } catch (e) {
                    report(`Could not load the ${headLabels[head]} head: ${e}`);
                }
            } else
                latest.current.onOutOfView?.();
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
    }, [head, bundle, baseUrl, onError]);

    const shownCode = useRef(code);
    useEffect(() => {
        if (mounted) {
            // Wait for a pause in typing
            let isObsolete = false;
            const timer = setTimeout(() => {
                shownCode.current = code;
                void mounted.show(code, name, { isDark, labelPlacement, tooltipMode, readOnly, size }, () => {
                    if (!isObsolete)
                        latest.current.onShown?.();
                });
            }, code === shownCode.current ? 0 : 300);
            return () => {
                isObsolete = true;
                clearTimeout(timer);
            };
        }
    }, [mounted, code, name, isDark, labelPlacement, tooltipMode, readOnly, size]);

    return <div ref={element} className={p.className}
                style={{ minHeight: height, '--demo-height': height && `${height}px` } as CSSProperties}/>;
}
