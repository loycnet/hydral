import { installHead, linearGradient, m, radialGradient, s, SvgGradients, type Head } from '@holders/core/react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

/** Both heads render SVG in jsdom, the Native head via react-native-svg's web components. */
export function describeSvgConformance(head: Head) {
    describe('SVG drawings', () => {
        beforeAll(() => installHead(head));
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

        test('custom components can define gradients inside their own JSX', () => {
            const { container } = render(<m.Svg><Lamp/></m.Svg>);
            const id = container.querySelector('radialGradient')!.id;
            expect(container.querySelector('circle')!.getAttribute('fill')).toBe(`url(#${id})`);

            function Lamp() {
                return <SvgGradients><s.Circle r={5} fill={radialGradient('white', 'gold')}/></SvgGradients>;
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
    });
}
