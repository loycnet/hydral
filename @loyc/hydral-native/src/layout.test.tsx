/// <reference lib="dom" />
import { holdValue, type Holder } from '@loyc/hydral';
import { c, e, initUi, m, useHeldState } from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, Profiler, useLayoutEffect, type ReactNode } from 'react';
import type { AccessibilityActionEvent, ScrollViewInstance, ViewProps } from 'react-native';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../test-kit/editLog.js';
import { nativeHead } from './head.js';
import { installTheme } from './css/styling.js';

// These tests run the React Native head with react-native-web in jsdom, whose responder system
// turns mouse and touch events into responder events. jsdom has no layout, so `layOut` reports
// sizes through react-native-web's `onLayout` handlers. What only a device can show: how native
// ScrollViews take touches over (here, a `dragstart` event terminates the responder instead),
// scrolling by swiping, hit slop, and the screen reader's actions (here, `fireAccessibilityAction`
// calls the handler that a View was given).

describe('T53 React Native layout widgets and Slider', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(cleanup);

    test('NumberBox and Stepper step with the screen reader\'s actions; Stepper is a spin button named by its '
         + 'label that shows its value, and NumberBox\'s stepper is hidden from screen readers', () => {
        const count = holdValue(5);
        render(<>
            <e.NumberBox label="Count" value={count} step={2}/>
            <e.Stepper label="Pumps" value={count} max={8} unit="pumps"/>
        </>);
        fireAccessibilityAction(screen.getByLabelText('Count'), 'increment');
        expect(count.get()).toBe(7);
        const spinButton = screen.getByRole('spinbutton', { name: 'Pumps' });
        fireAccessibilityAction(spinButton, 'increment');
        fireAccessibilityAction(spinButton, 'increment');
        expect(count.get()).toBe(8);
        expect(screen.getAllByText('8 pumps')).toHaveLength(1);
        expect(screen.getAllByRole('spinbutton')).toHaveLength(1);
    });

    test('Regression_2026_12_StepperKeys: standalone controls focus and step with arrow keys', () => {
        const count = holdValue(5);
        const { rerender } = render(<e.Stepper label="Count" value={count} step={2}/>);
        const control = screen.getByRole('spinbutton', { name: 'Count' });
        expect(control.tabIndex).toBe(0);
        fireEvent.keyDown(control, { key: 'ArrowUp' });
        expect(count.get()).toBe(7);
        fireEvent.keyDown(control, { key: 'ArrowDown' });
        expect(count.get()).toBe(5);
        rerender(<e.Stepper label="Count" value={count} step={2} disabled/>);
        fireEvent.keyDown(control, { key: 'ArrowUp' });
        expect(count.get()).toBe(5);
    });

    test('Regression_2026_12_StepperAutoFocus: a Stepper with `autoFocus` focuses its buttons', () => {
        render(<e.Stepper label="Count" value={holdValue(5)} autoFocus/>);
        expect(document.activeElement).toBe(screen.getByRole('spinbutton', { name: 'Count' }));
    });

    test('An editor whose label is on its border is named by its label, which comes first', () => {
        render(<>
            <e.TextBox label="Name" labelPlacement="border" value={holdValue('Ann')}/>
            <e.Slider label="Level" labelPlacement="border" value={holdValue(10)} min={0} max={50}/>
        </>);
        expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Ann');
        for (const name of ['Name', 'Level']) {
            const order = screen.getByText(name).compareDocumentPosition(screen.getByLabelText(name));
            expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
    });

    test('A bordered frame moves up by half the height of the label on its border, so that its top border runs '
         + 'through the label\'s middle; a Slider stays below its label', () => {
        render(<>
            <e.TextBox label="Name" labelPlacement="border" value={holdValue('Ann')}/>
            <e.Slider label="Level" labelPlacement="border" value={holdValue(10)} min={0} max={50}/>
        </>);
        const frame = getParent(screen.getByLabelText('Name'));
        expect(frame.style.marginTop).toBe('0px');
        layOut(screen.getByText('Name'), 40, 22);
        expect(frame.style.marginTop).toBe('-11px');
        expect(Reflect.get(screen.getByText('Level'), '__reactLayoutHandler')).toBeUndefined();
    });

    test('Regression_2026_12_RemovedBorderLabel: removing a measured label removes the frame overlap', () => {
        const value = holdValue('Ann');
        const { rerender } = render(<e.TextBox label="Name" labelPlacement="border" value={value}/>);
        layOut(screen.getByText('Name'), 40, 22);
        expect(getParent(screen.getByRole('textbox')).style.marginTop).toBe('-11px');
        layOut(screen.getByText('Name'), 40, 40);
        expect(getParent(screen.getByRole('textbox')).style.marginTop).toBe('-20px');
        rerender(<e.TextBox labelPlacement="border" value={value}/>);
        expect(getParent(screen.getByRole('textbox')).style.marginTop).toBe('');
    });

    test('Bug_2026_12_BorderLabelIndent: only labels on a bordered frame are indented', () => {
        render(<>
            <e.TextBox label="Name" labelPlacement="border" value={holdValue('Ann')}/>
            <e.Stepper label="Inlets" labelPlacement="border" value={holdValue(2)}/>
            <e.CheckBox label="Heated" labelPlacement="border" value={holdValue(false)}/>
        </>);
        expect(getComputedStyle(screen.getByText('Name')).marginLeft).toBe('8px');
        expect(getComputedStyle(screen.getByText('Name')).paddingLeft).toBe('3px');
        for (const name of ['Inlets', 'Heated']) {
            const label = getComputedStyle(screen.getByText(name));
            expect(label.marginLeft).toMatch(/^(0px)?$/);
            expect(label.paddingLeft).toMatch(/^(0px)?$/);
        }
    });

    test.each([{ readOnly: true }, { disabled: true }])(
        'Regression_2026_12_BorderLabelBackground: labels match their frame backgrounds with %j', states => {
            render(<c.FlexCol style={{ '--h-background': '#123456', '--h-field': '#abcdef' }}>
                <e.TextBox label="Name" labelPlacement="border" value={holdValue('Ann')} {...states}/>
                <e.ListBox label="Fluid" labelPlacement="border" value={holdValue('oil')}
                           list={['oil', 'water']} {...states}/>
            </c.FlexCol>);
            expect(getComputedStyle(screen.getByText('Name')).backgroundColor).toBe('rgb(18, 52, 86)');
            expect(getComputedStyle(screen.getByText('Fluid')).backgroundColor).toBe('rgb(171, 205, 239)');
        },
    );

    test('Draggable follows the touch that started a drag, ignoring other fingers', () => {
        const x = holdValue(10), stop = vi.fn();
        render(<m.Draggable xValue={x} onStopDrag={stop} nativeView={{ testID: 'handle' }}/>);
        const handle = screen.getByTestId('handle');
        fireEvent.touchStart(handle, touchesAt([[1, 10]], [1, 10]));
        fireEvent.touchMove(handle, touchesAt([[1, 30]], [1, 30]));
        expect(x.get()).toBe(30);
        fireEvent.touchStart(handle, touchesAt([[1, 30], [2, 200]], [2, 200])); // another finger
        fireEvent.touchMove(handle, touchesAt([[1, 30], [2, 300]], [2, 300]));
        expect(x.get()).toBe(30);
        fireEvent.touchEnd(handle, touchesAt([[1, 30]], [2, 300]));
        fireEvent.touchEnd(handle, touchesAt([], [1, 30]));
        expect(stop.mock.calls).toEqual([[false]]);
    });

    test('Draggable: a terminated responder cancels the drag, restoring the values', () => {
        const y = holdValue(10), stop = vi.fn();
        render(<m.Draggable yValue={y} yPerPixel={2} onStopDrag={stop} nativeView={{ testID: 'handle' }}/>);
        const handle = screen.getByTestId('handle');
        fireEvent.mouseDown(handle, { button: 0, buttons: 1, clientY: 10 });
        fireEvent.mouseMove(handle, { buttons: 1, clientY: 30 });
        expect(y.get()).toBe(50);
        fireEvent.dragStart(handle);
        expect([y.get(), stop.mock.calls]).toEqual([10, [[true]]]);
    });

    test('Draggable with keyStep is a slider whose increment and decrement actions act like arrow keys', () => {
        const x = holdValue(10), y = holdValue(10);
        render(<><m.Draggable xValue={x} keyStep={5} nativeView={{ 'aria-label': 'X' }}/>
            <m.Draggable yValue={y} keyStep={5} nativeView={{ 'aria-label': 'Y' }}/></>);
        fireAccessibilityAction(screen.getByRole('slider', { name: 'X' }), 'increment');
        fireAccessibilityAction(screen.getByRole('slider', { name: 'Y' }), 'decrement');
        expect([x.get(), y.get()]).toEqual([15, 5]);
    });

    test('SplitPane: dragging the separator resizes the pane with settings, within its limits', () => {
        const remove = installTheme({ SplitPane: { '& pane.right': { backgroundColor: 'rgb(1, 2, 3)' } } });
        try {
            const size = holdValue(200);
            render(<c.SplitPane right={{ size, minSize: 50 }}>
                <m.Span>Main</m.Span><m.Span>Side</m.Span>
            </c.SplitPane>);
            const [main, side] = [getPane('Main'), getPane('Side')];
            layOut(main, 500, 300);
            layOut(side, 200, 300);
            const separator = screen.getByRole('slider');
            expect([separator.getAttribute('aria-valuenow'), separator.getAttribute('aria-valuemax')])
                .toEqual(['200', '700']);
            expect([main.style.flexGrow, side.style.width, side.style.minWidth]).toEqual(['1', '200px', '50px']);
            expect(getComputedStyle(side).backgroundColor).toBe('rgb(1, 2, 3)');
            drag(separator, [500, 0], [400, 0]);
            expect(size.get()).toBe(300);
            drag(separator, [400, 0], [1000, 0]);
            expect(size.get()).toBe(50);
        } finally {
            act(remove);
        }
    });

    test('SplitPane without a holder: dragging the separator resizes the pane', () => {
        render(<c.SplitPane left={{ size: 200 }}><m.Span>Side</m.Span><m.Span>Main</m.Span></c.SplitPane>);
        const [side, main] = [getPane('Side'), getPane('Main')];
        layOut(side, 200, 300);
        layOut(main, 500, 300);
        drag(screen.getByRole('slider'), [200, 0], [280, 0]);
        expect(side.style.width).toBe('280px');
    });

    test('SplitPane with both sides: panes that do not fit overlap, and a touched pane goes on top', () => {
        const { container } = render(<c.SplitPane left={{ size: 300 }} right={{ size: 400 }}>
            <m.Span>Chat</m.Span><m.Span>Sidebar</m.Span>
        </c.SplitPane>);
        layOut(container.firstElementChild as HTMLElement, 500, 300);
        const [chat, sidebar, separator] = [getPane('Chat'), getPane('Sidebar'), screen.getByRole('slider')];
        expect([chat.style.width, sidebar.style.width, separator.style.left]).toEqual(['300px', '400px', '100px']);
        expect(Number(sidebar.style.zIndex)).toBeGreaterThan(Number(chat.style.zIndex));
        fireEvent.mouseDown(screen.getByText('Chat'), { button: 0, buttons: 1 });
        expect(separator.style.left).toBe('300px');
        expect(Number(chat.style.zIndex)).toBeGreaterThan(Number(sidebar.style.zIndex));
    });

    test('Scroller: adornments stack, and their thickness becomes scroll room around the content', () => {
        render(<c.Scroller adornments={[
            { at: 'top-left', content: <m.Span>Diagram</m.Span> },
            { at: 'bottom-right', content: <m.HScrollBar/> },
            { at: 'right-bottom', content: <m.VScrollBar/> },
        ]}><m.Span>Content</m.Span></c.Scroller>);
        const [hBar, vBar] = screen.getAllByRole('scrollbar');
        layOut(getParent(screen.getByText('Diagram')), 200, 25);
        layOut(getParent(hBar), 100, 16);
        layOut(getParent(vBar), 16, 100);
        const content = getParent(screen.getByText('Content'));
        expect([content.style.paddingTop, content.style.paddingRight, content.style.paddingBottom,
                content.style.paddingLeft]).toEqual(['25px', '16px', '16px', '0px']);
        expect([getParent(vBar).style.right, getParent(vBar).style.bottom]).toEqual(['0px', '20px']);
    });

    test('Bug_2026_12_FitScrollerCollapses: with sizing="fit", the viewport\'s height does not set its content\'s', () => {
        render(<>{(['fit', 'fill'] as const).map(sizing =>
            <c.Scroller key={sizing} sizing={sizing} direction="horizontal"><m.Span>{sizing}</m.Span></c.Scroller>)}</>);
        const getHeight = (text: string) => screen.getByText(text).parentElement!.style.height;
        expect([getHeight('fit'), getHeight('fill')]).toEqual(['', '0px']);
    });

    test('T72 Scroller with direction="vertical" makes its content as wide as the viewport, so text wraps', () => {
        render(<c.Scroller direction="vertical" nativeScrollView={{ testID: 'viewport' }}>
            <m.Span>Content</m.Span>
        </c.Scroller>);
        layOut(screen.getByTestId('viewport'), 300, 200);
        const content = getParent(screen.getByText('Content'));
        expect([content.style.width, content.style.minWidth]).toEqual(['300px', '']);
    });

    test('Regression_2026_12_ScrollerResize: a bottom request follows viewport height changes', () => {
        render(<c.Scroller direction="vertical" scrollY={holdValue(Infinity)}
                           nativeScrollView={{ testID: 'viewport' }}>
            <m.Span>Content</m.Span>
        </c.Scroller>);
        const viewport = screen.getByTestId('viewport');
        layOut(viewport, 400, 300);
        layOutContent(screen.getByText('Content'), 400, 1000);
        expect(viewport.scrollTop).toBe(700);
        layOut(viewport, 400, 500);
        expect(viewport.scrollTop).toBe(500);
    });

    test('Regression_2026_12_AdornmentSpace: a narrow viewport leaves zero room past the corner', () => {
        render(<c.Scroller scrollBars="stumpy" nativeScrollView={{ testID: 'viewport' }}>
            <m.Span>Content</m.Span>
        </c.Scroller>);
        layOut(screen.getByTestId('viewport'), 10, 30);
        const [vertical, horizontal] = screen.getAllByRole('scrollbar');
        layOut(getParent(vertical), 20, 16);
        expect(getParent(horizontal).style.maxWidth).toBe('0px');
        expect(getParent(horizontal).style.flexDirection).toBe('row');
        expect(getParent(vertical).style.flexDirection).toBe('column');
    });

    test('HScrollBar: the thumb shows the visible part, dragging it scrolls, and the track pages', () => {
        const scrollX = holdValue(0);
        render(<c.Scroller scrollX={scrollX} nativeScrollView={{ testID: 'viewport' }}
                           adornments={[{ at: 'bottom-left', content: <m.HScrollBar/> }]}>
            <m.Span>Content</m.Span>
        </c.Scroller>);
        layOut(screen.getByTestId('viewport'), 400, 300);
        layOutContent(screen.getByText('Content'), 1000, 300);
        const track = screen.getByRole('scrollbar').children[1] as HTMLElement;
        layOut(track, 100, 20);
        const thumb = track.firstElementChild as HTMLElement;
        expect([thumb.style.left, thumb.style.width]).toEqual(['0px', '40px']);
        drag(thumb, [10, 0], [20, 0]); // 600px of scrolling over 60px of track
        expect([scrollX.get(), thumb.style.left]).toEqual([100, '10px']);
        fireEvent.mouseDown(track, { button: 0, buttons: 1, clientX: 90 });
        fireEvent.mouseUp(track);
        expect(scrollX.get()).toBe(460);
    });

    test('T49 a scroll bar\'s arrows scroll 40px when pressed, and repeat faster and faster while held', () => {
        vi.useFakeTimers();
        try {
            const value = holdValue(100);
            render(<m.VScrollBar value={value} contentSize={1000} viewSize={200}/>);
            const [up, , down] = screen.getByRole('scrollbar').children;
            fireEvent.mouseDown(up, { button: 0, buttons: 1 });
            fireEvent.mouseUp(up);
            expect(value.get()).toBe(60);
            fireEvent.mouseDown(down, { button: 0, buttons: 1 });
            act(() => vi.advanceTimersByTime(1000)); // (1 s / 0.5 s)² = 4 steps in all
            fireEvent.mouseUp(down);
            act(() => vi.advanceTimersByTime(500));
            expect(value.get()).toBe(60 + 4 * 40);
        } finally {
            vi.useRealTimers();
        }
    });

    test('Scroller: scrollY follows scrolling and scrolls when changed; scrolling without scroll bars '
         + 'renders nothing again', () => {
        const renders = vi.fn(), commits = vi.fn();
        const view = render(<Scrolling scrollY={holdValue(0)}/>);
        const viewport = screen.getByTestId('viewport');
        layOut(viewport, 400, 300);
        layOutContent(screen.getByText('Content'), 400, 1000);
        view.rerender(<Scrolling scrollY={holdValue(120)}/>);
        expect(viewport.scrollTop).toBe(120);
        const scrollY = holdValue(0);
        view.rerender(<Scrolling scrollY={scrollY}/>);
        const [rendersBefore, commitsBefore] = [renders.mock.calls.length, commits.mock.calls.length];
        viewport.scrollTop = 50;
        fireEvent.scroll(viewport);
        expect([scrollY.get(), renders.mock.calls.length, commits.mock.calls.length])
            .toEqual([50, rendersBefore, commitsBefore]);

        function Scrolling(p: { scrollY: Holder<number> }) {
            return <Profiler id="Scroller" onRender={commits}>
                <c.Scroller scrollY={p.scrollY} nativeScrollView={{ testID: 'viewport' }}>
                    <Counted><m.Span>Content</m.Span></Counted>
                </c.Scroller>
            </Profiler>;
        }
        function Counted(p: { children: ReactNode }) {
            renders();
            return p.children;
        }
    });

    test('Regression_2026_12_ScrollBack: rendering does not undo scrolling that happens before effects run', () => {
        let now = 1000, position = 0;
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
        render(<App/>);
        const viewport = screen.getByTestId('viewport');
        layOut(viewport, 400, 300);
        layOutContent(screen.getByText('Content'), 400, 1000);
        act(() => scrollTo(50));
        clock.mockRestore();
        expect([viewport.scrollTop, position]).toEqual([100, 100]);

        function App() {
            const scrollY = useHeldState(0);
            position = scrollY.get();
            useLayoutEffect(() => {
                if (position === 50)
                    scrollTo(100);
            }, [position]);
            return <c.Scroller scrollY={scrollY} nativeScrollView={{ testID: 'viewport' }}>
                <m.Span>Content</m.Span>
            </c.Scroller>;
        }
        function scrollTo(y: number) {
            now += 1000; // since react-native-web skips events that come soon after another
            const viewport = screen.getByTestId('viewport');
            viewport.scrollTop = y;
            viewport.dispatchEvent(new Event('scroll', { bubbles: true }));
        }
    });

    test('Slider: a touch sets the value in steps, dragging changes it, and termination restores it', () => {
        const level = holdValue(50);
        render(<e.Slider label="Level" value={level} step={5} unit="%"/>);
        const slider = screen.getByRole('slider', { name: 'Level' });
        layOut(slider, 200, 44);
        expect([slider.getAttribute('aria-valuenow'), screen.getByText('50 %').textContent]).toEqual(['50', '50 %']);
        fireEvent.mouseDown(slider, { button: 0, buttons: 1, clientX: 52 });
        expect(level.get()).toBe(25);
        fireEvent.mouseMove(slider, { buttons: 1, clientX: 102 });
        expect(level.get()).toBe(50);
        fireEvent.mouseMove(slider, { buttons: 1, clientX: 162 });
        expect(level.get()).toBe(80);
        fireEvent.dragStart(slider);
        expect(level.get()).toBe(50);
        fireAccessibilityAction(slider, 'increment');
        expect([level.get(), slider.getAttribute('aria-valuetext')]).toEqual([55, '55 %']);
    });

    test('Slider: a read-only slider ignores touches and has no step actions', () => {
        const level = holdValue(50);
        render(<e.Slider label="Level" value={level} readOnly/>);
        const slider = screen.getByRole('slider', { name: 'Level' });
        layOut(slider, 200, 44);
        drag(slider, [10, 0], [20, 0]);
        expect([level.get(), findProps(slider, 'onAccessibilityAction')]).toEqual([50, undefined]);
    });

    test('Regression_2026_12_B: Scroller forwards its native ref and layout and content-size callbacks', () => {
        const ref = createRef<ScrollViewInstance>();
        const onLayout = vi.fn(), onContentSizeChange = vi.fn();
        render(<c.Scroller nativeScrollView={{ testID: 'viewport', ref, onLayout, onContentSizeChange }}>
            <m.Span>Content</m.Span>
        </c.Scroller>);
        const viewport = screen.getByTestId('viewport');
        expect(ref.current).toBe(viewport);
        layOut(viewport, 400, 300);
        layOutContent(screen.getByText('Content'), 400, 1000);
        expect(onLayout).toHaveBeenCalledTimes(1);
        expect(onContentSizeChange).toHaveBeenCalledWith(400, 1000);
    });

    test('Slider with preview: dragging previews values and release stores the last; termination '
         + 'previews the stored value', () => {
        const { log, ...edits } = logEdits(50);
        render(<e.Slider label="Level" {...edits} step={5}/>);
        const slider = screen.getByRole('slider', { name: 'Level' });
        layOut(slider, 200, 44);
        drag(slider, [52, 0], [102, 0]);
        fireEvent.mouseDown(slider, { button: 0, buttons: 1, clientX: 162 });
        expect([edits.value.get(), slider.getAttribute('aria-valuenow')]).toEqual([50, '80']);
        fireEvent.dragStart(slider);
        expect(log).toEqual([[25, false], [50, false], [50, true], ['set', 50], [80, false], [50, false]]);
    });

    test('Regression_2026_12_C: cancelling a Slider drag restores its exact original value', () => {
        for (const initial of [52, undefined]) {
            const level = holdValue(initial);
            const set = vi.spyOn(level, 'set');
            render(<e.Slider label="Level" value={level} step={5}/>);
            const slider = screen.getByRole('slider', { name: 'Level' });
            layOut(slider, 200, 44);
            fireEvent.mouseDown(slider, { button: 0, buttons: 1, clientX: 162 });
            expect(level.get()).toBe(80);
            set.mockClear();
            fireEvent.dragStart(slider);
            expect(level.get()).toBe(initial);
            expect(set.mock.calls).toEqual([[initial]]);
            cleanup();
        }
    });
});

