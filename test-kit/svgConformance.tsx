import { installHead, m, s, type Head } from '@holders/core/react';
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
