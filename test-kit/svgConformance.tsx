import {
    type DrawingHandle, type Head, initUi, linearGradient, m, radialGradient, s, type SvgGradient, SvgGradients,
} from '@loyc/hydral/react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

/** Both heads render SVG in jsdom, the Native head via react-native-svg's web components. */
export function describeSvgConformance(head: Head) {
    describe('SVG drawings', () => {
        beforeAll(() => initUi({ heads: head }));
        afterEach(cleanup);

        test('groups, paths and text use SVG coordinates, paint and transforms', () => {
            const { container } = render(
                <m.Svg width={120} height={60} viewBox="0 0 60 30" aria-label="Tank level" style={{ opacity: 0.8 }}>
                    <s.G transform="translate(5 2)" stroke="blue" strokeWidth={2}>
                        <s.Path d="M0 0L30 20" fill="none"/>
                        <s.Text x={25} y={15} textAnchor="middle">Level <s.TSpan>7</s.TSpan></s.Text>
                    </s.G>
                </m.Svg>);
            const root = container.querySelector('svg')!;
            expect(root.namespaceURI).toBe('http://www.w3.org/2000/svg');
            expect(root.getAttribute('viewBox')).toBe('0 0 60 30');
            expect(root.getAttribute('aria-label')).toBe('Tank level');
            expect(root.style.opacity).toBe('0.8');
            const group = root.querySelector('g')!;
            expect(group.getAttribute('transform')).toBe('translate(5 2)');
            expect(group.getAttribute('stroke-width')).toBe('2');
            expect(group.querySelector('path')!.getAttribute('d')).toBe('M0 0L30 20');
            expect(group.querySelector('text')!.textContent).toBe('Level 7');
        });

        test('gradients, clips, masks and reused shapes keep their local references', () => {
            const { container } = render(
                <m.Svg width={100} height={50}>
                    <s.Defs>
                        <s.LinearGradient id="water">
                            <s.Stop offset="0%" stopColor="blue"/>
                            <s.Stop offset="100%" stopColor="cyan"/>
                        </s.LinearGradient>
                        <s.ClipPath id="tank"><s.Rect width={80} height={40} rx={5}/></s.ClipPath>
                        <s.Mask id="spot"><s.Circle cx={20} cy={20} r={15} fill="white"/></s.Mask>
                        <s.Path id="wave" d="M0 10Q25 0 50 10V40H0Z"/>
                    </s.Defs>
                    <s.Use href="#wave" clipPath="url(#tank)" mask="url(#spot)" fill="url(#water)"/>
                </m.Svg>);
            expect(container.querySelector('#water stop')!.getAttribute('stop-color')).toBe('blue');
            expect(container.querySelector('#tank rect')!.getAttribute('rx')).toBe('5');
            expect(container.querySelector('#spot circle')!.getAttribute('r')).toBe('15');
            const use = container.querySelector('use')!;
            expect(['href', 'clip-path', 'mask', 'fill'].map(name => use.getAttribute(name)))
                .toEqual(['#wave', 'url(#tank)', 'url(#spot)', 'url(#water)']);
        });

        test('a drawing shares inline gradients across paints, through groups, fragments and arrays', () => {
            const water = linearGradient('blue', 'cyan', 'white');
            const draw = () => <m.Svg stroke={water}>
                <><s.G fill={water}>
                    {[1, 2].map(r => <s.Circle key={r} r={r} fill={water}/>)}
                </s.G></>
                <s.Rect stroke={radialGradient('lime', 'green')}/>
            </m.Svg>;
            const { container } = render(<>{draw()}{draw()}</>);
            const ids = new Set<string>();
            for (const svg of container.querySelectorAll('svg')) {
                const linear = svg.querySelector('defs linearGradient')!;
                const radial = svg.querySelector('defs radialGradient')!;
                ids.add(linear.id);
                ids.add(radial.id);
                expect(svg.querySelectorAll('linearGradient')).toHaveLength(1);
                expect([...linear.querySelectorAll('stop')].map(stop =>
                    [stop.getAttribute('offset'), stop.getAttribute('stop-color')]))
                    .toEqual([['0', 'blue'], ['0.5', 'cyan'], ['1', 'white']]);
                expect(svg.getAttribute('stroke')).toBe(`url(#${linear.id})`);
                for (const shape of svg.querySelectorAll('g, circle'))
                    expect(shape.getAttribute('fill')).toBe(`url(#${linear.id})`);
                expect(svg.querySelector('rect')!.getAttribute('stroke')).toBe(`url(#${radial.id})`);
            }
            expect(ids.size).toBe(4);
        });

        test('Regression_2026_12_1 accepts SvgGradient objects on surfaces and child shapes', () => {
            const paint: SvgGradient = { type: 'LinearGradient', colors: ['red', 'blue'] };
            const { container } = render(<m.Svg fill={paint}>
                <s.G><s.Circle r={5} fill={paint} stroke={paint}/></s.G>
            </m.Svg>);
            const gradient = container.querySelector('linearGradient')!;
            const circle = container.querySelector('circle')!;
            expect(container.querySelectorAll('linearGradient')).toHaveLength(1);
            for (const element of [container.querySelector('svg')!, circle])
                expect(element.getAttribute('fill')).toBe(`url(#${gradient.id})`);
            expect(circle.getAttribute('stroke')).toBe(`url(#${gradient.id})`);
        });

        test('custom components can define gradients inside their own JSX', () => {
            const { container } = render(<m.Svg><Lamp/></m.Svg>);
            const id = container.querySelector('radialGradient')!.id;
            expect(container.querySelector('circle')!.getAttribute('fill')).toBe(`url(#${id})`);

            function Lamp() {
                return <SvgGradients><s.Circle r={5} fill={radialGradient('white', 'gold')}/></SvgGradients>;
            }
        });

        test('a shape that names a part takes its currentColor from the style sheet, as do parts in groups', () => {
            const { container } = render(<m.Svg style={{
                '& face': { color: 'rgb(255, 0, 0)' }, '& up:pressed face': { color: 'rgb(0, 0, 255)' },
            }}>
                <s.Polygon part="face" points="0,0 10,0 0,10" fill="currentColor"/>
                <s.G part="up" partStates={['pressed']}>
                    <s.Polygon part="face" points="0,0 10,0 0,10" fill="currentColor"/>
                </s.G>
            </m.Svg>);
            expect([...container.querySelectorAll('polygon')].map(getColor)).toEqual(['255,0,0', '0,0,255']);

            // The HTML head's CSS sets the color, and the Native head's `color` attribute
            function getColor(shape: SVGElement) {
                const color = shape.getAttribute('color');
                if (color)
                    shape.style.color = color; // converts a # code to rgb()
                return getComputedStyle(shape).color.match(/\d+/g)?.slice(0, 3).join(',');
            }
        });

        test('switching between solid and gradient paints keeps the shape and removes unused definitions', () => {
            const draw = (color?: string) => <m.Svg>
                <s.Circle r={5}/>
                <s.Path d="M0 0L20 10" stroke={color ? linearGradient('red', color) : 'black'}/>
            </m.Svg>;
            const { container, rerender } = render(draw());
            const path = container.querySelector('path')!;
            rerender(draw('blue'));
            expect(container.querySelector('path')).toBe(path);
            expect(container.querySelector('stop:last-child')!.getAttribute('stop-color')).toBe('blue');
            rerender(draw('green'));
            expect(container.querySelector('stop:last-child')!.getAttribute('stop-color')).toBe('green');
            rerender(draw());
            expect(container.querySelector('defs')).toBeNull();
            expect(container.querySelector('path')).toBe(path);
            expect(path.getAttribute('stroke')).toBe('black');
        });

        test('point queries return overlapping shapes front to back, including inside custom components', () => {
            const drawing = createRef<DrawingHandle>();
            const clicked = vi.fn();
            const draw = (reverse: boolean) => <m.Svg ref={drawing} viewBox="0 0 50 50" width={200} height={200}>
                <s.Defs><s.Circle id="template" r={20}/></s.Defs>
                <s.G transform="translate(10 20)" onClick={clicked}>
                    {(reverse ? ['a', 'b'] : ['b', 'a']).map(id => <Dot key={id} id={id}/>)}
                    <s.Circle r={20} pointerEvents="none"/>
                </s.G>
            </m.Svg>;
            const { container, rerender, unmount } = render(draw(false));
            mockGeometry(container);
            const handle = drawing.current!;
            expect(handle.hitTest(14, 20)).toEqual({ id: 'a', type: 'Circle' });
            expect(handle.hitTestAll(14, 20).map(hit => hit.id)).toEqual(['a', 'b']);
            expect(handle.contains('b', 14, 20)).toBe(true);
            expect(handle.contains('missing', 14, 20)).toBe(false);
            expect(handle.hitTest(14, 24)).toBeUndefined();
            rerender(draw(true));
            expect(handle.hitTest(14, 20)?.id).toBe('b');
            expect(clicked).not.toHaveBeenCalled();
            unmount();
            expect(drawing.current).toBeNull();

            function Dot({ id }: { id: string }) {
                return <s.Circle id={id} r={2.5} transform="scale(2)"/>;
            }
        });

        test('images and whole labels have rectangular hits in their own coordinates', () => {
            const drawing = createRef<DrawingHandle>();
            const { container } = render(<m.Svg ref={drawing}>
                <s.Defs><s.Path id="curve" d="M0 0H50"/></s.Defs>
                <s.G transform="translate(20 10)">
                    <s.Image id="photo" href="tank.png" x={2} y={3} width={30} height={15} fill="none"/>
                    <s.Text id="label" transform="scale(2)">
                        <s.TSpan id="part">Tank</s.TSpan><s.TextPath id="rest" href="#curve"> 7</s.TextPath>
                    </s.Text>
                </s.G>
            </m.Svg>);
            const label = vi.fn(() => ({ x: 2, y: 2, width: 12, height: 5 }));
            Object.assign(container.querySelector('text')!, { getBBox: label });
            Object.assign(container.querySelector('image')!, {
                getBBox: () => ({ x: 2, y: 3, width: 30, height: 15 }),
            });
            const d = drawing.current!;
            expect(d.hitTestAll(40, 20)).toEqual([{ id: 'label', type: 'Text' }, { id: 'photo', type: 'Image' }]);
            expect(d.contains('part', 40, 20)).toBe(false);
            expect(d.contains('rest', 40, 20)).toBe(false);
            expect(d.hitTest(22, 13)?.id).toBe('photo');
            expect(d.hitTest(53, 18)).toBeUndefined();
            label.mockReturnValue({ x: 2, y: 2, width: 0, height: 5 });
            expect(d.hitTest(24, 14)?.id).toBe('photo');
        });

        test('clips, pointerEvents and named-only queries apply to image and text rectangles', () => {
            const drawing = createRef<DrawingHandle>();
            const { container } = render(<m.Svg ref={drawing}>
                <s.Defs><s.ClipPath id="crop"><s.Rect width={5} height={10}/></s.ClipPath></s.Defs>
                <s.Image href="tank.png" width={10} height={10} clipPath="url(#crop)"/>
                <s.Text id="hidden" pointerEvents="none">Title</s.Text>
            </m.Svg>);
            mockGeometry(container);
            const getBBox = vi.fn(() => ({ x: 0, y: 0, width: 10, height: 10 }));
            for (const node of container.querySelectorAll('image, text'))
                Object.assign(node, { getBBox });
            const d = drawing.current!;
            expect(d.hitTest(3, 4, { includeUnnamed: false })).toBeUndefined();
            expect(d.hitTest(8, 4)).toBeUndefined();
            expect(getBBox).not.toHaveBeenCalled();
            expect(d.hitTest(3, 4)?.type).toBe('Image');
        });

        test('queries undo transform lists and see changed geometry without replacing the handle', () => {
            const drawing = createRef<DrawingHandle>();
            const draw = (r: number) => <m.Svg ref={drawing}>
                <s.G transform="translate(20 10) rotate(90 2 0)">
                    <s.Circle id="dot" r={r} transform="matrix(2 0 0 1 4 0)"/>
                </s.G>
                <s.Rect width={40} height={40}/>
            </m.Svg>;
            const { container, rerender } = render(draw(2));
            mockGeometry(container);
            const d = drawing.current!;
            // The circle's local (1, 0) becomes (6, 0), then (2, 4), then (22, 14).
            expect(d.hitTest(22, 14)?.type).toBe('Rect');
            expect(d.hitTest(22, 14, { includeUnnamed: false })?.id).toBe('dot');
            rerender(draw(0.5));
            expect(d.contains('dot', 22, 14)).toBe(false);
        });

        test('queries respect group clips, inherited paint, strokes and singular transforms', () => {
            const drawing = createRef<DrawingHandle>();
            const { container } = render(<m.Svg ref={drawing}>
                <s.Defs><s.ClipPath id="window"><s.Rect width={5} height={10}/></s.ClipPath></s.Defs>
                <s.G transform="translate(10 0)" clipPath="url(#window)">
                    <s.Rect width={10} height={10}/>
                </s.G>
                <s.G fill="none" stroke="blue">
                    <s.Path id="outline" d="M0 0H10V10H0Z" strokeWidth={2}/>
                </s.G>
                <s.Circle r={100} transform="scale(0)"/>
            </m.Svg>);
            mockGeometry(container);
            const handle = drawing.current!;
            expect(handle.hitTest(12, 2)?.type).toBe('Rect');
            expect(handle.hitTest(18, 2)).toBeUndefined();
            const testFill = vi.spyOn(container.querySelector('g rect')! as SVGRectElement, 'isPointInFill');
            expect(handle.hitTest(12, 2, { includeUnnamed: false })).toBeUndefined();
            expect(handle.hitTestAll(12, 2, { includeUnnamed: false })).toEqual([]);
            expect(testFill).not.toHaveBeenCalled();
            expect(handle.contains('outline', 0, 5)).toBe(true);
            expect(handle.hitTestAll(5, 5)).toEqual([]);
        });

        test('pointer events expose the current target for capture and release', () => {
            const events: string[] = [];
            const { container } = render(
                <m.Svg onPointerUp={() => events.push('up')} onPointerCancel={() => events.push('cancel')}>
                    <s.G onPointerMove={e => events.push(`move ${e.pageX}`)}>
                        <s.Circle r={5} onPointerDown={e => {
                            events.push(e.pointerType);
                            e.currentTarget.setPointerCapture(e.pointerId);
                        }} onPointerUp={e => e.currentTarget.releasePointerCapture(e.pointerId)}/>
                    </s.G>
                </m.Svg>);
            const circle = container.querySelector('circle')!;
            const setPointerCapture = vi.fn(), releasePointerCapture = vi.fn();
            Object.assign(circle, { setPointerCapture, releasePointerCapture });
            for (const type of ['down', 'move', 'up', 'down', 'cancel']) {
                const event = new MouseEvent('pointer' + type, { clientX: 42, bubbles: true });
                fireEvent(circle, Object.assign(event, { pointerType: 'pen', pointerId: 7 }));
            }
            expect(events).toEqual(['pen', 'move 42', 'up', 'pen', 'cancel']);
            expect(setPointerCapture).toHaveBeenCalledWith(7);
            expect(releasePointerCapture).toHaveBeenCalledWith(7);
        });

        test('clicks carry page coordinates and bubble until stopped', () => {
            const clicks: string[] = [];
            const { container } = render(
                <m.Svg onClick={() => clicks.push('surface')}>
                    <s.G onClick={event => {
                        clicks.push('group');
                        event.stopPropagation();
                    }}>
                        <s.Path d="M0 0L20 10" onClick={e => clicks.push(`${e.pageX},${e.pageY}`)}/>
                    </s.G>
                </m.Svg>);
            fireEvent.click(container.querySelector('path')!, { clientX: 12, clientY: 34 });
            expect(clicks).toEqual(['12,34', 'group']);
        });

        test('each shape responds to its own click and updates when its props change', () => {
            const first = vi.fn(), second = vi.fn();
            const draw = (r: number) => <m.Svg width={80} height={40}>
                <s.Circle cx={20} cy={20} r={r} onClick={first}/>
                <s.Rect x={40} width={40} height={40} onClick={second}/>
            </m.Svg>;
            const { container, rerender } = render(draw(10));
            fireEvent.click(container.querySelector('circle')!);
            expect(first).toHaveBeenCalledOnce();
            expect(second).not.toHaveBeenCalled();
            rerender(draw(20));
            expect(container.querySelector('circle')!.getAttribute('r')).toBe('20');
            fireEvent.click(container.querySelector('rect')!);
            expect(second).toHaveBeenCalledOnce();
        });

        test('m.Icon fills its layers, bottom first, with the color of the text or their own', () => {
            const { container } = render(<m.Icon icon={{ terminalText: '✓', viewBox: '0 -960 960 960', layers: [
                { d: 'M0 0h9v9z', color: 'faint' }, { d: 'M1 1h2v2z' }, { d: 'M2 2h3v3z', color: 'red' },
            ] }}/>);
            const svg = container.querySelector('svg')!;
            expect(svg.getAttribute('viewBox')).toBe('0 -960 960 960');
            expect([...svg.querySelectorAll('path')].map(path => [path.getAttribute('d'), path.getAttribute('fill')]))
                .toEqual([['M0 0h9v9z', 'currentColor'], ['M1 1h2v2z', 'currentColor'], ['M2 2h3v3z', 'red']]);
        });

        test('m.Icon is hidden from screen readers unless it has an aria-label; size sets its size', () => {
            const icon = { terminalText: '✓', layers: [{ d: 'M1 1h2v2z' }] };
            const { container } = render(<><m.Icon icon={icon}/><m.Icon icon={icon} aria-label="Done" size={32}/></>);
            const [hidden, labeled] = container.querySelectorAll('svg');
            expect(hidden.getAttribute('viewBox')).toBe('0 0 24 24');
            expect([hidden.getAttribute('aria-hidden'), hidden.getAttribute('aria-label')]).toEqual(['true', null]);
            expect([labeled.getAttribute('aria-hidden'), labeled.getAttribute('aria-label')]).toEqual([null, 'Done']);
            expect([labeled.style.width, labeled.style.height]).toEqual(['32px', '32px']);
        });
    });
}

// jsdom lacks SVG geometry methods. Stand in for the renderer, in each shape's local coordinates.
function mockGeometry(container: HTMLElement) {
    type Point = { x: number; y: number };
    for (const shape of container.querySelectorAll('circle, rect, path')) {
        Object.assign(shape, {
            isPointInFill({ x, y }: Point) {
                const length = (name: string) => Number(shape.getAttribute(name));
                if (shape.localName === 'circle')
                    return Math.hypot(x, y) <= length('r');
                if (shape.localName === 'rect')
                    return x >= 0 && x <= length('width') && y >= 0 && y <= length('height');
                return x >= 0 && x <= 10 && y >= 0 && y <= 10;
            },
            isPointInStroke: ({ x, y }: Point) => Math.abs(x) <= 1 && y >= 0 && y <= 10,
        });
    }
}
