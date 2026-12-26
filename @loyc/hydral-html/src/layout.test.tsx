import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { htmlHead } from './head.js';
import { installTheme } from './css/themes.js';

type Metric = 'offsetWidth' | 'offsetHeight' | 'clientWidth' | 'clientHeight' | 'scrollWidth' | 'scrollHeight';
const metrics: Metric[] = ['offsetWidth', 'offsetHeight', 'clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight'];

describe('T44 HTML layout widgets', () => {
    let restoreLayout: (() => void) | undefined;
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(() => {
        cleanup();
        restoreLayout?.();
        restoreLayout = undefined;
    });

    test('Scroller: adornments stack, and their thickness becomes scroll room around the content', () => {
        // Sizes of the adornments, by the first class of their content
        const adornmentSizes: Record<string, [number, number]> = {
            title: [200, 25], 'h-HScrollBar': [100, 20], 'h-VScrollBar': [20, 100],
        };
        const viewport: Partial<Record<Metric, number>> = { offsetWidth: 400, clientWidth: 400, scrollWidth: 1000 };
        mockLayout((element, metric) => {
            const size = adornmentSizes[element.firstElementChild?.className.split(' ')[0] ?? ''];
            return element.classList.contains('h-viewport') ? viewport[metric] ?? 0
                : !element.classList.contains('h-adornment') || !size ? 0
                : metric === 'offsetWidth' ? size[0] : metric === 'offsetHeight' ? size[1] : 0;
        });
        const { container } = render(<c.Scroller scrollBars="stumpy" adornments={[
            { at: 'top-left', content: <div className="title">Diagram</div> },
        ]}>Content</c.Scroller>);
        const root = container.querySelector<HTMLElement>('.h-Scroller')!;
        expect(root.getAttribute('data-state')).toBe('fill hidden-scrollbars');
        expect(root.querySelector<HTMLElement>('.h-content')!.style.padding).toBe('25px 20px 20px 0px');
        // The vertical scroll bar keeps the corner, and each adornment stops at the far end of its edge
        const adornments = [...root.querySelectorAll<HTMLElement>('.h-adornment')];
        expect(adornments.map(({ style }) => [style.left || style.right, style.top || style.bottom, style.maxWidth]))
            .toEqual([['0px', '0px', '100%'], ['0px', '0px', '100%'], ['24px', '0px', 'calc(100% - 24px)']]);
        expect(adornments[1].style.maxHeight).toBe('100%');
        // T47: a 20px thumb (5% of 400px) over 1000px of content makes a 50px horizontal scroll bar
        expect(root.querySelector<HTMLElement>('.h-HScrollBar')!.style.getPropertyValue('--h-scrollbar-length'))
            .toBe('50px');
    });

    test('T72 Scroller with direction="vertical" scrolls only vertically, with content as wide as the viewport', () => {
        const { container } = render(<c.Scroller direction="vertical">Content</c.Scroller>);
        const root = container.querySelector<HTMLElement>('.h-Scroller')!;
        expect(root.getAttribute('data-state')).toBe('fill vertical');
        expect(getComputedStyle(root.querySelector('.h-viewport')!).overflowX).toBe('hidden');
        expect(getComputedStyle(root.querySelector('.h-content')!).width).toBe('100%');
    });

    test("Scroller: the viewport, which the browser scrolls, takes the Scroller's scrollPadding", () => {
        const { container } = render(<c.Scroller style={{ scrollPadding: '40px 20px' }}>Content</c.Scroller>);
        const viewport = getComputedStyle(container.querySelector('.h-viewport')!);
        expect([viewport.getPropertyValue('scroll-padding-top'), viewport.getPropertyValue('scroll-padding-left')])
            .toEqual(['40px', '20px']);
    });

    test('Regression_2026_12_ScrollBarStyle: themes and nested styles can set a bar length', () => {
        const remove = installTheme({ HScrollBar: { width: 123 } });
        try {
            render(<><m.HScrollBar/><m.VScrollBar style={{ height: 234, '&:disabled': { opacity: 0.5 } }}/></>);
            const [horizontal, vertical] = screen.getAllByRole('scrollbar');
            expect(getComputedStyle(horizontal).width).toBe('123px');
            expect(getComputedStyle(vertical).height).toBe('234px');
        } finally {
            remove();
        }
    });

    test('HScrollBar: the thumb shows the visible part, dragging it scrolls, and the track pages', () => {
        const viewport: Partial<Record<Metric, number>> = { clientWidth: 400, scrollWidth: 1000 };
        mockLayout((element, metric) => element.classList.contains('h-viewport') ? viewport[metric] ?? 0
            : element.classList.contains('h-track') && metric === 'clientWidth' ? 100 : 0);
        const scrollX = holdValue(0);
        const { container } = render(<c.Scroller sizing="fit" scrollX={scrollX}
                                                 adornments={[{ at: 'bottom-left', content: <m.HScrollBar/> }]}>
            Content
        </c.Scroller>);
        const thumb = container.querySelector<HTMLElement>('.h-thumb')!;
        expect([thumb.style.left, thumb.style.width]).toEqual(['0px', '40px']);
        fireEvent.pointerDown(thumb, { button: 0, clientX: 10, clientY: 0 });
        fireEvent.pointerMove(thumb, { clientX: 20, clientY: 0 }); // 600px of scrolling over 60px of track
        fireEvent.pointerUp(thumb);
        expect([scrollX.get(), thumb.style.left]).toEqual([100, '10px']);
        fireEvent.pointerDown(container.querySelector('.h-track')!, { button: 0, clientX: 90, clientY: 0 });
        expect(scrollX.get()).toBe(460);
    });

    test('Regression_2026_12_ScrollBarDimensions: an explicit value still inherits Scroller dimensions', () => {
        const viewport: Partial<Record<Metric, number>> = { clientWidth: 400, scrollWidth: 1000 };
        mockLayout((element, metric) => element.classList.contains('h-viewport') ? viewport[metric] ?? 0
            : element.classList.contains('h-track') && metric === 'clientWidth' ? 100 : 0);
        const value = holdValue(100);
        const { container } = render(<c.Scroller adornments={[
            { at: 'bottom-right', content: <m.HScrollBar value={value}/> },
        ]}>Content</c.Scroller>);
        const thumb = container.querySelector<HTMLElement>('.h-thumb')!;
        expect([thumb.style.left, thumb.style.width]).toEqual(['10px', '40px']);
        fireEvent.pointerDown(container.querySelector('.h-track')!, { button: 0, clientX: 90 });
        expect(value.get()).toBe(460);
    });

    test('T49 a scroll bar\'s arrows scroll 40px when pressed, and repeat faster and faster while held', () => {
        vi.useFakeTimers();
        const capture = vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
        try {
            const value = holdValue(100);
            const { container } = render(<m.VScrollBar value={value} contentSize={1000} viewSize={200}/>);
            const [up, down] = ['.h-start-arrow', '.h-end-arrow'].map(name => container.querySelector(name)!);
            fireEvent.pointerDown(up, { button: 0 });
            fireEvent.pointerUp(up);
            expect(value.get()).toBe(60);
            fireEvent.pointerDown(down, { button: 0 });
            act(() => vi.advanceTimersByTime(1000)); // (1 s / 0.5 s)² = 4 steps in all
            fireEvent.pointerUp(down);
            act(() => vi.advanceTimersByTime(500));
            expect(value.get()).toBe(60 + 4 * 40);
        } finally {
            capture.mockRestore();
            vi.useRealTimers();
        }
    });

    test('a stepper\'s triangles step when pressed, faster and faster while held, and show which is held', () => {
        vi.useFakeTimers();
        const capture = vi.fn();
        Object.assign(SVGElement.prototype, { setPointerCapture: capture });
        try {
            const count = holdValue(5);
            const { container } = render(<e.NumberBox label="Count" value={count} step={1}/>);
            const [up, down] = ['.h-up', '.h-down'].map(name => container.querySelector(name)!);
            fireEvent.pointerDown(down, { pointerId: 1 });
            expect(down.getAttribute('data-state')).toBe('pressed');
            act(() => vi.advanceTimersByTime(1000)); // (1 s / 0.5 s)² = 4 steps in all
            fireEvent.pointerUp(down, { pointerId: 1 });
            fireEvent.pointerDown(up, { pointerId: 1 });
            fireEvent.pointerUp(up, { pointerId: 1 });
            expect([count.get(), capture.mock.calls.length, down.getAttribute('data-state')]).toEqual([2, 2, null]);
        } finally {
            Reflect.deleteProperty(SVGElement.prototype, 'setPointerCapture');
            vi.useRealTimers();
        }
    });

    test('Regression_2026_12_DisabledStepper: disabling a held control stops repeating', () => {
        vi.useFakeTimers();
        Object.assign(SVGElement.prototype, { setPointerCapture: vi.fn() });
        try {
            const stepBy = vi.fn();
            const { container, rerender } = render(<m.StepperButtons stepBy={stepBy}/>);
            fireEvent.pointerDown(container.querySelector('.h-up')!, { pointerId: 1 });
            expect(stepBy).toHaveBeenCalledTimes(1);
            rerender(<m.StepperButtons stepBy={stepBy} disabled/>);
            act(() => vi.advanceTimersByTime(1000));
            expect(stepBy).toHaveBeenCalledTimes(1);
            expect(container.querySelector('.h-up')!.getAttribute('data-state')).toBe('disabled');
        } finally {
            Reflect.deleteProperty(SVGElement.prototype, 'setPointerCapture');
            vi.useRealTimers();
        }
    });

    test('Regression_2026_12_StepperPointerButton: secondary mouse buttons do not step', () => {
        vi.useFakeTimers();
        Object.assign(SVGElement.prototype, { setPointerCapture: vi.fn() });
        try {
            const stepBy = vi.fn();
            const { container } = render(<m.StepperButtons stepBy={stepBy}/>);
            fireEvent.pointerDown(container.querySelector('.h-up')!, { pointerId: 1, button: 2 });
            act(() => vi.advanceTimersByTime(1000));
            expect(stepBy).not.toHaveBeenCalled();
        } finally {
            Reflect.deleteProperty(SVGElement.prototype, 'setPointerCapture');
            vi.useRealTimers();
        }
    });

    test('Regression_2026_12_StepperAutoFocus: a Stepper with `autoFocus` focuses its buttons', () => {
        render(<e.Stepper label="Count" value={holdValue(5)} autoFocus/>);
        expect(document.activeElement).toBe(screen.getByRole('spinbutton', { name: 'Count' }));
    });

    test('Draggable captures the pointer, and has the states of its axis and of dragging', () => {
        const capture = vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
        render(<m.Draggable xValue={holdValue(0)}>Handle</m.Draggable>);
        const handle = screen.getByText('Handle');
        fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 0, clientY: 0 });
        fireEvent.pointerMove(handle, { pointerId: 7, clientX: 5, clientY: 0 });
        expect([capture.mock.calls[0][0], handle.getAttribute('data-state')]).toEqual([7, 'horizontal dragging']);
        fireEvent.pointerUp(handle, { pointerId: 7 });
        expect(handle.getAttribute('data-state')).toBe('horizontal');
        capture.mockRestore();
    });

    test.each(['pointerCancel', 'lostPointerCapture'] as const)(
        'Regression_2026_12_DragCancellation: %s restores values and ends the drag', event => {
            const x = holdValue(10), stop = vi.fn();
            render(<m.Draggable xValue={x} onStopDrag={stop}>Handle</m.Draggable>);
            const handle = screen.getByText('Handle');
            fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 10 });
            fireEvent.pointerMove(handle, { pointerId: 7, clientX: 30 });
            expect(x.get()).toBe(30);
            fireEvent[event](handle, { pointerId: 7 });
            fireEvent.pointerMove(handle, { pointerId: 7, clientX: 50 });
            expect(x.get()).toBe(10);
            expect(stop.mock.calls).toEqual([[true]]);
            expect(handle.getAttribute('data-state')).toBe('horizontal');
        });

    test('Regression_2026_12_DragPointer: other pointers cannot change or finish a drag', () => {
        const x = holdValue(10), stop = vi.fn();
        render(<m.Draggable xValue={x} onStopDrag={stop}>Handle</m.Draggable>);
        const handle = screen.getByText('Handle');
        fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 10 });
        fireEvent.pointerDown(handle, { button: 0, pointerId: 8, clientX: 100 });
        fireEvent.pointerMove(handle, { pointerId: 8, clientX: 120 });
        fireEvent.pointerUp(handle, { pointerId: 8 });
        expect([x.get(), stop.mock.calls]).toEqual([10, []]);
        fireEvent.pointerMove(handle, { pointerId: 7, clientX: 30 });
        fireEvent.pointerUp(handle, { pointerId: 7 });
        expect([x.get(), stop.mock.calls]).toEqual([30, [[false]]]);
    });

    test('Regression_2026_12_DragCapture: Escape releases pointer capture', () => {
        const capture = vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
        const hasCapture = vi.spyOn(HTMLElement.prototype, 'hasPointerCapture').mockReturnValue(true);
        const release = vi.spyOn(HTMLElement.prototype, 'releasePointerCapture').mockImplementation(() => {});
        try {
            render(<m.Draggable xValue={holdValue(0)}>Handle</m.Draggable>);
            const handle = screen.getByText('Handle');
            fireEvent.pointerDown(handle, { button: 0, pointerId: 7 });
            fireEvent.pointerMove(handle, { pointerId: 7, clientX: 20 });
            fireEvent.keyDown(document, { key: 'Escape' });
            expect(release.mock.calls).toEqual([[7]]);
        } finally {
            capture.mockRestore();
            hasCapture.mockRestore();
            release.mockRestore();
        }
    });

    test('SplitPane: the pane with settings has a width; the other takes the rest', () => {
        const { container } = render(<c.SplitPane right={{ size: 200, minSize: 50, className: 'side' }}>
            <span>Main</span><span>Side</span>
        </c.SplitPane>);
        const [main, side] = container.querySelectorAll<HTMLElement>('.h-pane');
        expect([main.className, main.style.flex, side.className, side.style.flexGrow, side.style.flexShrink,
                side.style.width, side.style.minWidth])
            .toEqual(['h-pane h-left h-split-pane', '1 1 0px', 'h-pane h-right h-split-pane side', '0', '1',
                      '200px', '50px']);
        expect(container.firstElementChild!.getAttribute('data-state')).toBe('horizontal');
    });

    test('SplitPane with both sides: panes that do not fit overlap, and the clicked one goes on top', () => {
        mockLayout((element, metric) =>
            element.classList.contains('h-SplitPane') && metric === 'clientWidth' ? 500 : 0);
        const { container } = render(<c.SplitPane left={{ size: 300 }} right={{ size: 400 }}>
            <span>Chat</span><span>Sidebar</span>
        </c.SplitPane>);
        const [chat, sidebar] = container.querySelectorAll<HTMLElement>('.h-pane');
        const separator = screen.getByRole('separator');
        expect(container.firstElementChild!.getAttribute('data-state')).toBe('horizontal overlapping');
        expect([chat.getAttribute('data-state'), chat.style.width, sidebar.style.width, separator.style.left])
            .toEqual(['covered', '300px', '400px', '100px']);
        fireEvent.pointerDown(screen.getByText('Chat'));
        expect([chat.getAttribute('data-state'), sidebar.getAttribute('data-state'), separator.style.left])
            .toEqual([null, 'covered', '300px']);
    });

    test('SplitPane with both sides: a focused holder sets the pane on top, and clicks set it', () => {
        mockLayout((element, metric) =>
            element.classList.contains('h-SplitPane') && metric === 'clientWidth' ? 500 : 0);
        const focused = holdValue<0 | 1>(0);
        const renderSplit = () => <c.SplitPane left={{ size: 300 }} right={{ size: 400 }} focused={focused}>
            <span>Chat</span><span>Sidebar</span>
        </c.SplitPane>;
        const { container, rerender } = render(renderSplit());
        const [chat, sidebar] = container.querySelectorAll<HTMLElement>('.h-pane');
        expect([chat.getAttribute('data-state'), sidebar.getAttribute('data-state')]).toEqual([null, 'covered']);
        fireEvent.pointerDown(screen.getByText('Sidebar'));
        expect(focused.get()).toBe(1);
        focused.set(0);
        rerender(renderSplit());
        expect(sidebar.getAttribute('data-state')).toBe('covered');
    });

    test('Bug_2026_12_SplitPaneFocusDoesNotMoveSeparatorWhenBothFit', () => {
        mockLayout((element, metric) =>
            element.classList.contains('h-SplitPane') && metric === 'clientWidth' ? 1000 : 0);
        const leftSize = holdValue(300), rightSize = holdValue(400);
        const { container } = render(<c.SplitPane left={{ size: leftSize }} right={{ size: rightSize }}>
            <span>Chat</span><span>Sidebar</span>
        </c.SplitPane>);
        const [chat, sidebar] = container.querySelectorAll<HTMLElement>('.h-pane');
        const separator = screen.getByRole('separator');
        // Initially lastResized is 1 (right), so right keeps 400px and left gets 600px
        expect([chat.style.width, sidebar.style.width, separator.style.left]).toEqual(['600px', '400px', '600px']);
        // Clicking the left pane must not jump the separator
        fireEvent.pointerDown(screen.getByText('Chat'));
        expect([chat.style.width, sidebar.style.width, separator.style.left]).toEqual(['600px', '400px', '600px']);
        // Moving the separator while left is focused resizes left from 600px (without jumping)
        // and makes it lastResized
        fireEvent.keyDown(separator, { key: 'ArrowLeft' });
        expect([leftSize.get(), chat.style.width, sidebar.style.width, separator.style.left])
            .toEqual([590, '590px', '410px', '590px']);
        // Focusing the right pane still leaves the separator where it was
        fireEvent.pointerDown(screen.getByText('Sidebar'));
        expect([chat.style.width, sidebar.style.width, separator.style.left]).toEqual(['590px', '410px', '590px']);
    });

    /** Makes jsdom report sizes, which it otherwise reports as 0. */
    function mockLayout(getSize: (element: HTMLElement, metric: Metric) => number) {
        const saved = metrics.map(metric =>
            [metric, Object.getOwnPropertyDescriptor(HTMLElement.prototype, metric)] as const);
        for (const metric of metrics) {
            Object.defineProperty(HTMLElement.prototype, metric, {
                configurable: true,
                get(this: HTMLElement) { return getSize(this, metric); },
            });
        }
        restoreLayout = () => {
            for (const [metric, descriptor] of saved) {
                if (descriptor)
                    Object.defineProperty(HTMLElement.prototype, metric, descriptor);
                else
                    Reflect.deleteProperty(HTMLElement.prototype, metric);
            }
        };
    }
});
