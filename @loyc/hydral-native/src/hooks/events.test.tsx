/// <reference lib="dom" />
import {
    c, e, initUi, m, s, type DrawingHandle, type ElementEventProps, type ElementTouchList,
} from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { Platform, type GestureResponderEvent, type PointerEvent, type ViewProps } from 'react-native';
import { G, Path, Svg } from 'react-native-svg';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import { claimTap, makeEntry, setW3CPointerEvents, useWidgetEvents, type InnerEntries } from './events.js';
import { nativeHead } from '../head.js';

// The React Native head makes widget events from touch events on devices. These tests render with
// react-native-web in jsdom, so the DOM's touch events stand in for React Native's: both bubble
// from the touched element and have capture-phase handlers.

describe('T70 native widget events', () => {
    const os = Platform.OS;
    let nextTouch = 1;
    beforeAll(() => initUi({ heads: nativeHead }));
    beforeEach(() => {
        Platform.OS = 'android';
    });
    afterEach(() => {
        Platform.OS = os;
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
        setW3CPointerEvents(false);
    });

    test('pointer events run capture handlers outward-in, then bubble inward-out until stopped', async () => {
        const log: string[] = [];
        render(
            <c.FlexCol onPointerDownCapture={e => log.push(`outer capture ${e.pointerType} ${e.buttons}`)}
                       onPointerDown={() => log.push('outer')} onPointerUp={() => log.push('outer up')}>
                <c.FlexRow onPointerDownCapture={() => log.push('inner capture')}
                           onPointerDown={e => log.push(`inner ${e.pageX},${e.pageY}`)}
                           onPointerUp={e => {
                               log.push(`inner up ${e.buttons}`);
                               e.stopPropagation();
                           }}>
                    <m.Span>Tank</m.Span>
                </c.FlexRow>
            </c.FlexCol>);
        await tap(screen.getByText('Tank'));
        expect(log).toEqual(['outer capture touch 1', 'inner capture', 'inner 10,20', 'outer', 'inner up 0']);
    });

    test('a tap clicks along its path, but not after the finger moves or presses long', async () => {
        vi.useFakeTimers();
        const clicks: string[] = [];
        render(
            <c.FlexCol onClick={() => clicks.push('outer')}>
                <c.FlexRow onClickCapture={() => clicks.push('capture')} onClick={e => clicks.push(`inner ${e.pageX}`)}>
                    <m.Span>Tank</m.Span>
                </c.FlexRow>
            </c.FlexCol>);
        const tank = screen.getByText('Tank');
        await tap(tank);
        expect(clicks).toEqual(['capture', 'inner 10', 'outer']);
        clicks.length = 0;
        await touch(tank, id => fireEvent.touchMove(tank, at(id, 40)));
        await touch(tank, () => act(() => vi.advanceTimersByTime(600)));
        expect(clicks).toEqual([]);
    });

    test('a long press asks for a context menu, as a right click does', async () => {
        vi.useFakeTimers();
        const log: string[] = [];
        render(
            <c.FlexCol onContextMenu={e => log.push(`outer ${e.button}`)}>
                <c.FlexRow onContextMenu={e => {
                    log.push(`inner ${e.button} ${e.buttons} ${e.pointerType}`);
                    e.preventDefault();
                }} onPointerEnter={() => log.push('enter')}>
                    <m.Span>Tank</m.Span>
                </c.FlexRow>
            </c.FlexCol>);
        await touch(screen.getByText('Tank'), () => act(() => vi.advanceTimersByTime(600)));
        expect(log).toEqual(['inner 2 2 touch', 'outer 2']);
    });

    test('a long press opens a ContextMenu unless the user\'s onContextMenu prevents it', async () => {
        vi.useFakeTimers();
        const { rerender } = render(<Menu prevent/>);
        await touch(screen.getByText('Tank'), () => act(() => vi.advanceTimersByTime(600)));
        expect(screen.queryByRole('menu')).toBeNull();
        rerender(<Menu prevent={false}/>);
        await touch(screen.getByText('Tank'), () => act(() => vi.advanceTimersByTime(600)));
        expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();

        function Menu({ prevent }: { prevent: boolean }) {
            return (
                <m.ContextMenu items={[{ label: 'Rename' }]} onContextMenu={e => {
                    if (prevent)
                        e.preventDefault();
                }}>
                    <m.Span>Tank</m.Span>
                </m.ContextMenu>
            );
        }
    });

    test('an unhandled long press hovers until the finger lifts', async () => {
        vi.useFakeTimers();
        const log: string[] = [];
        const hover = (name: string): ElementEventProps => ({
            onPointerOver: () => log.push(`${name} over`), onPointerEnter: () => log.push(`${name} enter`),
            onPointerOut: () => log.push(`${name} out`), onPointerLeave: () => log.push(`${name} leave`),
        });
        render(
            <c.FlexCol {...hover('outer')} onContextMenu={() => log.push('menu')}>
                <c.FlexRow {...hover('inner')}><m.Span>Tank</m.Span></c.FlexRow>
            </c.FlexCol>);
        await touch(screen.getByText('Tank'), () => {
            act(() => vi.advanceTimersByTime(600));
            log.push('lift');
        });
        expect(log).toEqual(['menu', 'inner over', 'outer over', 'outer enter', 'inner enter', 'lift',
            'inner out', 'outer out', 'inner leave', 'outer leave']);
    });

    test('a tap that nothing clicks on hovers, as a touch, until the next touch; a clicked one does not',
        async () => {
        const log: string[] = [];
        render(<>
            <c.FlexRow onPointerEnter={e => log.push(`enter ${e.pointerType}`)}
                       onPointerLeave={() => log.push('leave')}>
                <m.Span>Tank</m.Span>
            </c.FlexRow>
            <c.FlexRow onPointerEnter={() => log.push('pump enter')} onClick={() => log.push('pump click')}>
                <m.Span>Pump</m.Span>
            </c.FlexRow>
        </>);
        await tap(screen.getByText('Tank'));
        expect(log).toEqual(['enter touch']);
        await tap(screen.getByText('Pump'));
        expect(log).toEqual(['enter touch', 'leave', 'pump click']);
    });

    test('Regression_2026_12_7: overlapping taps do not leave an earlier tap hovering', async () => {
        const log: string[] = [];
        render(<>
            <c.Div onPointerLeave={() => log.push('tank leave')}>Tank</c.Div>
            <c.Div onPointerLeave={() => log.push('pump leave')}>Pump</c.Div>
            <m.Button onClick={() => {}}>Go</m.Button>
        </>);
        const tank = screen.getByText('Tank'), pump = screen.getByText('Pump');
        const tankId = nextTouch++, pumpId = nextTouch++;
        fireEvent.touchStart(tank, at(tankId, 10));
        fireEvent.touchStart(pump, at(pumpId, 10));
        fireEvent.touchEnd(tank, at(tankId, 10));
        await flushMicrotasks();
        fireEvent.touchEnd(pump, at(pumpId, 10));
        await flushMicrotasks();
        await tap(screen.getByRole('button', { name: 'Go' }));
        expect(log).toEqual(['tank leave', 'pump leave']);
    });

    test('Regression_2026_12_8: preventing StepperButtons keydown cancels stepping', () => {
        const steps: number[] = [];
        render(<m.StepperButtons stepBy={step => steps.push(step)} control={{ value: 5 }}
                                 onKeyDown={event => event.preventDefault()}/>);
        fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'ArrowUp' });
        expect(steps).toEqual([]);
    });

    test('Div flows text and Spans in one paragraph and takes widget events', async () => {
        const log: string[] = [];
        render(<c.Div onClick={() => log.push('div')}>Tank <m.Span>7</m.Span> is full</c.Div>);
        const paragraph = screen.getByText(/Tank/);
        expect(paragraph.textContent).toBe('Tank 7 is full');
        await tap(paragraph);
        expect(log).toEqual(['div']);
    });

    test('Regression_2026_12_9: a widget\'s own tap handling prevents hover', async () => {
        const log: string[] = [];
        render(
            <c.FlexRow onPointerEnter={() => log.push('enter')}>
                <c.Expander title="Details"><m.Span>Inside</m.Span></c.Expander>
            </c.FlexRow>);
        const header = screen.getByRole('button', { name: /Details/ });
        fireEvent.touchStart(header, at(nextTouch, 10));
        fireEvent.touchEnd(header, at(nextTouch++, 10));
        fireEvent.click(header); // react-native-web presses on the click that follows a touch
        await flushMicrotasks();
        expect(screen.getByText('Inside')).toBeTruthy();
        expect(log).toEqual([]);
    });

    test('Regression_2026_12_10: a press claims only its own finger\'s tap', async () => {
        const log: string[] = [];
        render(<>
            <c.FlexRow onPointerEnter={() => log.push('tank enter')}><m.Span>Tank</m.Span></c.FlexRow>
            <c.FlexRow onPointerDown={() => {}}><m.Span>Pump</m.Span></c.FlexRow>
        </>);
        const tank = screen.getByText('Tank'), pump = screen.getByText('Pump');
        fireEvent.touchStart(tank, at(301, 10));
        fireEvent.touchStart(pump, at(302, 10));
        // A Pressable's press of the second finger
        claimTap((_: { nativeEvent: { identifier: number } }) => {})({ nativeEvent: { identifier: 302 } });
        fireEvent.touchEnd(pump, at(302, 10));
        fireEvent.touchEnd(tank, at(301, 10));
        await flushMicrotasks();
        expect(log).toEqual(['tank enter']);
    });

    test('touch events list every finger; pointer events mark the first finger primary', async () => {
        const log: string[] = [];
        render(<c.FlexRow onPointerDown={e => log.push(`down ${e.pointerId} ${e.isPrimary}`)} onTouchStart={e => {
            const ids = (list: ElementTouchList) => Array.from(list, touch => touch.identifier).join(',');
            log.push(`touches ${ids(e.touches)} changed ${ids(e.changedTouches)}`);
        }}><m.Span>Map</m.Span></c.FlexRow>);
        const map = screen.getByText('Map');
        const first = { identifier: 101, pageX: 10, pageY: 10 }, second = { identifier: 102, pageX: 50, pageY: 10 };
        fireEvent.touchStart(map, { touches: [first], changedTouches: [first] });
        fireEvent.touchStart(map, { touches: [first, second], changedTouches: [second] });
        fireEvent.touchEnd(map, { touches: [], changedTouches: [first, second] });
        await flushMicrotasks();
        expect(log).toEqual(['down 101 true', 'touches 101 changed 101', 'down 102 false',
            'touches 101,102 changed 102']);
    });

    test('Regression_2026_12_touch_handlers_share_preventDefault', async () => {
        const prevented: boolean[] = [];
        render(<c.FlexCol onTouchStartCapture={e => e.preventDefault()}
                         onTouchStart={e => prevented.push(e.defaultPrevented)}>
            <c.FlexRow onTouchStart={e => prevented.push(e.defaultPrevented)}><m.Span>Map</m.Span></c.FlexRow>
        </c.FlexCol>);
        await tap(screen.getByText('Map'));
        expect(prevented).toEqual([true, true]);
    });

    test('touch stopPropagation leaves pointer events and their paths intact', async () => {
        const log: string[] = [];
        render(<c.FlexCol onTouchStart={() => log.push('outer touch')}
                         onPointerDown={() => log.push('outer pointer')} onClick={() => log.push('outer click')}>
            <c.FlexRow onTouchStart={e => {
                log.push('inner touch');
                e.stopPropagation();
            }}><m.Span>Map</m.Span></c.FlexRow>
        </c.FlexCol>);
        await tap(screen.getByText('Map'));
        expect(log).toEqual(['inner touch', 'outer pointer', 'outer click']);
    });

    test('Regression_2026_12_7: a finger on a widget is not primary while another is on a plain view', async () => {
        const log: boolean[] = [];
        render(<c.FlexRow onPointerDown={e => log.push(e.isPrimary)}><m.Span>Map</m.Span></c.FlexRow>);
        const elsewhere = { identifier: 201, pageX: 90, pageY: 90 }, mine = { identifier: 202, pageX: 10, pageY: 10 };
        fireEvent.touchStart(screen.getByText('Map'), { touches: [elsewhere, mine], changedTouches: [mine] });
        fireEvent.touchEnd(screen.getByText('Map'), { touches: [elsewhere], changedTouches: [mine] });
        await flushMicrotasks();
        expect(log).toEqual([false]);
    });

    test('pointer capture sends moves to the captor, which claims the touch from other responders', async () => {
        const log: string[] = [];
        const outer = probe({
            onPointerDown: e => e.currentTarget.setPointerCapture(e.pointerId),
            onPointerMove: e => log.push(`outer ${e.currentTarget.hasPointerCapture(e.pointerId)}`),
        });
        render(
            <outer.Probe>
                <c.FlexRow onPointerMove={() => log.push('inner')}><m.Span>Tank</m.Span></c.FlexRow>
            </outer.Probe>);
        const tank = screen.getByText('Tank');
        await touch(tank, id => {
            fireEvent.touchMove(tank, at(id, 12));
            const props = outer.props!;
            expect(props.onMoveShouldSetResponderCapture!(fakeResponderEvent())).toBe(true);
            expect(props.onResponderGrant!(fakeResponderEvent())).toBe(true);
            expect(props.onResponderTerminationRequest!(fakeResponderEvent())).toBe(false);
        });
        expect(log).toEqual(['outer true']);
        expect(outer.props!.onMoveShouldSetResponderCapture!(fakeResponderEvent())).toBe(false);
    });

    test('a Button\'s click comes along the touch path once; onPress clicks only without a touch', async () => {
        const log: string[] = [];
        render(
            <c.FlexRow onClickCapture={() => log.push('row capture')} onClick={() => log.push('row')}>
                <m.Button onClick={e => {
                    log.push(`button ${e.pageX}`);
                    e.stopPropagation();
                }}>Go</m.Button>
            </c.FlexRow>);
        const button = screen.getByRole('button', { name: 'Go' });
        await tap(button);
        expect(log).toEqual(['row capture', 'button 10']);
        fireEvent.click(button); // a screen reader's activation, without a touch
        expect(log).toEqual(['row capture', 'button 10', 'button 0']);
    });

    test('Regression_2026_12_3: stopping pointerdown in an outer capture handler keeps inner roots\' clicks',
        async () => {
        const log: string[] = [];
        render(
            <c.FlexCol onPointerDownCapture={e => e.stopPropagation()}>
                <c.FlexRow onPointerDown={() => log.push('down')} onClick={() => log.push('click')}>
                    <m.Span>Tank</m.Span>
                </c.FlexRow>
            </c.FlexCol>);
        await tap(screen.getByText('Tank'));
        expect(log).toEqual(['click']);
    });

    test('Regression_2026_12_4: an inner entry that captures a touch makes its root claim the responder',
        async () => {
        const shape = makeEntry();
        shape.events = { onPointerDown: e => e.currentTarget.setPointerCapture(e.pointerId) };
        const root = probe({}, { find: () => [shape] });
        render(<root.Probe><m.Span>Tank</m.Span></root.Probe>);
        await touch(screen.getByText('Tank'), () => {
            expect(root.props!.onMoveShouldSetResponderCapture!(fakeResponderEvent())).toBe(true);
            expect(root.props!.onResponderTerminationRequest!(fakeResponderEvent())).toBe(false);
        });
    });

    test('Regression_2026_12_5: with W3C pointer events, an inner entry captures through its root and keeps '
        + 'getting the pointer\'s events', () => {
        setW3CPointerEvents(true);
        const log: string[] = [];
        const shape = makeEntry(), other = makeEntry();
        shape.events = {
            onPointerDown: e => e.currentTarget.setPointerCapture(e.pointerId),
            onPointerMove: e => log.push(`shape ${e.currentTarget.hasPointerCapture(e.pointerId)}`),
        };
        other.events = { onPointerMove: () => log.push('other') };
        const root = probe({}, { find: target => target === 'shape' ? [shape] : [other] });
        render(<root.Probe/>);
        const host = { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn(), hasPointerCapture: () => false };
        root.props!.onPointerDown!(fakePointerEvent('touch', 'shape', host));
        root.props!.onPointerMove!(fakePointerEvent('touch', 'elsewhere', host));
        root.props!.onPointerUp!(fakePointerEvent('touch', 'elsewhere', host));
        root.props!.onPointerMove!(fakePointerEvent('touch', 'elsewhere', host));
        expect(host.setPointerCapture).toHaveBeenCalledWith(4);
        expect(log).toEqual(['shape true', 'other']);
    });

    test('Regression_2026_12_6: with W3C pointer events, a long press is not also a click', async () => {
        vi.useFakeTimers();
        setW3CPointerEvents(true);
        const log: string[] = [];
        const root = probe({ onContextMenu: e => e.preventDefault(), onClick: () => log.push('click') });
        render(<root.Probe><m.Span>Tank</m.Span></root.Probe>);
        // The View's onClick serves React Native's W3C click, which is a pointer event
        const click = () => root.props!.onClick!(fakeW3CClick());
        await touch(screen.getByText('Tank'), () => act(() => vi.advanceTimersByTime(600)));
        click();
        await tap(screen.getByText('Tank'));
        click();
        expect(log).toEqual(['click']);
    });

    test('focus, blur and keys reach the root, with the core\'s fields', () => {
        const log: string[] = [];
        render(<c.FlexRow onFocus={() => log.push('focus')} onBlur={() => log.push('blur')}
                          onKeyDown={e => log.push(`${e.key} ${e.code} ${e.shiftKey}`)}>
            <e.TextBox value={{ get: () => 'x', set() {} }} label="Name"/>
        </c.FlexRow>);
        const input = screen.getByRole('textbox');
        fireEvent.focus(input);
        fireEvent.keyDown(input, { key: 'A', code: 'KeyA', shiftKey: true });
        fireEvent.blur(input);
        expect(log).toEqual(['focus', 'A KeyA true', 'blur']);
    });

    test('Regression_2026_12_1: enclosing key handlers see preventDefault from inner handlers', () => {
        const prevented: boolean[] = [];
        render(<c.FlexCol onKeyDown={event => prevented.push(event.defaultPrevented)}>
            <c.FlexRow onKeyDown={event => event.preventDefault()}>
                <e.TextBox value={{ get: () => 'x', set() {} }}/>
            </c.FlexRow>
        </c.FlexCol>);
        fireEvent.keyDown(screen.getByRole('textbox'), { key: 'A', code: 'KeyA' });
        expect(prevented).toEqual([true]);
    });

    test('a tap on a shape reaches the shape, then its groups, then the surface', async () => {
        mockNativeSvg();
        const log: string[] = [];
        const { container } = render(
            <m.Svg onPointerDownCapture={() => log.push('surface capture')} onPointerDown={() => log.push('surface')}
                   onClick={() => log.push('surface click')}>
                <s.G onPointerDownCapture={() => log.push('group capture')} onClick={() => log.push('group click')}>
                    <s.Path d="M0 0L20 10" onPointerDown={() => log.push('path')} onClick={e => {
                        log.push('path click');
                        if (e.pageX > 50)
                            e.stopPropagation();
                    }}/>
                </s.G>
            </m.Svg>);
        const path = container.querySelector('path')!;
        await tap(path);
        expect(log).toEqual(['surface capture', 'group capture', 'path', 'surface', 'path click', 'group click',
            'surface click']);
        log.length = 0;
        fireEvent.touchStart(path, at(nextTouch, 60));
        fireEvent.touchEnd(path, at(nextTouch++, 60));
        await flushMicrotasks();
        expect(log).toEqual(['surface capture', 'group capture', 'path', 'surface', 'path click']);
    });

    test('getScreenCTM maps touch coordinates to the viewBox', () => {
        mockNativeSvg({ x: 10, y: 20, width: 200, height: 100 });
        const drawing = createRef<DrawingHandle>();
        render(<m.Svg ref={drawing} width={200} height={100} viewBox="0 0 100 50"/>);
        const point = drawing.current!.getScreenCTM()!.inverse().transformPoint({ x: 110, y: 70 });
        expect(point).toEqual({ x: 50, y: 25 });
    });

    test('with W3C pointer events, pointer handlers get React Native\'s pointer events', () => {
        setW3CPointerEvents(true);
        const log: string[] = [];
        const root = probe({
            onPointerDown: e => log.push(`${e.pointerType} ${e.button} ${e.ctrlKey} ${e.clientX}`),
            onPointerEnter: e => log.push(`enter ${e.pointerId}`),
        });
        render(<root.Probe/>);
        const props = root.props!;
        props.onPointerDown!(fakePointerEvent('mouse'));
        props.onPointerEnter!(fakePointerEvent('pen'));
        expect(log).toEqual(['mouse 2 true 5', 'enter 4']);
        expect(props.onTouchStart).toBeTruthy(); // long presses are still emulated
    });

    /** Touches `element`, runs `during`, and lifts the finger. */
    async function touch(element: Element, during: (id: number) => void) {
        const id = nextTouch++;
        fireEvent.touchStart(element, at(id, 10));
        during(id);
        fireEvent.touchEnd(element, at(id, 10));
        await flushMicrotasks();
    }

    function tap(element: Element) {
        return touch(element, () => {});
    }

    function at(identifier: number, pageX: number) {
        return { changedTouches: [{ identifier, pageX, pageY: 20 }] };
    }

    function flushMicrotasks() {
        return act(() => new Promise<void>(resolve => queueMicrotask(resolve)));
    }

    /** A View whose props from `useWidgetEvents` the test can call. */
    function probe(events: ElementEventProps, inner?: InnerEntries) {
        const result: { props?: ViewProps; Probe(p: { children?: ReactNode }): ReactNode } = {
            Probe(p) {
                const props = useWidgetEvents(events, undefined, inner);
                result.props = props;
                return <div {...pickTouchProps(props)}>{p.children}</div>;
            },
        };
        return result;
    }

    /** Renders react-native-svg's Svg, G and Path as plain elements that keep the touch handlers. */
    function mockNativeSvg(rect = { x: 0, y: 0, width: 100, height: 100 }) {
        vi.spyOn(Svg.prototype, 'render').mockImplementation(function(this: Svg) {
            const setRoot = (root: Element | null) => {
                Object.assign(this, { root: root && Object.assign(root, { getBoundingClientRect: () => rect }) });
            };
            return <svg ref={setRoot} {...pickTouchProps(this.props)}><g>{this.props.children}</g></svg>;
        });
        vi.spyOn(G.prototype, 'render').mockImplementation(function(this: G<unknown>) {
            return <g ref={root => { Object.assign(this, { root }); }}>{this.props.children}</g>;
        });
        vi.spyOn(Path.prototype, 'render').mockImplementation(function(this: Path) {
            return <path ref={root => { Object.assign(this, { root }); }}/>;
        });
    }
});

function pickTouchProps(props: object) {
    return Object.fromEntries(Object.entries(props).filter(([name]) => name.startsWith('onTouch')));
}

function fakeResponderEvent(): GestureResponderEvent {
    const nativeEvent = { identifier: 0, pageX: 0, pageY: 0 } as GestureResponderEvent['nativeEvent'];
    return { nativeEvent } as GestureResponderEvent;
}

/** React Native types a View's onClick as a press, though it gets a W3C pointer event. */
function fakeW3CClick(): GestureResponderEvent {
    const event = fakeResponderEvent();
    Object.assign(event.nativeEvent, { pointerType: 'touch', pointerId: 4, button: 0, buttons: 0, clientX: 5 });
    return Object.assign(event, { stopPropagation() {}, preventDefault() {} });
}

function fakePointerEvent(pointerType: string, target?: unknown, currentTarget: unknown = 0): PointerEvent {
    const nativeEvent = {
        pointerType, pointerId: 4, button: 2, buttons: 2, clientX: 5, clientY: 6, pageX: 5, pageY: 6,
        ctrlKey: true, shiftKey: false, altKey: false, metaKey: false,
    };
    return { nativeEvent, target, currentTarget, stopPropagation() {}, preventDefault() {} } as PointerEvent;
}
