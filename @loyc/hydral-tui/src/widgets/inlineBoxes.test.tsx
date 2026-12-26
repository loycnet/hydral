// @vitest-environment node
import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import Visibility from '@loyc/hydral-icons/Visibility';
import { createRef, useState, type ReactNode } from 'react';
import { beforeAll, describe, expect, test } from 'vitest';

import type { CellBuffer } from '../cells/buffer.js';
import { Box, Text } from '../host/components.js';
import type { HostNode, HostStyle } from '../host/nodes.js';
import type { TuiSession } from '../host/session.js';
import { renderForTest } from '../host/testing.js';
import { tuiHead } from './head.js';

beforeAll(() => initUi({ heads: tuiHead }));

const row: HostStyle = { flexDirection: 'row' };

describe('Boxes inside text', () => {
    test('Bug_2026_12_22a: widgets made of a Box flow in a Span instead of blanking the screen', async () => {
        const t = await renderForTest(<c.FlexCol>
            <m.Span>a<m.Svg viewBox="0 0 1 1" width={10} height={10}/>b</m.Span>
            <m.Span>a<m.InfoTip>tip</m.InfoTip> b</m.Span>
            <m.Span>a <m.Button>Save</m.Button> b</m.Span>
            <m.Span>a <m.Image src="x.png" alt="cat"/> b</m.Span>
            <m.Span>a <m.Icon icon={Visibility}/> b</m.Span>
            <m.Span>a <m.Span class="b">b <m.InfoTip>tip</m.InfoTip></m.Span></m.Span>
            <m.Span>a <m.ProgressBar value={0.5} style={{ width: 40 }}/>b</m.Span>
            <m.Span>a<c.Popup open={holdValue(false)}>x</c.Popup>b</m.Span>
        </c.FlexCol>);
        expect(t.screen()).toBe(['a b', 'aⓘ b', 'a  Save  b', 'a [cat] b', `a ${Visibility.terminalText} b`,
                                 'a b ⓘ', 'a ██  b', 'ab'].join('\n'));
        t.app.exit();
    });

    test('Bug_2026_12_22a: in a Div, they flow with the text around them, as in HTML', async () => {
        const t = await renderForTest(<c.Div>
            Press <m.Button>Save</m.Button> <m.Icon icon={Visibility}/> or <m.InfoTip>tip</m.InfoTip> now
        </c.Div>);
        // (The button's frame gets the blank row below)
        expect(t.screen()).toBe(`Press  Save  ${Visibility.terminalText} or ⓘ now\n      ▔▔▔▔▔▔`);
        t.app.exit();
    });

    test('Bug_2026_12_26_AbsoluteInDiv: absolute boxes in a Div take no room in its text, and take clicks', async () => {
        const log: string[] = [];
        const button = (name: string, left: number, top: number) =>
            <m.Button style={{ position: 'absolute', left, top }} onClick={() => log.push(name)}>{name}</m.Button>;
        const t = await renderForTest(<c.Div style={{ position: 'relative', width: 200, height: 60 }}>
            {button('A', 0, 0)}{button('B', 50, 0)}ab{button('C', 100, 20)}cd
            <m.Span>e<Box style={{ position: 'absolute', right: 0, top: 40 }}><Text>R</Text></Box>f</m.Span>
        </c.Div>, { columns: 30, rows: 6 });
        const find = (text: string) => {
            const y = t.lines().findIndex(line => line.includes(text));
            return [t.lines()[y]?.indexOf(text), y] as const;
        };
        const [aX] = find('A');
        expect([find('B'), find('C'), find('R')]).toEqual([[aX + 5, 0], [aX + 10, 1], [19, 2]]);
        for (const name of ['B', 'C'])
            await t.click(...find(name));
        expect(log).toEqual(['B', 'C']);
        t.app.exit();
    });

    test('an absolute box in text can start to flow, stop, move to another box with its text, and leave', async () => {
        const box = (position?: 'absolute') => <Box style={{ position, left: position && 50 }}><Text>X</Text></Box>;
        const page = (first: ReactNode, second?: ReactNode) => <Box><Box>{first}</Box><Box>{second}</Box></Box>;
        const t = await renderForTest(page(<Text>a{box('absolute')}b</Text>));
        expect(t.screen()).toBe('ab   X');
        for (const [element, screen] of [
            [page(<Text>a{box()}b</Text>), 'aXb'],
            [page(<Text>a{box('absolute')}b</Text>), 'ab   X'],
            [page(<Text>a<Text>{box('absolute')}</Text>b</Text>), 'ab   X'],
            [page(<Text>a<Text/>b</Text>), 'ab'],
            [page(undefined, <Text>c{box('absolute')}</Text>), 'c    X'],
            [page([<Text key="1">1{box('absolute')}</Text>, <Text key="2">2</Text>]), '1    X\n2'],
            [page([<Text key="2">2</Text>, <Text key="1">1{box('absolute')}</Text>]), '2    X\n1'],
            [page(<Text key="2">2</Text>), '2'],
        ] as const) {
            t.app.render(element);
            await t.settle();
            expect(t.screen()).toBe(screen);
        }
        t.app.exit();
    });

    test('Bug_2026_12_26_AbsoluteHiddenText: hiding a paragraph hides its absolute boxes', async () => {
        const paragraph = createRef<HostNode>(), absolute = createRef<HostNode>();
        const show = (display?: 'none') => <Box><Text ref={paragraph} style={{ display }}>
            ab<Box ref={absolute} tabIndex={0} style={{ position: 'absolute', left: 50 }}><Text>X</Text></Box>
        </Text></Box>;
        const t = await renderForTest(show());
        const yoga = absolute.current!.yoga;
        expect(t.screen()).toBe('ab   X');
        for (const [display, hidden] of [[undefined, true], [undefined, false], ['none', false],
                                         [undefined, false]] as const) {
            paragraph.current!.hidden = hidden;
            t.app.render(show(display));
            await t.settle();
            const isHidden = hidden || display === 'none';
            expect(t.screen()).toBe(isHidden ? '' : 'ab   X');
            expect(absolute.current!.yoga).toBe(yoga);
            expect(!!yoga!.getParent()).toBe(!isHidden);
            await t.press('Tab');
            expect((t.app as TuiSession).focused).toBe(isHidden ? undefined : absolute.current);
        }
        t.app.exit();
    });

    test('Bug_2026_12_26_AbsoluteTextEffects: absolute boxes keep their paragraph effects and hit testing',
         async () => {
        let clicks = 0;
        const show = (style: HostStyle = {}) => <Box style={{ width: 100, height: 60 }}>
            <Text style={{ width: 20, ...style }}>ab<Box tabIndex={0} pointerTarget
                style={{ position: 'absolute', left: 50 }} onClick={() => clicks++}><Text>X</Text></Box></Text>
        </Box>;
        const t = await renderForTest(show());
        expect(t.screen()).toBe('ab   X');
        await t.press('Tab', 'F8', 'Enter', 'F8');
        expect(clicks).toBe(1);
        for (const [style, screen, count] of [
            [{ opacity: 0 }, '', 2], [{ pointerEvents: 'none' }, 'ab   X', 2], [{ overflow: 'hidden' }, 'ab', 2],
        ] as const) {
            t.app.render(show(style));
            await t.settle();
            expect(t.screen()).toBe(screen);
            await t.click(5, 0);
            expect(clicks).toBe(count);
        }
        t.app.exit();
    });

    test('absolute boxes keep Yoga ownership through span reorders, hiding and removal, also inside inline boxes',
         async () => {
        const owner = createRef<HostNode>(), outer = createRef<HostNode>(), inner = createRef<HostNode>();
        const show = (names: string[], isHidden = false) => <Box ref={owner} style={{ width: 100 }}>
            <Text>{names.map(name => <Text key={name} style={{ display: isHidden ? 'none' : undefined }}>
                {name}{name === 'a' && <Box ref={outer}><Text>x<Box ref={inner}
                    style={{ position: 'absolute', left: 10, top: 20 }}><Text>Y</Text></Box></Text></Box>}
            </Text>)}</Text>
        </Box>;
        const t = await renderForTest(show(['a', 'b']));
        const nodes = [outer.current!, inner.current!], yoga = nodes.map(node => node.yoga!);
        expect(t.screen()).toBe('axb\n  Y');
        for (const [names, isHidden, screen] of [
            [['b', 'a'], false, 'bax\n   Y'], [['a', 'b'], true, ''], [['a', 'b'], false, 'axb\n  Y'],
        ] as const) {
            t.app.render(show([...names], isHidden));
            await t.settle();
            expect(t.screen()).toBe(screen);
            expect(nodes.map(node => node.yoga)).toEqual(yoga);
            expect(yoga[0].getParent()).toBeNull();
            expect(yoga[1].getParent()).toEqual(yoga[0]);
        }
        t.app.render(show(['b']));
        await t.settle();
        expect(t.screen()).toBe('b');
        expect(nodes.every(node => !node.yoga)).toBe(true);
        expect(owner.current!.yogaChildren).toHaveLength(1);
        t.app.exit();
    });

    test('a ProgressBar, as wide as its container, takes a line of its own', async () => {
        const t = await renderForTest(<c.Div style={{ width: 100 }}>
            <m.Span>a<m.ProgressBar value={0.5}/>b</m.Span>
        </c.Div>);
        expect(t.screen()).toBe('a\n█████\nb');
        t.app.exit();
    });

    test('a box wraps as a word does, makes its line taller, and wraps its own text in a narrow line', async () => {
        const box = <Box style={{ marginLeft: 10 }}><Text>one</Text><Text>two</Text></Box>;
        const show = (width: number) => <Box style={{ width }}><Text>ab cd {box} ef</Text><Text>end</Text></Box>;
        const t = await renderForTest(show(200));
        expect(t.screen()).toBe('       one\nab cd  two ef\nend');
        t.app.render(show(80));
        await t.settle();
        expect(t.screen()).toBe('ab cd\n one\n two ef\nend');
        t.app.render(<Box style={{ width: 60 }}><Text>ab <Box><Text>one two</Text></Box> ef</Text></Box>);
        await t.settle();
        expect(t.screen()).toBe('ab\none\ntwo\nef');
        t.app.exit();
    });

    test('a line moves its boxes with its alignment, and an ellipsis hides those that do not fit', async () => {
        const box = <Box><Text>[box]</Text></Box>;
        const t = await renderForTest(<Box style={{ width: 100 }}>
            <Text style={{ textAlign: 'right' }}>a {box}</Text>
            <Text style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>abcdef {box} b</Text>
            <Text style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>abc {box} bcd</Text>
        </Box>);
        expect(t.screen()).toBe('   a [box]\nabcdef …\nabc [box]…');
        t.app.exit();
    });

    test('a paragraph is laid out again when the content of a box in it changes, or the box comes or goes',
         async () => {
        const show = (text: string, style: HostStyle = {}) =>
            <Text>a <Text><Box style={style}>
                <Text><Box style={row}><Text>{text}</Text></Box></Text>
            </Box></Text> b</Text>;
        const t = await renderForTest(show('x'));
        expect(t.screen()).toBe('a x b');
        for (const [element, screen] of [[show('long'), 'a long b'], [show('long', { width: 60 }), 'a long   b'],
                                         [show('x', { display: 'none' }), 'a  b'], [show('y'), 'a y b'],
                                         [<Text>a <Text/> b</Text>, 'a  b']] as const) {
            t.app.render(element);
            await t.settle();
            expect(t.screen()).toBe(screen);
        }
        t.app.exit();
    });

    test('boxes in text take clicks, hover and the focus where the paragraph puts them', async () => {
        const log: string[] = [];
        let box: HostNode | null = null;
        const t = await renderForTest(<Box style={{ width: 100 }}>
            <Text onClick={() => log.push('text')}>one two <Text onClick={() => log.push('span')}>
                <Box ref={node => { box = node; }} tabIndex={0} onClick={() => log.push('box')}
                     onPointerEnter={() => log.push('enter')}><Text>three</Text></Box>!</Text>
            </Text>
        </Box>);
        expect(t.screen()).toBe('one two\nthree!');
        expect(box!.getBoundingClientRect()).toMatchObject({ x: 0, y: 20, width: 50, height: 20 });
        await t.mouse('move', 1, 1, -1);
        await t.click(1, 1);
        expect([log.splice(0), box!.isFocused()]).toEqual([['enter', 'box', 'span', 'text'], true]);
        await t.click(5, 1);
        expect([log.splice(0), box!.isFocused()]).toEqual([['span', 'text'], false]);
        await t.press('Tab');
        expect(box!.isFocused()).toBe(true);
        t.app.exit();
    });

    test('Bug_2026_12_InlineClip: an ellipsis hides a box from clicks and pointer mode in the padding',
         async () => {
        let clicks = 0, hasStop = false;
        const t = await renderForTest(<Text style={{
            width: 100, paddingRight: 20, whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        }}>abcdef<Box pointerTarget onClick={() => clicks++}><Text>box</Text></Box></Text>, {
            pointerMode: { onKey: (event, pointer) => {
                if (event.key === 'Home') {
                    pointer.moveTo(5, 10);
                    hasStop = !!pointer.findStop('right');
                    return true;
                }
                return false;
            } },
        });
        expect(t.screen()).toBe('abcdef…');
        await t.click(8, 0);
        await t.press('F8', 'Home', 'ArrowRight', 'Enter', 'F8');
        expect([clicks, hasStop]).toEqual([0, false]);
        t.app.exit();
    });

    test('Bug_2026_12_InlineEllipsis: negative margins cannot reveal a box excluded by an ellipsis',
         async () => {
        const hidden = createRef<HostNode>();
        const show = (width: number) => <Text style={{ width, whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
            abcdef<Box ref={hidden} tabIndex={0} style={{ marginLeft: -10 }}>
                <Text>box</Text>
                <Box layer="popup" style={{ left: 100, top: 40 }}><Text>popup</Text></Box>
            </Box>z
        </Text>;
        const t = await renderForTest(show(80));
        expect(t.screen()).toBe('abcdef…');
        expect(hidden.current!.isShown()).toBe(false);
        await t.press('Tab');
        expect((t.app as TuiSession).focused).toBeUndefined();
        t.app.render(show(100));
        await t.settle();
        expect(t.screen()).toBe('abcdeboxz\n\n          popup');
        expect(hidden.current!.isShown()).toBe(true);
        await t.press('Tab');
        expect((t.app as TuiSession).focused).toBe(hidden.current);
        t.app.exit();
    });

    test('a box changing its own children invalidates its paragraph without rerendering that paragraph',
         async () => {
        let setValue: (text: string) => void = () => {};
        const nodes: HostNode[] = [];
        const t = await renderForTest(<Box style={{ width: 100 }}><Text>a <ChangingBox/> z</Text></Box>);
        expect(t.screen()).toBe('a x z');
        setValue('longer');
        await t.settle();
        expect(t.screen()).toBe('a longer z');
        setValue('one\ntwo');
        await t.settle();
        expect(t.screen()).toBe('  one\na two z');
        t.app.render(<Text>end</Text>);
        await t.settle();
        expect(nodes.every(node => node.yoga === undefined && node.yogaChildren.length === 0)).toBe(true);
        t.app.exit();

        function ChangingBox() {
            const [value, set] = useState('x');
            setValue = set;
            return <Box ref={remember}><Box ref={remember}><Text ref={remember}>{value}</Text></Box></Box>;
        }
        function remember(node: HostNode | null) {
            if (node && !nodes.includes(node))
                nodes.push(node);
        }
    });

    test('inline boxes keep their Yoga roots while reordered, and free them when their parent changes',
         async () => {
        const nodes = new Map<string, HostNode>();
        const show = (inline: boolean, reverse = false) => {
            const boxes = (reverse ? ['two', 'one'] : ['one', 'two']).map(name =>
                <Box key={name} ref={node => {
                    if (node)
                        nodes.set(name, node);
                }}><Text>{name}</Text></Box>);
            return inline ? <Text>{boxes}</Text> : <Box style={row}>{boxes}</Box>;
        };
        const t = await renderForTest(show(true));
        const oldNodes = [...nodes.values()], oldYoga = oldNodes.map(node => node.yoga);
        expect(t.screen()).toBe('onetwo');
        t.app.render(show(true, true));
        await t.settle();
        expect(t.screen()).toBe('twoone');
        expect(oldNodes.map(node => node.yoga)).toEqual(oldYoga);
        t.app.render(show(false));
        await t.settle();
        expect(t.screen()).toBe('onetwo');
        expect(oldNodes.every(node => !node.yoga)).toBe(true);
        const blockNodes = [...nodes.values()];
        expect(blockNodes.every(node => node.yoga!.getParent())).toBe(true);
        t.app.render(show(true));
        await t.settle();
        expect(blockNodes.every(node => !node.yoga)).toBe(true);
        expect([...nodes.values()].every(node => !node.yoga!.getParent())).toBe(true);
        t.app.exit();
    });

    test('selection copies inline content and pointer mode reaches an inline box', async () => {
        const t = await renderForTest(<Text>a<Box><Text>box</Text></Box>z</Text>);
        await t.mouse('down', 0, 0);
        await t.mouse('move', 4, 0);
        await t.mouse('up', 4, 0);
        await t.press('Ctrl+C');
        expect(t.output).toContain(btoa('aboxz'));
        let clicks = 0;
        let node: HostNode | null = null;
        t.app.render(<Text><Box tabIndex={0} autoFocus><Text>start</Text></Box> <Box
            ref={box => { node = box; }} pointerTarget onClick={() => clicks++}>
            <Text>box</Text>
        </Box> end</Text>);
        await t.settle();
        await t.press('F8', 'ArrowRight', 'Enter', 'F8');
        expect(clicks).toBe(1);
        expect(node!.width).toBe(3);
        t.app.exit();
    });

    test('a layer inside an inline box stays outside its Yoga root and is freed with the box', async () => {
        const inline = createRef<HostNode>(), layer = createRef<HostNode>();
        const t = await renderForTest(<Text>a<Box ref={inline}>
            <Text>x</Text>
            <Box ref={layer} layer="popup" style={{ left: 100, top: 40 }}><Text>popup</Text></Box>
        </Box>b</Text>);
        const nodes = [inline.current!, layer.current!];
        expect(t.screen()).toBe('axb\n\n          popup');
        expect(inline.current!.width).toBe(1);
        expect(nodes.every(node => !node.yoga!.getParent())).toBe(true);
        t.app.render(<Text>end</Text>);
        await t.settle();
        expect(t.screen()).toBe('end');
        expect(nodes.every(node => !node.yoga)).toBe(true);
        t.app.exit();
    });

    test('an InfoTip in text shows its bubble under its icon while it has the focus', async () => {
        const t = await renderForTest(<m.Span>some text <m.InfoTip>tip</m.InfoTip> more</m.Span>);
        await t.press('Tab');
        expect(t.lines().slice(0, 4)).toEqual(['some text ⓘ more', '          ┌───┐', '          │tip│', '          └───┘']);
        await t.press('Shift+Tab');
        t.app.exit();
    });

    test('a TextBox in text can be edited, with the caret where the paragraph puts it', async () => {
        const name = holdValue('');
        const t = await renderForTest(
            <m.Span>Name: <e.TextBox value={name} labelPlacement="none" style={{ width: 100 }}/> (short)</m.Span>);
        await t.press('Tab');
        await t.type('Ann');
        expect([name.get(), t.screen()]).toEqual(['Ann', 'Name:  Ann       (short)']);
        expect((t.app as TuiSession).focused!.getContentBox().x).toBe(7);
        t.app.exit();
    });
});

describe('Bare text in boxes', () => {
    test('Bug_2026_12_22b: a string that c.Html or a component returns in a container shows, in its text style',
         async () => {
        const setters: ((text: string) => void)[] = [];
        function Bare() {
            const [text, setText] = useState('one');
            setters.push(setText);
            return text;
        }
        const show = (color: string) => <c.Div style={{ color, textAlign: 'right', width: 100 }}>
            <c.Html fallback="bare text"><b>x</b></c.Html>
            <Bare/>
        </c.Div>;
        let buffer: CellBuffer;
        const t = await renderForTest(show('#ff0000'), { onFrame: frame => buffer = frame.buffer });
        const getColor = () => buffer.get(9, 0)!.fg;
        expect([t.screen(), getColor()]).toEqual([' bare text\n       one', 0xff0000]);
        setters[0]('three');
        t.app.render(show('#00ff00'));
        await t.settle();
        expect([t.screen(), getColor()]).toEqual([' bare text\n     three', 0x00ff00]);
        t.app.exit();
    });
});
