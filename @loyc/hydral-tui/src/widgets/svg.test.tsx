// @vitest-environment node
import { formatColorCode } from '@loyc/hydral';
import {
    c, initUi, linearGradient, m, s, SvgGradients, type DrawingHandle, type SvgProps,
} from '@loyc/hydral/react';
import { createRef, type ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { DefaultColor } from '../ansi/colors.js';
import { MaskSize } from '../cells/characters.js';
import { DisplayList } from '../cells/displayList.js';
import { plainBackend } from '../cells/plainBackend.js';
import { loadRasterizer } from '../cells/rasterizer.js';
import { collectTree } from '../host/collect.js';
import { Box, Text } from '../host/components.js';
import type { HostNode } from '../host/nodes.js';
import type { PointerControl } from '../host/pointerMode.js';
import type { TuiSession } from '../host/session.js';
import { renderForTest, type TestTerminal } from '../host/testing.js';
import { tuiHead } from './head.js';

const terminals: TestTerminal[] = [];

beforeAll(async () => {
    initUi({ heads: tuiHead });
    await loadRasterizer();
});

afterEach(() => {
    for (const terminal of terminals.splice(0))
        terminal.app.exit();
});

describe('m.Svg draws shapes', () => {
    test('shapes that fill cells color them, and others become the characters that look most like them', async () => {
        expect(await getColors(<m.Svg width={40} height={40}>
            <s.Rect width={20} height={20} fill="#ff0000"/>
            <s.Rect x={20} y={20} width={20} height={20} fill="#0000ff"/>
        </m.Svg>)).toEqual(['#ff0000 #ff0000 - -', '- - #0000ff #0000ff']);
        const t = await render(<m.Svg width={50} height={20}>
            <s.Rect width={5} height={20} fill="lime"/>
            <s.Rect x={10} y={10} width={10} height={10} fill="lime"/>
            <s.Path d="M20 8.75H50" stroke="lime" strokeWidth={2.5}/>
        </m.Svg>);
        expect(t.screen()).toBe('▌▄───');
    });

    test('the viewBox is fitted into whole cells as preserveAspectRatio says', async () => {
        const draw = (p: SvgProps) => getColors(<m.Svg viewBox="0 0 10 10" {...p}>
            <s.Rect width="100%" height="100%" fill="#ff0000"/>
        </m.Svg>);
        const red = '#ff0000';
        expect(await draw({ width: 40, height: 20 })).toEqual([`- ${red} ${red} -`]);
        expect(await draw({ width: 40, height: 20, preserveAspectRatio: 'xMinYMid' })).toEqual([`${red} ${red} - -`]);
        expect(await draw({ width: 40, height: 20, preserveAspectRatio: 'none' })).toEqual([`${red} ${red} ${red} ${red}`]);
        // 48px round to 2 rows, into which the drawing shrinks
        expect(await draw({ width: 48, height: 48, preserveAspectRatio: 'none' })).toHaveLength(2);
    });

    test('a side without a size follows from the other side, the room or the viewBox, as in a browser', async () => {
        const measure = async (p: SvgProps) => {
            const { width, height } = await findSurface(<c.FlexCol style={{ width: 200 }}><m.Svg {...p}/></c.FlexCol>);
            return [width, height];
        };
        expect(await measure({ width: '100%', height: 48 })).toEqual([20, 2]);
        expect(await measure({ width: '80', viewBox: '0 0 20 10' })).toEqual([8, 2]);
        expect(await measure({ viewBox: '0 0 20 10' })).toEqual([20, 5]);
        expect(await measure({ style: { width: 100, height: 40 }, width: 50, viewBox: '0 0 9 9' })).toEqual([10, 2]);
        expect(await measure({ width: 100 })).toEqual([10, 8]); // 150px high
        // An icon too low for a row still gets one
        expect(await measure({ width: 8, height: 8 })).toEqual([1, 1]);
    });

    test('currentColor is the color of the text, of a prop or of a part, also when a shape inherits it', async () => {
        const square = (x: number, p: object = {}) => <s.Rect x={x} width={10} height={20} {...p}/>;
        expect(await getColors(
            <m.Svg width={50} height={20} style={{ color: '#010101', '& face': { color: '#020202' },
                                                   '& up:pressed face': { color: '#030303' } }}>
                {square(0, { fill: 'currentColor' })}
                {square(10, { fill: 'currentColor', part: 'face' })}
                <s.G part="up" partStates={['pressed']} fill="currentColor">{square(20, { part: 'face' })}</s.G>
                <s.G color="#040404">{square(30, { fill: 'currentColor' })}</s.G>
                {square(40)}
            </m.Svg>)).toEqual(['#010101 #020202 #030303 #040404 #000000']);
    });

    test('colors can have any notation that the head knows', async () => {
        expect(await getColors(<m.Svg width={40} height={20}>
            {['rgb(255 0 0 / 50%)', '#00ff0080', 'hsl(240 100% 50%)', 'orange'].map((fill, i) =>
                <s.Rect key={fill} x={i * 10} width={10} height={20} fill={fill}/>)}
        </m.Svg>, { background: '#000000' })).toEqual(['#800000 #008000 #0000ff #ffa500']);
    });

    test('gradients, clips, masks, patterns and reused shapes work', async () => {
        const water = linearGradient('#000000', '#ff0000');
        const [row] = await getColors(<m.Svg width={100} height={20} viewBox="0 0 100 20">
            <s.Defs>
                <s.ClipPath id="left"><s.Rect width={30} height={20}/></s.ClipPath>
                <s.Mask id="spot"><s.Rect x={40} width={10} height={20} fill="white"/></s.Mask>
                <s.Rect id="reused" width={10} height={20}/>
            </s.Defs>
            <Lamp/>
            <s.Rect x={20} width={20} height={20} fill="#00ff00" clipPath="url(#left)"/>
            <s.Rect x={40} width={20} height={20} fill="#0000ff" mask="url(#spot)"/>
            <s.Use href="#reused" x={70} fill="#ffff00"/>
            <s.Rect x={80} width={20} height={20} fill={water}/>
        </m.Svg>);
        const cells = row.split(' ');
        expect(cells.slice(1, 8)).toEqual(['-', '#00ff00', '-', '#0000ff', '-', '-', '#ffff00']);
        for (const i of [0, 8])
            expect(cells[i]).not.toBe('-');

        function Lamp() {
            return <SvgGradients><s.Rect width={10} height={20} fill={water}/></SvgGradients>;
        }
    });

    test('shapes with an opacity, a clip or a mask outside the drawing do not spoil it', async () => {
        // (resvg crashes on them without the dots that svgMarkup.ts adds)
        const far = { x: 5000, width: 10, height: 10 };
        expect(await getColors(<m.Svg width={20} height={20} viewBox="1000 1000 20 20" opacity={0.999}>
            <s.Defs>
                <s.ClipPath id="clip"><s.Rect width={9000} height={9000}/></s.ClipPath>
                <s.Mask id="mask"><s.Rect width={9000} height={9000} fill="white"/></s.Mask>
            </s.Defs>
            <s.Rect {...far} opacity={0.5}/>
            <s.G transform="rotate(30) scale(3)" clipPath="url(#clip)" onClick={() => {}}><s.Rect {...far} opacity="50%"/></s.G>
            <s.Circle cx={5000} r={9} mask="url(#mask)" transform="scale(0)"/>
            <s.Rect x={1000} y={1000} width={10} height={20} fill="#ff0000"/>
        </m.Svg>)).toEqual(['#ff0000 -']);
        const drawing = createRef<DrawingHandle>();
        await render(<m.Svg ref={drawing} width={20} height={20}>
            <s.Defs><s.ClipPath id="clip"><s.Rect width={9000} height={9000}/></s.ClipPath></s.Defs>
            <s.Rect {...far} clipPath="url(#clip)"/><s.Rect id="near" width={10} height={20} clipPath="url(#clip)"/>
        </m.Svg>);
        expect(drawing.current!.hitTestAll(5, 5)).toEqual([{ id: 'near', type: 'Rect' }]);
    });

    test('attributes are escaped, whatever is in them', async () => {
        expect(await getColors(<m.Svg width={20} height={20}>
            <s.G id={'a"/><b c=\'&\n\u0001'}><s.Rect width={10} height={20} fill="#ff0000"/></s.G>
        </m.Svg>)).toEqual(['#ff0000 -']);
    });

    test('a drawing covers what is behind it only where it shows, with its opacity', async () => {
        const over = (drawing: ReactNode, style = {}) => <Box style={{ backgroundColor: '#0000ff', width: 40 }}>
            <Text>abcd</Text>
            <Box style={{ position: 'absolute', left: 0, top: 0, ...style }}>{drawing}</Box>
        </Box>;
        const drawing = <m.Svg width={40} height={20}><s.Rect x={10} width={20} height={20} fill="#ff0000"/></m.Svg>;
        const t = await render(over(drawing));
        expect(t.screen()).toBe('a  d');
        expect(await getColors(over(drawing))).toEqual(['#0000ff #ff0000 #ff0000 #0000ff']);
        expect(await getColors(over(drawing, { opacity: 0.5 }))).toEqual(['#0000ff #800080 #800080 #0000ff']);
    });

    test('a fallback shows instead, with the size of its text', async () => {
        const drawing = createRef<DrawingHandle>();
        const t = await render(<c.FlexRow>
            <m.Svg ref={drawing} width={100} height={60} fallback={<m.Span>▁▃▅▇</m.Span>}><s.Rect width="100%"/></m.Svg>
            <m.Span>trend</m.Span>
        </c.FlexRow>);
        expect(t.screen()).toBe('▁▃▅▇ trend');
        expect(drawing.current!.hitTest(1, 1)).toBeUndefined();
        expect(drawing.current!.getScreenCTM()).toBeNull();
    });
});

describe('m.Svg draws its text as characters', () => {
    test('at its position, aligned by textAnchor, whatever its size', async () => {
        const t = await render(<m.Svg width={200} height={80} viewBox="0 0 100 40">
            <s.Text x={0} y={8}>start</s.Text>
            <s.Text x={50} y={18} textAnchor="middle" fontSize={8}>middle</s.Text>
            <s.G textAnchor="end" transform="translate(50 0)"><s.Text x={50} y={28}>end</s.Text></s.G>
            <s.Text x="50%" y="100%">half</s.Text>
        </m.Svg>);
        expect(t.lines().slice(0, 4)).toEqual(['start', '       middle', ' '.repeat(17) + 'end', '          half']);
    });

    test('spans follow each other, move by dx and dy, and start again at a position', async () => {
        const t = await render(<m.Svg width={200} height={60}>
            <s.Text x={0} y={16}>
                Level{' '}<s.TSpan fontWeight="bold">7</s.TSpan>
                <s.TSpan dx={20}>m</s.TSpan>
                <s.TSpan x={0} dy={20}>below</s.TSpan>
                <s.TSpan x={100} textAnchor="middle">it</s.TSpan>
            </s.Text>
            <s.Text x={0} y={56} fill="none">hidden</s.Text>
        </m.Svg>);
        expect(t.screen()).toBe('Level 7  m\nbelow    it');
    });

    test('a tspan with only a y continues where the text before it ended', async () => {
        const t = await render(<m.Svg width={80} height={40}>
            <s.Text x={20} y={15}>abc<s.TSpan y={35}>d</s.TSpan></s.Text>
        </m.Svg>);
        expect(t.screen()).toBe('  abc\n     d');
    });

    test('in its fill color, and keeps the colors of the drawing behind it', async () => {
        const cells = await drawCells(<m.Svg width={60} height={20} color="#111111">
            <s.Rect width={60} height={20} fill="#333333"/>
            {['#ff0000', 'orange', 'currentColor', 'url(#g)', undefined].map((fill, i) =>
                <s.Text key={i} x={i * 10} y={15} fill={fill}>x</s.Text>)}
            <s.Defs><s.LinearGradient id="g">{[<s.Stop key={0} offset={0} stopColor="#00ff00"/>]}</s.LinearGradient></s.Defs>
            <s.Text x={50} y={15} fill="#ffffff" fillOpacity={0.5} opacity="50%">x</s.Text>
        </m.Svg>);
        expect(cells.map(cell => formatColor(cell.fg)))
            .toEqual(['#ff0000', '#ffa500', '#111111', '#00ff00', '#000000', '#666666']);
        expect(new Set(cells.map(cell => formatColor(cell.bg)))).toEqual(new Set(['#333333']));
    });
});

describe('m.Svg draws only when it must', () => {
    test('it draws again when shapes, colors or its size change, not when it moves or renders again', async () => {
        const draw = ({ top = 0, r = 5, width = 60, text = 'a', popup = false, color = '#ff0000' }) => <Box>
            <Box style={{ height: top }}/>
            <m.Svg width={width} height={40} style={{ color }}>
                <s.G><s.Circle cx={20} cy={20} r={r} fill="currentColor"/></s.G><s.Text y={15}>{text}</s.Text>
            </m.Svg>
            {popup && <Box layer="popup" style={{ left: 0, top: 0, backgroundColor: '#ff0000' }}><Text>popup</Text></Box>}
        </Box>;
        const t = await render(draw({})), surface = find(t, node => node.drawing)!;
        const getPicture = () => surface.drawing!.getPicture(MaskSize);
        const isRedrawnFor = async (p: Parameters<typeof draw>[0]) => {
            const old = getPicture();
            t.app.render(draw(p));
            await t.settle();
            return getPicture() !== old;
        };
        expect(await isRedrawnFor({})).toBe(false);
        expect(await isRedrawnFor({ top: 40 })).toBe(false);
        expect(await isRedrawnFor({ top: 40, popup: true })).toBe(false);
        expect(await isRedrawnFor({ top: 40, text: 'b' })).toBe(false);
        expect(t.lines()[2]).toMatch(/^b/);
        expect(await isRedrawnFor({ r: 9 })).toBe(true);
        expect(await isRedrawnFor({ r: 9, color: '#00ff00' })).toBe(true);
        expect(await isRedrawnFor({ r: 9, color: '#00ff00', width: 80 })).toBe(true);
        expect(getPicture()).toMatchObject({ width: 8 * 4, height: 2 * 8 });
    });

    test('shapes can come, go and change places', async () => {
        const colors: Record<string, string> = { a: '#aaaaaa', b: '#bbbbbb' };
        const draw = (order: string) => <Box><m.Svg width={10} height={20}>
            {[...order].map(key => <s.Rect key={key} width={10} height={20} fill={colors[key]}/>)}
        </m.Svg></Box>;
        const t = await render(draw(''));
        const frames = ['ab', 'ba', 'a', ''].map(order => {
            t.app.render(draw(order));
            return readColors(t);
        });
        expect(frames).toEqual([['#bbbbbb'], ['#aaaaaa'], ['#aaaaaa'], ['-']]);
    });
});

describe('DrawingHandle', () => {
    test('finds overlapping shapes from front to back, by their real geometry', async () => {
        const drawing = createRef<DrawingHandle>();
        const draw = (reverse: boolean) => <m.Svg ref={drawing} viewBox="0 0 50 50" width={200} height={200}>
            <s.Defs><s.Circle id="template" r={20}/></s.Defs>
            <s.G transform="translate(10 20)" onClick={() => {}}>
                {(reverse ? ['a', 'b'] : ['b', 'a']).map(id => <s.Circle key={id} id={id} r={2.5} transform="scale(2)"/>)}
                <s.Circle r={20} pointerEvents="none"/>
            </s.G>
        </m.Svg>;
        const t = await render(draw(false)), d = drawing.current!;
        expect(d.hitTest(14, 20)).toEqual({ id: 'a', type: 'Circle' });
        expect(d.hitTestAll(14, 20).map(hit => hit.id)).toEqual(['a', 'b']);
        expect(d.contains('b', 14, 20)).toBe(true);
        expect(d.contains('missing', 14, 20)).toBe(false);
        expect(d.hitTest(14, 24)).toBeUndefined();
        expect(d.hitTestAll(14, 24)).toEqual([]);
        expect(d.hitTest(NaN, 0)).toBeUndefined();
        t.app.render(draw(true));
        expect(d.hitTest(14, 20)?.id).toBe('b');
    });

    test('takes account of clips, transforms, inherited paint, images, reused shapes and unnamed shapes', async () => {
        const drawing = createRef<DrawingHandle>();
        await render(<m.Svg ref={drawing} width={200} height={200}>
            <s.Defs><s.ClipPath id="window"><s.Rect width={5} height={10}/></s.ClipPath></s.Defs>
            <s.G transform="translate(10 0)" clipPath="url(#window)"><s.Rect width={10} height={10}/></s.G>
            <s.G fill="none" stroke="blue"><s.Path id="outline" d="M50 50H90V90H50Z" strokeWidth={4}/></s.G>
            <s.Circle r={100} transform="scale(0)"/>
            <s.Image id="photo" href="tank.png" x={100} y={100} width={30} height={15} fill="none" opacity={0}/>
            <s.G transform="translate(20 150) rotate(90 2 0)">
                <s.Circle id="dot" r={2} transform="matrix(2 0 0 1 4 0)"/>
            </s.G>
            <s.Rect y={140} width={40} height={40}/>
            <s.Use href="#outline" y={60} fill="red"/>
        </m.Svg>);
        const d = drawing.current!;
        expect(d.hitTest(12, 2)).toEqual({ type: 'Rect' });
        expect(d.hitTest(18, 2)).toBeUndefined();
        expect(d.hitTest(12, 2, { includeUnnamed: false })).toBeUndefined();
        expect(d.contains('outline', 50, 70)).toBe(true);
        expect(d.hitTestAll(70, 70)).toEqual([]);
        expect(d.hitTest(110, 110)).toEqual({ id: 'photo', type: 'Image' });
        // The circle's local (1, 0) becomes (6, 0), then (2, 4), then (22, 154)
        expect(d.hitTest(22, 154)).toEqual({ type: 'Rect' });
        expect(d.hitTest(22, 154, { includeUnnamed: false })?.id).toBe('dot');
        expect(d.hitTestAll(22, 154).map(hit => hit.type)).toEqual(['Rect', 'Circle']);
        expect(d.hitTest(70, 130)).toBeUndefined(); // s.Use has no DrawingHit type
    });

    test('finds text where its characters are', async () => {
        const drawing = createRef<DrawingHandle>();
        await render(<m.Svg ref={drawing} width={200} height={40}>
            <s.Rect id="box" width={200} height={40}/>
            <s.Text id="label" x={20} y={15}>Tank <s.TSpan id="part">7</s.TSpan></s.Text>
            <s.Text id="ghost" x={20} y={35} pointerEvents="none">Title</s.Text>
        </m.Svg>);
        const d = drawing.current!;
        expect(d.hitTestAll(75, 10)).toEqual([{ id: 'label', type: 'Text' }, { id: 'box', type: 'Rect' }]);
        expect(d.hitTest(25, 10)?.id).toBe('label');
        expect(d.contains('part', 75, 10)).toBe(false);
        expect(d.hitTest(85, 10)?.id).toBe('box');
        expect(d.hitTest(25, 30)?.id).toBe('box');
    });

    test('getScreenCTM converts between the viewBox and the screen', async () => {
        const drawing = createRef<DrawingHandle>();
        await render(<Box><Text>above</Text>
            <m.Svg ref={drawing} width={200} height={100} viewBox="0 0 50 50"/>
        </Box>);
        const matrix = drawing.current!.getScreenCTM()!;
        expect(matrix.transformPoint({ x: 0, y: 0 })).toEqual({ x: 50, y: 20 });
        expect(matrix.inverse().transformPoint({ x: 100, y: 70 })).toEqual({ x: 25, y: 25 });
    });
});

describe('pointer events on shapes', () => {
    test('go to the shape under the pointer, bubble through its groups, and can capture the pointer', async () => {
        const log: string[] = [];
        const t = await render(<m.Svg width={100} height={40} onClick={() => log.push('surface')}>
            <s.G onClick={() => log.push('group')} onPointerMove={e => log.push(`move ${e.pageX}`)}>
                <s.Rect width={40} height={40} onClick={e => log.push(`left ${e.pageX},${e.pageY}`)}
                        onPointerEnter={() => log.push('enter')} onPointerLeave={() => log.push('leave')}/>
                <s.Rect x={50} width={50} height={40} fill="red" onPointerDown={e => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                }} onClick={e => e.stopPropagation()}/>
                <s.Text x={60} y={15} pointerEvents="none">no</s.Text>
            </s.G>
        </m.Svg>);
        await t.click(1, 1);
        expect(log.splice(0)).toEqual(['left 15,30', 'group', 'surface']);
        await t.click(4, 1); // between the shapes
        expect(log.splice(0)).toEqual(['surface']);
        await t.mouse('down', 6, 0);
        await t.mouse('move', 4, 0);
        await t.mouse('up', 6, 0);
        expect(log.splice(0)).toEqual(['move 45']);
        await t.mouse('move', 1, 0, -1);
        await t.mouse('move', 20, 5, -1);
        expect(log.splice(0)).toEqual(['enter', 'move 15', 'leave']);
    });

    test('a shape too thin for the center of a cell still gets clicks there, before one without handlers', async () => {
        const log: string[] = [];
        const t = await render(<m.Svg width={100} height={40}>
            <s.Rect width={100} height={40} fill="#222222"/>
            <s.Line x1={0} x2={100} y1={3} y2={3} stroke="red" strokeWidth={0.5} onClick={() => log.push('line')}/>
            <s.Text x={0} y={35} onClick={() => log.push('text')}>Tank</s.Text>
        </m.Svg>);
        for (const [x, y] of [[0, 0], [5, 0], [5, 1], [3, 1]])
            await t.click(x, y);
        expect(log).toEqual(['line', 'line', 'text']);
    });

    test('shapes still get events after the drawing scrolls or changes', async () => {
        const log: string[] = [];
        const draw = (x: number, scrollTop: number) =>
            <Box style={{ overflow: 'hidden', height: 40, width: 200 }} scrollTop={scrollTop}>
                <m.Svg width={100} height={200}>
                    <s.Rect x={x} y={60} width={10} height={20} onClick={() => log.push(`click ${x}`)}/>
                </m.Svg>
            </Box>;
        const t = await render(draw(0, 0));
        for (const [x, scrollTop] of [[0, 40], [50, 40], [50, 60]]) {
            t.app.render(draw(x, scrollTop));
            for (const cell of [[0, 0], [5, 0], [0, 1], [5, 1]])
                await t.click(cell[0], cell[1]);
            log.push('');
        }
        expect(log).toEqual(['click 0', '', 'click 50', '', 'click 50', '']);
    });

    test('pointer mode stops at shapes that take clicks, at a point where they show', async () => {
        let control: PointerControl | undefined;
        const log: string[] = [];
        const t = await render(<m.Svg width={200} height={100}>
            <s.Rect x={30} y={40} width={20} height={20} onClick={() => log.push('square')}/>
            <s.Rect x={60} y={40} width={20} height={20}/>
            <s.Path d="M100 0V100H190V0" fill="none" stroke="red" strokeWidth={4} onClick={() => log.push('U')}/>
            <s.Rect x={-50} y={40} width={20} height={20} onClick={() => log.push('outside')}/>
        </m.Svg>, { pointerMode: { onKey: (_, pointer) => {
            control = pointer;
            return false;
        } } });
        await t.press('F8', 'x');
        control!.moveTo(0, 50);
        await t.press('ArrowRight', 'Enter');
        expect(log.splice(0)).toEqual(['square']);
        await t.press('ArrowRight', 'Enter');
        expect(log.splice(0)).toEqual(['U']);
        await t.press('ArrowLeft', 'ArrowLeft', 'Enter');
        expect(log).toEqual(['square']);
    });

    test('tabIndex lets the surface take the focus and keys', async () => {
        const keys: string[] = [];
        const t = await render(<m.Svg width={20} height={20} tabIndex={0} onKeyDown={e => keys.push(e.key)}/>);
        await t.press('Tab', 'ArrowUp');
        expect(keys).toEqual(['ArrowUp']);
    });
});

