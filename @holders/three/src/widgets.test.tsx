import { holdValue } from '@holders/core';
import { c, e, initUi } from '@holders/core/react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { threeHead } from './head.js';
import { ThreeStage, useThreeStage } from './stage.js';
import { resolveStageConfig, type StageEngine } from './stageEngine.js';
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
        const htmlLayer = container.querySelector('.h-three-html') as HTMLElement;
        expect(htmlLayer).not.toBeNull();
        expect(htmlLayer.style.position).toBe('relative');
        expect(container.querySelector('canvas.h-three-front')).not.toBeNull();
        expect(stage.style.getPropertyValue('--h-text')).toBe('#e6edf3');
        expect(stage.style.getPropertyValue('--h-three-text-shadow')).toContain('0 0 2px');

        rerender(
            <ThreeStage mode="light" style={{ width: 800, height: 600 }}>
                <div>Hello 3D</div>
            </ThreeStage>,
        );
        expect(stage.dataset.mode).toBe('light');
        expect(stage.style.getPropertyValue('--h-text')).toBe('#1f2328');
        expect(stage.style.getPropertyValue('--h-three-text-shadow')).toContain('rgba(255, 255, 255');
    });

    it('tilts the covered overlapping SplitPane pane and applies clip-path occlusion', () => {
        const restoreMetrics = mockBoxMetrics(500, 400);
        try {
            const { container } = render(
                <ThreeStage mode="dark" perspective={1100} style={{ width: 800, height: 600 }}>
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
            restoreMetrics();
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
        const restoreMetrics = mockBoxMetrics(500, 400);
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
            restoreMetrics();
        }
    });

    it('keeps ListBox flat by default and supports opt-in textured scroll-synced backdrops', () => {
        let engine: StageEngine | undefined;
        const selected = holdValue('Alpha');
        const options = ['Alpha', 'Beta', 'Gamma'];
        const { container } = render(
            <ThreeStage mode="dark">
                <CaptureEngine onEngine={eng => { engine = eng; }}/>
                <e.ListBox label="Default list" value={selected} options={options}/>
                <e.ListBox label="Wood list" value={selected} options={options}
                           threeSurface={{ bumpKind: 'wood', scrollSync: true }}/>
            </ThreeStage>,
        );
        const listBoxes = container.querySelectorAll('.h-ListBox');
        expect(listBoxes[0].className).not.toContain('h-three-surface');
        expect(listBoxes[1].className).toContain('h-three-surface');

        const woodList = listBoxes[1].querySelector('.h-list') as HTMLElement;
        woodList.scrollTop = 64;
        fireEvent.scroll(woodList);
        const entry = engine!.getDebugState().surfaceEntries.find(s => s.element === woodList);
        expect(entry).toBeDefined();
        expect(entry!.scrollY).toBe(64);
    });

    it('scrolls the stage backdrop with 0.6x parallax when the HTML layer scrolls', () => {
        let engine: StageEngine | undefined;
        const { container } = render(
            <ThreeStage mode="dark" scrollable style={{ width: 800, height: 600 }}>
                <CaptureEngine onEngine={eng => { engine = eng; }}/>
                <div style={{ height: 2400 }}>Tall content</div>
            </ThreeStage>,
        );
        const htmlLayer = container.querySelector('.h-three-html') as HTMLElement;
        engine!.syncFrame(0, true);
        const beforeUvTop = engine!.getDebugState().stageBackdropUvTop;

        htmlLayer.scrollTop = 320;
        engine!.syncFrame(0, true);
        const afterUvTop = engine!.getDebugState().stageBackdropUvTop;
        // 320px * 0.6 parallax / 192px default tile size = 1.0 UV tile shift
        expect(beforeUvTop - afterUvTop).toBeCloseTo(1.0, 4);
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

    it.each([0, 1] as const)('Bug_2026_12_OverlapSplitPaneNoZJumpWhenBothFit_focus%d', focused => {
        let engine: StageEngine | undefined;
        const restoreMetrics = mockBoxMetrics(500, 400);
        try {
            const rightSize = holdValue(241);
            const renderSplit = () => (
                <ThreeStage mode="dark" fov={75} style={{ width: 800, height: 600 }}>
                    <CaptureEngine onEngine={eng => { engine = eng; }}/>
                    <c.SplitPane left={{ size: 260, minSize: 100 }} right={{ size: rightSize, minSize: 100 }}>
                        <div>Left</div>
                        <div>Right</div>
                    </c.SplitPane>
                    <c.SplitPane left={{ size: 200 }}>
                        <div>Single left</div>
                        <div>Single right</div>
                    </c.SplitPane>
                </ThreeStage>
            );
            // 1px overlap: 260 + 241 = 501 > 500
            const { container, rerender } = render(renderSplit());
            const panes = container.querySelectorAll<HTMLElement>('.h-SplitPane');
            const overlapLeft = panes[0].querySelector('.h-left') as HTMLElement;
            const overlapRight = panes[0].querySelector('.h-right') as HTMLElement;
            const singleLeft = panes[1].querySelector('.h-left') as HTMLElement;
            const focusedPane = focused === 0 ? overlapLeft : overlapRight;
            const coveredPane = focused === 0 ? overlapRight : overlapLeft;
            fireEvent.pointerDown(focusedPane);
            engine!.syncFrame(0, true);

            const getZ = (el: HTMLElement) => engine!.getDebugState().surfaceEntries.find(s => s.element === el)!.z;
            const leftOverlapZ = getZ(overlapLeft);
            const rightOverlapZ = getZ(overlapRight);
            expect(getZ(focusedPane)).toBeCloseTo(1.5 / 24);
            expect(getZ(coveredPane)).toBe(0);

            // Both fit: 260 + 240 = 500 <= 500
            rightSize.set(240);
            rerender(renderSplit());
            engine!.syncFrame(0, true);
            const leftFitZ = getZ(overlapLeft);
            const rightFitZ = getZ(overlapRight);

            // Neither pane jumps to recessed zOffset (-26) or suffers a >0.1px Z discontinuity
            expect(Math.abs(leftFitZ - leftOverlapZ)).toBeLessThan(0.1);
            expect(Math.abs(rightFitZ - rightOverlapZ)).toBeLessThan(0.1);
            expect(leftFitZ).toBe(0);
            expect(rightFitZ).toBe(0);
            rightSize.set(252);
            rerender(renderSplit());
            engine!.syncFrame(0, true);
            expect(getZ(focusedPane)).toBeCloseTo(0.75);

            // Deep overlap lifts either focused pane by the full boost.
            rightSize.set(300);
            rerender(renderSplit());
            engine!.syncFrame(0, true);
            expect(getZ(focusedPane) - getZ(coveredPane)).toBeCloseTo(1.5);
            // Single-sided SplitPanes still recess normally
            expect(getZ(singleLeft)).toBeLessThan(0);
        } finally {
            restoreMetrics();
        }
    });

    it.each([false, undefined] as const)(
        'Bug_2026_12_NestedOverlapNoZJumpWhenBothFit_outerSurface%s', outerSurface => {
            let engine: StageEngine | undefined;
            const restoreMetrics = mockBoxMetrics(500, 400);
            try {
                const bottomSize = holdValue(141);
                const renderSplit = () => (
                    <ThreeStage mode="dark" fov={75}>
                        <CaptureEngine onEngine={eng => { engine = eng; }}/>
                        <c.SplitPane left={{ size: 350 }} right={{ size: 300 }} threeSurface={outerSurface}>
                            <div>Left</div>
                            <c.SplitPane top={{ size: 260 }} bottom={{ size: bottomSize }}>
                                <div>Top</div>
                                <ThreeSurface surface={{ zOffset: 8 }}>Raised bottom content</ThreeSurface>
                            </c.SplitPane>
                        </c.SplitPane>
                    </ThreeStage>
                );
                const { container, rerender } = render(renderSplit());
                const topPane = container.querySelector('.h-top') as HTMLElement;
                const bottomPane = container.querySelector('.h-bottom') as HTMLElement;
                const raisedContent = bottomPane.querySelector('.h-three-surface') as HTMLElement;
                const getZ = (el: HTMLElement) => engine!.getDebugState().surfaceEntries.find(s => s.element === el)!.z;
                engine!.syncFrame(0, true);
                const topOverlapZ = getZ(topPane);
                const bottomOverlapZ = getZ(bottomPane);
                const contentOverlapZ = getZ(raisedContent);

                bottomSize.set(140);
                rerender(renderSplit());
                engine!.syncFrame(0, true);
                expect(Math.abs(getZ(topPane) - topOverlapZ)).toBeLessThan(0.1);
                expect(Math.abs(getZ(bottomPane) - bottomOverlapZ)).toBeLessThan(0.1);
                expect(Math.abs(getZ(raisedContent) - contentOverlapZ)).toBeLessThan(0.1);
                expect(getZ(raisedContent)).toBeGreaterThan(8);
            } finally {
                restoreMetrics();
            }
        });

    it('Bug_2026_12_ScrollerLightsFadeSmoothlyEnteringSmallViewport', () => {
        expect(resolveStageConfig().parallaxStrength).toBe(60);
        let engine: StageEngine | undefined;
        let scrollerTop = 580;
        let innerClipBottom = 420;
        const { container } = render(
            <ThreeStage mode="dark" scrollable style={{ width: 800, height: 500 }}>
                <CaptureEngine onEngine={eng => { engine = eng; }}/>
                <div id="x-clip" style={{ overflowX: 'clip', overflowY: 'visible' }}>
                    <c.Scroller id="page-scroller" threeSurface={{ lights: 'auto', zOffset: -20 }}>
                        <div>Pump station P-7</div>
                    </c.Scroller>
                </div>
                <div id="inner-clip" style={{ overflow: 'auto', height: 220 }}>
                    <c.Scroller id="nested-scroller" threeSurface={{ lights: 'auto', zOffset: 0 }}>
                        <div>Nested inside Tabs</div>
                    </c.Scroller>
                </div>
            </ThreeStage>,
        );
        const stageEl = container.querySelector('.h-three-stage') as HTMLElement;
        const htmlEl = container.querySelector('.h-three-html') as HTMLElement;
        const xClip = container.querySelector('#x-clip') as HTMLElement;
        const pageScroller = container.querySelector('#page-scroller') as HTMLElement;
        const pageViewport = pageScroller.querySelector('.h-viewport') as HTMLElement;
        const innerClip = container.querySelector('#inner-clip') as HTMLElement;
        const nestedScroller = container.querySelector('#nested-scroller') as HTMLElement;
        const nestedViewport = nestedScroller.querySelector('.h-viewport') as HTMLElement;

        vi.spyOn(stageEl, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));
        vi.spyOn(stageEl, 'clientWidth', 'get').mockReturnValue(800);
        vi.spyOn(stageEl, 'clientHeight', 'get').mockReturnValue(500);
        vi.spyOn(htmlEl, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 780, 480));
        vi.spyOn(htmlEl, 'offsetWidth', 'get').mockReturnValue(780);
        vi.spyOn(htmlEl, 'offsetHeight', 'get').mockReturnValue(480);
        vi.spyOn(xClip, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 780, 1600));
        vi.spyOn(xClip, 'offsetWidth', 'get').mockReturnValue(780);
        vi.spyOn(xClip, 'offsetHeight', 'get').mockReturnValue(1600);
        for (const el of [pageScroller, pageViewport]) {
            vi.spyOn(el, 'getBoundingClientRect').mockImplementation(
                () => new DOMRect(40, scrollerTop, 600, 320));
            vi.spyOn(el, 'offsetWidth', 'get').mockReturnValue(600);
            vi.spyOn(el, 'offsetHeight', 'get').mockReturnValue(320);
        }
        vi.spyOn(innerClip, 'getBoundingClientRect').mockImplementation(
            () => new DOMRect(40, 200, 600, innerClipBottom - 200));
        vi.spyOn(innerClip, 'offsetWidth', 'get').mockReturnValue(600);
        vi.spyOn(innerClip, 'offsetHeight', 'get').mockImplementation(() => innerClipBottom - 200);
        let nestedTop = 421;
        for (const el of [nestedScroller, nestedViewport]) {
            vi.spyOn(el, 'getBoundingClientRect').mockImplementation(
                () => new DOMRect(40, nestedTop, 600, 200));
            vi.spyOn(el, 'offsetWidth', 'get').mockReturnValue(600);
            vi.spyOn(el, 'offsetHeight', 'get').mockReturnValue(200);
        }

        const getEntry = (el: HTMLElement) => engine!.getDebugState().surfaceEntries.find(s => s.element === el)!;

        // Just below a small 500px stage viewport (even inside an overflow-x:clip ancestor):
        // PointLights are already active across their physical reach while offscreen fixtures stay hidden.
        engine!.syncFrame(0, true);
        const beforeEnter = getEntry(pageViewport);
        expect(beforeEnter.lightIntensity).toBeGreaterThan(0);
        expect(beforeEnter.frontVisible).toBe(false);

        // Crossing into the viewport reveals fixtures smoothly with zero sudden intensity jump
        scrollerTop = 460;
        engine!.syncFrame(0, true);
        const afterEnter = getEntry(pageViewport);
        expect(afterEnter.lightIntensity).toBeCloseTo(beforeEnter.lightIntensity, 4);
        expect(afterEnter.frontVisible).toBe(true);

        // Far below physical light reach (> 540px off-screen): intensity zeroes without hiding backPivot
        scrollerTop = 1200;
        engine!.syncFrame(0, true);
        const farOff = getEntry(pageViewport);
        expect(farOff.lightIntensity).toBe(0);
        expect(farOff.visible).toBe(true);

        // A non-recessed container just outside an inner clip (y=421 vs clip bottom=420) hides its
        // 3D lamp fixtures so protruding vertices cannot project back across the clip edge, and
        // fades its lights completely to 0 once past the fade margin.
        innerClipBottom = 420;
        engine!.syncFrame(0, true);
        expect(getEntry(nestedViewport).frontVisible).toBe(false);
        nestedTop = 620;
        engine!.syncFrame(0, true);
        expect(getEntry(nestedViewport).lightIntensity).toBe(0);
    });
});

/** Supplies layout sizes for widget tests and restores inherited DOM getters afterwards. */
function mockBoxMetrics(width: number, height: number): () => void {
    const mocks = [
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width),
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height),
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width),
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height),
    ];
    return () => {
        for (const mock of mocks) {
            mock.mockRestore();
        }
    };
}