/** Reports a view's size to its `onLayout` handler, which react-native-web keeps on its element. */
function layOut(element: HTMLElement, width: number, height: number) {
    const onLayout: unknown = Reflect.get(element, '__reactLayoutHandler');
    if (typeof onLayout !== 'function')
        throw new Error('The element has no onLayout handler');
    act(() => onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height } } }));
}

/** Reports the content's size to a Scroller's ScrollViews, given an element in the content: its
 *  width to the horizontal one, whose content holds the element, and its height to the vertical
 *  one, whose content holds the horizontal one. */
function layOutContent(inContent: HTMLElement, width: number, height: number) {
    const content = getParent(inContent);
    layOut(content, width, height);
    layOut(getParent(getParent(content)), width, height);
}

/** Drags with the mouse, which react-native-web's responder system treats like a touch. */
function drag(element: HTMLElement, [fromX, fromY]: [number, number], [toX, toY]: [number, number]) {
    fireEvent.mouseDown(element, { button: 0, buttons: 1, clientX: fromX, clientY: fromY });
    fireEvent.mouseMove(element, { buttons: 1, clientX: toX, clientY: toY });
    fireEvent.mouseUp(element, { clientX: toX, clientY: toY });
}

/** A touch event's init: the touches that are down, and the touch that changed, each given as
 *  its identifier and x. */
