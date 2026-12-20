import { holdValue } from '@holders/core';
import { c, initUi } from '@holders/core/react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { threeHead } from './head.js';
import { ThreeStage, useThreeStage } from './stage.js';
import type { StageEngine } from './stageEngine.js';
import { ThreeSurface } from './surface.js';

function setBoxMetrics(el: HTMLElement, width: number, height: number, left = 0, top = 0): void {
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: width });
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: height });
    Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width });
    Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height });
    el.getBoundingClientRect = () => ({
        x: left, y: top, left, top, width, height, right: left + width, bottom: top + height,
        toJSON: () => ({}),
    });
}

function CaptureEngine({ onEngine }: { onEngine: (engine: StageEngine) => void }) {
    const stage = useThreeStage();
    if (stage) {
        onEngine(stage.engine);
    }
    return null;
}

describe('@holders/three widgets inside ThreeStage', () => {
    beforeEach(() => {
        initUi({ heads: threeHead });
    });

    afterEach(() => {
        cleanup();
    });

    it('renders the 3-layer stack and switches light/dark CSS tokens via mode', () => {
        const { container, rerender } = render(
            <ThreeStage mode="dark" style={{ width: 800, height: 600 }}>
                <div>Hello 3D</div>
            </ThreeStage>,
        );
        const stage = container.querySelector('.h-three-stage') as HTMLElement;
        expect(stage).not.toBeNull();
        expect(stage.dataset.mode).toBe('dark');
        expect(container.querySelector('canvas.h-three-back')).not.toBeNull();
        expect(container.querySelector('.h-three-html')).not.toBeNull();
        expect(container.querySelector('canvas.h-three-front')).not.toBeNull();
        expect(stage.style.getPropertyValue('--h-text')).toBe('#e6edf3');

        rerender(
            <ThreeStage mode="light" style={{ width: 800, height: 600 }}>
                <div>Hello 3D</div>
            </ThreeStage>,
        );
        expect(stage.dataset.mode).toBe('light');
        expect(stage.style.getPropertyValue('--h-text')).toBe('#1f2328');
    });

    it('tilts the covered overlapping SplitPane pane and applies clip-path occlusion', () => {
        const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
        const originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 500 });
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 400 });
        try {
            const { container } = render(
                <ThreeStage mode="dark" style={{ width: 800, height: 600 }}>
                    <c.SplitPane left={{ size: 350, minSize: 100 }} right={{ size: 300, minSize: 100 }}>
                        <div>Left pane</div>
                        <div>Right pane</div>
                    </c.SplitPane>
                </ThreeStage>,
            );
            const split = container.querySelector('.h-SplitPane') as HTMLElement;
            const leftPane = container.querySelector('.h-left') as HTMLElement;
            const rightPane = container.querySelector('.h-right') as HTMLElement;
            expect(split.dataset.state).toContain('overlapping');
            expect(leftPane.dataset.state).toContain('covered');
            expect(rightPane.dataset.state).toBeUndefined();
            expect(leftPane.style.transformOrigin).toBe('left center');
            expect(leftPane.style.transform).toContain('rotateY(');
            expect(leftPane.style.clipPath).toMatch(/^inset\(0(px)? \d+(\.\d+)?px 0(px)? 0(px)?\)$/);
            expect(rightPane.style.clipPath).toBe('');
            expect(split.style.perspective).toBe('1100px');

            fireEvent.pointerDown(leftPane);
            expect(rightPane.dataset.state).toContain('covered');
            expect(leftPane.dataset.state).toBeUndefined();
            expect(rightPane.style.transformOrigin).toBe('right center');
            expect(rightPane.style.clipPath).toMatch(/^inset\(0(px)? 0(px)? 0(px)? \d+(\.\d+)?px\)$/);
            expect(leftPane.style.clipPath).toBe('');
        } finally {
            if (originalClientWidth) {
                Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
            }
            if (originalClientHeight) {
                Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight);
            }
        }
    });

    it('renders stumpy scroll bars on Scroller and keeps 3D-backed containers transparent', () => {
        const scrollY = holdValue(0);
        const { container } = render(
            <ThreeStage mode="dark">
                <c.Scroller scrollBars="stumpy" scrollY={scrollY}
                            threeSurface={{ bumpKind: 'fabric', scrollSync: true, lights: 'auto' }}>
                    <div style={{ height: 1200 }}>Chat message</div>
                </c.Scroller>
                <c.GroupBox title="Lights">
                    <ThreeSurface surface={{ bumpKind: 'brushed' }}>Inside surface</ThreeSurface>
                </c.GroupBox>
            </ThreeStage>,
        );
        const scroller = container.querySelector('.h-Scroller') as HTMLElement;
        const groupBox = container.querySelector('.h-GroupBox') as HTMLElement;
        expect(scroller.className).toContain('h-three-surface');
        expect(scroller.style.backgroundColor).toBe('transparent');
        expect(container.querySelector('.h-VScrollBar')).not.toBeNull();
        expect(container.querySelector('.h-HScrollBar')).not.toBeNull();
        expect(groupBox.className).toContain('h-three-surface');
        expect(groupBox.style.backgroundColor).toBe('transparent');

        const viewport = container.querySelector('.h-viewport') as HTMLElement;
        setBoxMetrics(viewport, 400, 300);
        viewport.scrollTop = 120;
        fireEvent.scroll(viewport);
        expect(scrollY.get()).toBe(120);
    });

    it('orders nested surfaces, preserves outer transforms and scroll on defaults change', () => {
        let engine: StageEngine | undefined;
        const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
        const originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
        const originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        const originalOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 500 });
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 400 });
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 500 });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 400 });
        try {
            const renderTree = (groupKind: 'grain' | 'fabric') => (
                <StrictMode>
                    <ThreeStage mode="dark" containerDefaults={{ groupBox: { bumpKind: groupKind } }}>
                        <CaptureEngine onEngine={e => { engine = e; }}/>
                        <c.SplitPane left={{ size: 350 }} right={{ size: 300 }}>
                            <c.SplitPane top={{ size: 150 }}>
                                <c.Scroller scrollBars="stumpy"
                                            threeSurface={{ bumpKind: 'plaster', scrollSync: true }}>
                                    <div>Nested chat</div>
                                </c.Scroller>
                                <div>Lower</div>
                            </c.SplitPane>
                            <div>Right</div>
                        </c.SplitPane>
                    </ThreeStage>
                </StrictMode>
            );
            const { container, rerender } = render(renderTree('grain'));

            expect(engine).toBeDefined();
            const viewport = container.querySelector('.h-viewport') as HTMLElement;
            viewport.scrollTop = 95;
            fireEvent.scroll(viewport);
            engine!.syncFrame(0, true);

            const debug = engine!.getDebugState();
            // B1: stage backdrop must not write or test depth so leaning panes stay visible
            expect(debug.stageBackdropDepthWrite).toBe(false);
            expect(debug.stageBackdropDepthTest).toBe(false);

            // B2: nested scroller surface renders in front of its parent pane backdrop
            const leftPane = container.querySelector('.h-left') as HTMLElement;
            const paneEntry = debug.surfaceEntries.find(e => e.element === leftPane);
            const scrollerEntry = debug.surfaceEntries.find(e => e.element === viewport);
            expect(paneEntry).toBeDefined();
            expect(scrollerEntry).toBeDefined();
            expect(scrollerEntry!.z).toBeGreaterThan(paneEntry!.z);
            expect(scrollerEntry!.renderOrder).toBeGreaterThan(paneEntry!.renderOrder);

            // B4: nested non-overlapping SplitPane preserves outer leaning pane's 3D pivot matrix
            expect(scrollerEntry!.pivotMatrix.equals(paneEntry!.pivotMatrix)).toBe(true);
            expect(scrollerEntry!.pivotMatrix.elements[8]).not.toBe(0);

            // B7: changing containerDefaults must not re-register the surface or reset scrollY
            rerender(renderTree('fabric'));
            engine!.syncFrame(0, true);
            const afterEntry = engine!.getDebugState().surfaceEntries.find(e => e.element === viewport);
            expect(afterEntry?.id).toBe(scrollerEntry!.id);
            expect(afterEntry?.scrollY).toBe(95);
        } finally {
            if (originalClientWidth) {
                Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
            }
            if (originalClientHeight) {
                Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight);
            }
            if (originalOffsetWidth) {
                Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalOffsetWidth);
            }
            if (originalOffsetHeight) {
                Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight);
            }
        }
    });

    it('works gracefully outside ThreeStage without throwing', () => {
        const { container } = render(
            <c.SplitPane left={{ size: 200 }}>
                <c.Scroller scrollBars="stumpy">
                    <div>Plain HTML fallback</div>
                </c.Scroller>
                <c.GroupBox title="Box">Right</c.GroupBox>
            </c.SplitPane>,
        );
        const scroller = container.querySelector('.h-Scroller') as HTMLElement;
        expect(scroller.className).not.toContain('h-three-surface');
        expect(container.querySelector('.h-SplitPane')).not.toBeNull();
    });
});
