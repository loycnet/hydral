// For the examples that use datatable-tree, whose bundles cannot load a style sheet
import 'datatable-tree/datatable.css';

import useBaseUrl from '@docusaurus/useBaseUrl';
import { useColorMode } from '@docusaurus/theme-common';
import type { LabelPlacement } from '@loyc/hydra/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import type { Demo as MountedDemo, SharedState } from '../../heads/demoHost';
import { headLabels, loadHead, type HeadName } from '../heads';

export interface HeadDemoProps {
    head: HeadName;
    /** A module, and the name of its component to show. */
    code: string;
    name: string;
    /** The least height of the result, in pixels. */
    height?: number;
    labelPlacement?: LabelPlacement;
    /** Whether to use dark colors (by default, if the page does). */
    isDark?: boolean;
    /** State that the code can import from './shared'. The first one stays in use. */
    shared?: SharedState;
    className?: string;
    onError(message: string | undefined): void;
}

/** The result of the code in one head, whose bundle loads when the demo scrolls into view. */
export function HeadDemo(p: HeadDemoProps): ReactNode {
    const { head, code, name, height, labelPlacement, onError } = p;
    const element = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState<MountedDemo>();
    const isPageDark = useColorMode().colorMode === 'dark', isDark = p.isDark ?? isPageDark;
    const baseUrl = useBaseUrl('/'), shared = useRef(p.shared);

    useEffect(() => {
        let demo: MountedDemo | undefined, isUnmounted = false;
        const observer = new IntersectionObserver(async entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                try {
                    const mountDemo = await loadHead(head, baseUrl);
                    if (!isUnmounted)
                        setMounted(demo = mountDemo(element.current!, report, shared.current));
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

    return <div ref={element} className={p.className}
                style={{ minHeight: height, '--demo-height': height && `${height}px` } as CSSProperties}/>;
}