function touchesAt(down: Array<[number, number]>, changed: [number, number]) {
    const toTouch = ([identifier, x]: [number, number]) =>
        ({ identifier, clientX: x, clientY: 0, pageX: x, pageY: 0 });
    return { touches: down.map(toTouch), changedTouches: [toTouch(changed)] };
}

/** Calls the `onAccessibilityAction` that the View rendered as `element` was given, since
 *  react-native-web has no accessibility actions. */
function fireAccessibilityAction(element: HTMLElement, actionName: string) {
    const onAction = findProps(element, 'onAccessibilityAction');
    if (!onAction)
        throw new Error('The element has no onAccessibilityAction');
    act(() => onAction({ nativeEvent: { actionName } } as AccessibilityActionEvent));
}

interface Fiber {
    memoizedProps?: ViewProps;
    return: Fiber | null;
}

/** Finds a prop of the nearest component that rendered `element` and was given that prop. */
function findProps<K extends keyof ViewProps>(element: HTMLElement, name: K): ViewProps[K] {
    const key = Object.keys(element).find(k => k.startsWith('__reactFiber$'));
    let fiber: Fiber | null = key ? Reflect.get(element, key) : null;
    while (fiber && fiber.memoizedProps?.[name] === undefined)
        fiber = fiber.return;
    return fiber?.memoizedProps?.[name];
}

function getParent(element: HTMLElement): HTMLElement {
    return element.parentElement!;
}

/** The pane around a Span with the given text: the Span is in a Text in the pane. */
function getPane(text: string): HTMLElement {
    return getParent(screen.getByText(text));
}