// ---- Helpers ---------------------------------------------------------------------------------------

type Options = Parameters<typeof renderForTest>[1];

async function render(element: ReactNode, options?: Options): Promise<TestTerminal> {
    const t = await renderForTest(element, options);
    terminals.push(t);
    return t;
}

function getRoot(t: TestTerminal): HostNode {
    return (t.app as TuiSession).root;
}

function find(t: TestTerminal, isMatch: (node: HostNode) => unknown): HostNode | undefined {
    const queue = [getRoot(t)];
    for (const node of queue) {
        if (isMatch(node))
            return node;
        queue.push(...node.children);
    }
    return undefined;
}

async function findSurface(element: ReactNode): Promise<HostNode> {
    return find(await render(element), node => node.drawing)!;
}

/** Renders an element, and gets the cells of the first drawing or box in it. */
async function drawCells(element: ReactNode, options?: Options) {
    return readCells(await render(<Box style={{ alignItems: 'flex-start' }}>{element}</Box>, options)).flat();
}

function readCells(t: TestTerminal) {
    const { x, y, width, height } = getRoot(t).children[0].children[0] ?? getRoot(t).children[0];
    const list = new DisplayList(60, 20), clip = { x: 0, y: 0, width: 60, height: 20 };
    collectTree(getRoot(t), list, clip);
    const buffer = plainBackend.draw(list, (t.app as TuiSession).background);
    return Array.from({ length: height }, (_, row) => Array.from({ length: width }, (_, column) =>
        buffer.get(x + column, y + row)!));
}

/** Renders an element, and gets the background colors of the cells of the first drawing or box in it,
 *  a string per row, with '-' for the terminal's. */
async function getColors(element: ReactNode, options?: Options): Promise<string[]> {
    return readColors(await render(<Box style={{ alignItems: 'flex-start' }}>{element}</Box>, options));
}

function readColors(t: TestTerminal): string[] {
    return readCells(t).map(row => row.map(cell => formatColor(cell.bg)).join(' '));
}

function formatColor(color: number): string {
    return color === DefaultColor ? '-' : formatColorCode(color);
}
