/// <reference lib="dom" />
import {
    copyBlobToClipboard, dummyReactivityAdapter, holdValue, setReactivityAdapter, makeTranslator, setTranslators, Unit,
    widgetTranslations,
} from '@loyc/hydral';
import { addDefaultStyles } from '@loyc/hydral/css';
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { c, type DrawingHandle, e, initUi, installTheme, isHtmlHead, m, s, useClipboard } from '@loyc/hydral/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { createRef, useState } from 'react';
import { Dimensions, Linking, Platform } from 'react-native';
import { G, Image, Path, Polygon, Svg, Text } from 'react-native-svg';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { describeSvgConformance } from '../../../test-kit/svgConformance.js';
import { setClipboardModule } from './basics/clipboard.js';
import { toNativeAccessibilityProps } from './hooks/events.js';
import { nativeHead } from './head.js';
import { addNativeProperties } from './css/styling.js';

// These tests run the React Native head with react-native-web in jsdom (see vitest.config.ts),
// which renders Views as <div>s and logs an error for text outside a <Text>, as React Native
// throws one.

describeSvgConformance(nativeHead);

describe('T71 React Native head: c.Html and accessibility props', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(cleanup);

    test('c.Html renders its fallback, not its HTML children, and isHtmlHead is false', () => {
        render(<c.FlexCol>
            <c.Html fallback={<m.Span>Fallback</m.Span>}><iframe title="Frame"/></c.Html>
        </c.FlexCol>);
        expect(screen.getByText('Fallback')).toBeTruthy();
        expect(screen.queryByTitle('Frame')).toBeNull();
        expect(isHtmlHead()).toBe(false);
    });

    test('widgets put role and the aria-* props that React Native supports on their roots, but not title', () => {
        render(<c.FlexCol role="region" aria-label="Pumps" title="All pumps">
            <m.Span aria-hidden="true">*</m.Span>
            <m.Button aria-label="Save the form" aria-describedby="help">Save</m.Button>
            <e.TextBox label="Name" value={holdValue('a')} aria-busy/>
        </c.FlexCol>);
        const region = screen.getByRole('region', { name: 'Pumps' });
        expect(region.hasAttribute('title')).toBe(false);
        expect(screen.getByText('*').getAttribute('aria-hidden')).toBe('true');
        const button = screen.getByRole('button', { name: 'Save the form' });
        expect(button.hasAttribute('aria-describedby')).toBe(false);
        expect(screen.getByLabelText('Name').closest('[aria-busy="true"]')).toBeTruthy();
    });

    test('toNativeAccessibilityProps keeps the supported props, with booleans for "true" and "false"', () => {
        expect(toNativeAccessibilityProps({ role: 'region', 'aria-hidden': 'true', 'aria-expanded': 'false',
                                            'aria-checked': 'mixed', 'aria-valuenow': 3, 'aria-describedby': 'x' }))
            .toEqual({ role: 'region', 'aria-hidden': true, 'aria-expanded': false, 'aria-checked': 'mixed',
                       'aria-valuenow': 3 });
    });
});

describe('T22 the React Native head', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    test('Svg supplies native accessibility props on devices', () => {
        const os = Platform.OS;
        const surface = vi.spyOn(Svg.prototype, 'render').mockReturnValue(<svg/>);
        try {
            Platform.OS = 'android';
            const { rerender } = render(<m.Svg id="tank" aria-label="Tank level"/>);
            expect(surface.mock.contexts[0]).toMatchObject({
                props: { nativeID: 'tank', accessibilityLabel: 'Tank level', accessible: true },
            });
            rerender(<m.Svg aria-hidden/>);
            expect(surface.mock.contexts[0]).toMatchObject({
                props: { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' },
            });
        } finally {
            Platform.OS = os;
        }
    });

    test('m.Icon: its faint layer has the opacity --h-icon-faint, 0.3 by default', () => {
        const icon = { terminalText: '✓', layers: [{ d: 'M0 0h9v9z', color: 'faint' }, { d: 'M1 1h2v2z' }] };
        const { container } = render(<c.FlexCol>
            <m.Icon icon={icon}/>
            <c.FlexCol style={{ '--h-icon-faint': '0.5' }}><m.Icon icon={icon}/></c.FlexCol>
        </c.FlexCol>);
        expect([...container.querySelectorAll('path')].map(path => path.getAttribute('opacity')))
            .toEqual(['0.3', null, '0.5', null]);
    });

    function mockNativeDrawing(group?: Partial<G<unknown>>) {
        vi.spyOn(Svg.prototype, 'render').mockImplementation(function(this: Svg) {
            return <svg ref={root => { Object.assign(this, { root }); }}><g>{this.props.children}</g></svg>;
        });
        vi.spyOn(G.prototype, 'render').mockImplementation(function(this: G<unknown>) {
            return <g ref={root => { Object.assign(this, { root }, group); }}>{this.props.children}</g>;
        });
        return vi.spyOn(Path.prototype, 'render').mockImplementation(function(this: Path) {
            return <path ref={root => { Object.assign(this, { root }); }}/>;
        });
    }

    test('native shape hit tests use parent coordinates for fill and local coordinates for stroke', () => {
        const os = Platform.OS;
        const path = mockNativeDrawing();
        const drawing = createRef<DrawingHandle>();
        try {
            Platform.OS = 'android';
            const draw = (fill: string) => <m.Svg ref={drawing}>
                <s.G transform="translate(5 7)">
                    <s.Path id="wave" d="M0 0L20 10" transform="scale(2)" fill={fill} stroke="red"/>
                </s.G>
            </m.Svg>;
            const { rerender } = render(draw('blue'));
            const fill = vi.fn(() => true), stroke = vi.fn(() => true);
            Object.assign(path.mock.contexts[0] as Path, { isPointInFill: fill, isPointInStroke: stroke });
            expect(drawing.current!.contains('wave', 11, 15)).toBe(true);
            expect(fill).toHaveBeenCalledWith({ x: 6, y: 8 });
            rerender(draw('none'));
            expect(drawing.current!.hitTest(11, 15)?.id).toBe('wave');
            expect(stroke).toHaveBeenCalledWith({ x: 3, y: 4 });
        } finally {
            Platform.OS = os;
        }
    });

    test('native image and text queries use measured bounds, including gaps between glyphs', () => {
        const os = Platform.OS;
        const box = { x: 0, y: 0, width: 20, height: 10 };
        const groupBounds = vi.fn(() => ({ ...box, width: 18 }));
        const textBounds = vi.fn(() => box);
        mockNativeDrawing({ isPointInFill: () => false, getBBox: groupBounds });
        const drawing = createRef<DrawingHandle>();
        vi.spyOn(Image.prototype, 'render').mockImplementation(function(this: Image) {
            return <image ref={root => { Object.assign(this, { root, getBBox: () => box }); }}/>;
        });
        vi.spyOn(Text.prototype, 'render').mockImplementation(function(this: Text) {
            return <text ref={root => { Object.assign(this, { root, getBBox: textBounds }); }}/>;
        });
        try {
            Platform.OS = 'android';
            render(<m.Svg ref={drawing}>
                <s.Image id="image" href="tank.png" width={20} height={10}/>
                <s.G clipPath="url(#crop)">
                    <s.Image id="clipped" href="tank.png" width={20} height={10}/>
                    <s.Text id="text" transform="translate(10 0)" clipPath="url(#inner)">A B</s.Text>
                </s.G>
            </m.Svg>);
            expect(drawing.current!.hitTestAll(15, 5).map(hit => hit.type)).toEqual(['Text', 'Image']);
            for (const getBBox of [groupBounds, textBounds])
                expect(getBBox).toHaveBeenCalledWith(expect.objectContaining({ clipped: true }));
            expect(drawing.current!.hitTest(5, 5)?.id).toBe('image');
            expect(drawing.current!.contains('text', 19, 5)).toBe(false);
        } finally {
            Platform.OS = os;
        }
    });

    test('native polygons register the host element of the wrapped Path', () => {
        const os = Platform.OS;
        const path = mockNativeDrawing();
        vi.spyOn(Polygon.prototype, 'render').mockImplementation(function(this: Polygon) {
            return <Path ref={root => { Object.assign(this, { root }); }}/>;
        });
        const drawing = createRef<DrawingHandle>();
        try {
            Platform.OS = 'ios';
            render(<m.Svg ref={drawing}><s.Polygon id="triangle" points="0,0 5,0 0,5"/></m.Svg>);
            Object.assign(path.mock.contexts[0] as Path, { isPointInFill: () => true });
            expect(drawing.current!.hitTest(1, 1)).toEqual({ id: 'triangle', type: 'Polygon' });
        } finally {
            Platform.OS = os;
        }
    });

    test('TextBox shows its holder, stores what is typed, and is named by its label', () => {
        const name = holdValue('Ann');
        render(<e.TextBox label="Name" value={name}/>);
        const input = screen.getByLabelText<HTMLInputElement>('Name');
        expect(input.value).toBe('Ann');
        fireEvent.change(input, { target: { value: 'Bob' } });
        expect(name.get()).toBe('Bob');
    });

    test('TextBox shows its unit; hideUnit hides a NumberBox\'s unit but keeps converting', () => {
        render(<>
            <e.TextBox label="Weight" value={holdValue('3')} unit="kg"/>
            <e.NumberBox label="Volume" value={holdValue(1.5)} unit={new Unit('L', 1000)} hideUnit/>
        </>);
        expect(screen.getByText('kg')).toBeTruthy();
        expect(screen.getByLabelText<HTMLInputElement>('Volume').value).toBe('1,500');
        expect(screen.queryByText('L')).toBeNull();
    });

    test('NumberBox parses typed numbers', () => {
        const count = holdValue(5);
        render(<e.NumberBox label="Count" value={count} step={2} max={8}/>);
        fireEvent.change(screen.getByLabelText('Count'), { target: { value: '7.0' } });
        expect(count.get()).toBe(7);
    });

    test('Regression_2026_12_20: tab close labels observe language changes', () => {
        const language = observable.box('en');
        initUi({ reactivity: mobxReactivityAdapter, translators: [(untranslated, values, key) =>
            makeTranslator(widgetTranslations, language.get())(untranslated, values, key)] });
        try {
            render(<c.Tabs selected={holdValue('one')}
                           tabs={[{ id: 'one', label: 'One', content: 'Panel', closable: true }]}/>);
            expect(screen.getByLabelText('Close')).toBeTruthy();
            act(() => runInAction(() => language.set('de')));
            expect(screen.getByLabelText('Schließen')).toBeTruthy();
        } finally {
            cleanup();
            setTranslators();
            setReactivityAdapter(dummyReactivityAdapter);
        }
    });

    test('CheckBox and Switch toggle their holders, also when the label after them is pressed', () => {
        const heated = holdValue(false), alarms = holdValue(true);
        render(<><e.CheckBox label="Heated" value={heated}/><e.Switch label="Alarms" value={alarms} labelAfter/></>);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Heated' }));
        fireEvent.click(screen.getByText('Alarms'));
        expect([heated.get(), alarms.get()]).toEqual([true, false]);
    });

    test('Regression_2026_12_SwitchTrack: the thumb moves to the end while on and returns while off', async () => {
        const alarms = holdValue(false);
        render(<e.Switch label="Alarms" value={alarms}/>);
        // The part `space` before the thumb grows to push it to the end
        const [space, thumb] = screen.getByRole('switch').firstElementChild!.children;
        const isAtEnd = () => getComputedStyle(space).flexGrow === '1';
        expect(isAtEnd()).toBe(false);
        fireEvent.click(screen.getByRole('switch'));
        await waitFor(() => expect(isAtEnd()).toBe(true));
        fireEvent.click(thumb);
        expect(alarms.get()).toBe(false);
        await waitFor(() => expect(isAtEnd()).toBe(false));
    });

    test('Select lists its options in a popup and stores the one pressed', () => {
        const fluid = holdValue('oil');
        render(<e.Select label="Fluid" value={fluid} list={['oil', 'water']}/>);
        expect(screen.queryByRole('option')).toBeNull();
        fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
        fireEvent.click(screen.getByRole('option', { name: 'water' }));
        expect(fluid.get()).toBe('water');
        expect(screen.queryByRole('option')).toBeNull();
    });

    test('A searchable Select lists the options that match the search', () => {
        const fluid = holdValue('oil');
        render(<e.Select label="Fluid" value={fluid} list={['oil', 'water', 'brine']} searchable/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'br' } });
        expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['brine']);
    });

    test('Popup closes when the user presses outside it', () => {
        const open = holdValue(true);
        render(<c.Popup open={open}><m.Span>Inside</m.Span></c.Popup>);
        fireEvent.click(screen.getByText('Inside'));
        expect(open.get()).toBe(true);
        // The backdrop precedes the popup's root, which holds the Span
        fireEvent.click(screen.getByText('Inside').parentElement!.previousElementSibling!);
        expect(open.get()).toBe(false);
    });

    test('Containers wrap bare text, including text in fragments, in a Text', () => {
        const error = vi.spyOn(console, 'error');
        render(<c.FlexCol>Hello <>{3} worlds</><m.Span>!</m.Span></c.FlexCol>);
        expect(screen.getByText('Hello 3 worlds')).toBeTruthy();
        expect(error).not.toHaveBeenCalled();
    });

    test('A theme styles widgets through the style engine, inheriting text styles', () => {
        const remove = installTheme({ FlexCol: { color: 'rgb(255, 0, 0)' }, Button: { padding: 3 } });
        try {
            render(<c.FlexCol><m.Span>Red</m.Span><m.Button>Go</m.Button></c.FlexCol>);
            expect(getComputedStyle(screen.getByText('Red')).color).toBe('rgb(255, 0, 0)');
            expect(getComputedStyle(screen.getByRole('button')).paddingTop).toBe('3px');
        } finally {
            act(remove);
        }
    });

    test('the default styles of a library beat the head\'s, and themes beat them', () => {
        const getPadding = () => {
            cleanup();
            render(<m.Button class="acme">Go</m.Button>);
            return getComputedStyle(screen.getByRole('button')).paddingLeft;
        };
        const remove = installTheme({ '.acme': { paddingLeft: 3 } });
        addDefaultStyles({ '.acme': { paddingLeft: 5 } });
        expect(getPadding()).toBe('3px');
        remove();
        expect(getPadding()).toBe('5px');
    });

    test('T83: addNativeProperties turns more CSS properties into styles of Views and Texts', () => {
        const warn = vi.spyOn(console, 'warn');
        addNativeProperties({
            boxOpacity: { toView: value => ({ opacity: parseFloat(value) }) },
            letterSize: { inherited: true, toText: value => ({ letterSpacing: parseFloat(value) }) },
        });
        const theme = { '.box': { '--gap': '3px', boxOpacity: 0.5, letterSize: 'var(--gap)' } };
        const remove = installTheme(theme);
        render(<c.FlexCol class="box" id="box"><c.Div id="inner"><m.Span>Hi</m.Span></c.Div></c.FlexCol>);
        expect(getComputedStyle(document.getElementById('box')!).opacity).toBe('0.5');
        expect(getComputedStyle(document.getElementById('inner')!).opacity).not.toBe('0.5');
        expect(getComputedStyle(screen.getByText('Hi')).letterSpacing).toBe('3px');
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
        remove();
    });

    test('Regression_2026_12_5: a theme styles the stepper of a NumberBox', () => {
        const remove = installTheme({ NumberBox: { '& StepperButtons': { paddingLeft: 7 } } });
        try {
            const { container } = render(<e.NumberBox label="Count" value={holdValue(5)} step={1}/>);
            expect(getComputedStyle(container.querySelector('svg')!.parentElement!).paddingLeft).toBe('7px');
        } finally {
            act(remove);
        }
    });

    test('A Button has the colors of its set, and it sinks while pressed without changing size', () => {
        render(<m.Button color="success">Go</m.Button>);
        const button = screen.getByRole('button');
        const getBorders = () => ['Top', 'Right', 'Bottom', 'Left'].map(side =>
            getComputedStyle(button).getPropertyValue(`border-${side.toLowerCase()}-width`));
        expect(getComputedStyle(button).backgroundColor).toBe('rgb(46, 125, 50)');
        expect(getBorders()).toEqual(['1px', '1px', '1px', '1px']);
        vi.useFakeTimers();
        try {
            fireEvent.mouseDown(button, { button: 0, buttons: 1 });
            act(() => vi.advanceTimersByTime(100)); // react-native-web delays onPressIn
            expect(getBorders()).toEqual(['1px', '1px', '1px', '1px']);
            // A second dark edge on the top and left, mixed from the face (React Native cannot mix
            // colors), and padding that moves the content down and right
            expect(getComputedStyle(button).boxShadow).toBe('rgb(30, 81, 33) 1px 1px inset');
            expect(['Top', 'Right', 'Bottom', 'Left'].map(side => getComputedStyle(button)
                .getPropertyValue(`padding-${side.toLowerCase()}`))).toEqual(['2px', '15px', '0px', '17px']);
            fireEvent.mouseUp(button);
        } finally {
            vi.useRealTimers();
        }
    });

    test('Regression_2026_12_6: universal theme declarations are not native defaults', () => {
        const remove = installTheme({ '*': { padding: 13 } });
        try {
            render(<m.Button>Go</m.Button>);
            expect(getComputedStyle(screen.getByRole('button')).paddingTop).toBe('13px');
        } finally {
            act(remove);
        }
    });

    test('Regression_2026_12_7: cached viewport units follow window resizing', () => {
        const dimensions = vi.spyOn(Dimensions, 'get');
        dimensions.mockReturnValue({ width: 400, height: 600, scale: 1, fontScale: 1 });
        const style = { width: '50vw' };
        const view = render(<c.FlexCol style={style} nativeView={{ testID: 'sized' }}/>);
        expect(getComputedStyle(screen.getByTestId('sized')).width).toBe('200px');
        dimensions.mockReturnValue({ width: 600, height: 400, scale: 1, fontScale: 1 });
        view.rerender(<c.FlexCol style={style} nativeView={{ testID: 'sized' }}/>);
        expect(getComputedStyle(screen.getByTestId('sized')).width).toBe('300px');
    });

    test('Regression_2026_12_8: TextArea has the text editors\' bordered frame', () => {
        render(<e.TextArea label="Notes" value={holdValue('text')}/>);
        const input = screen.getByLabelText('Notes');
        expect(getComputedStyle(input.parentElement!).borderTopWidth).toBe('1px');
        expect(getComputedStyle(input).paddingLeft).toBe('10px');
    });

    test('Regression_2026_12_9: Flex gaps accept lengths relative to the font', () => {
        render(<c.FlexRow gap="2em" style={{ fontSize: 20 }} nativeView={{ testID: 'row' }}>Hi</c.FlexRow>);
        expect(getComputedStyle(screen.getByTestId('row')).columnGap).toBe('40px');
    });

    test('Regression_2026_12_10: descendants use the styles of their rendered parent parts', () => {
        const remove = installTheme({
            CheckBox: { '& check': { color: 'rgb(255, 0, 0)' } },
            Select: { '& input > value': { color: 'rgb(0, 128, 0)' } },
        });
        try {
            render(<><e.CheckBox label="Check" labelAfter value={holdValue(false)}/>
                <e.Select label="Fluid" list={['oil']} value={holdValue('oil')}/></>);
            expect(getComputedStyle(screen.getByText('Check')).color).toBe('rgb(255, 0, 0)');
            expect(getComputedStyle(screen.getByText('oil')).color).toBe('rgb(0, 128, 0)');
        } finally {
            act(remove);
        }
    });

    test('Regression_2026_12_11: popup content is constrained to the window height', () => {
        vi.spyOn(Dimensions, 'get').mockReturnValue({ width: 400, height: 600, scale: 1, fontScale: 1 });
        render(<c.Popup open={holdValue(true)}><m.Span>Inside</m.Span></c.Popup>);
        expect(getComputedStyle(screen.getByText('Inside').parentElement!).maxHeight).toBe('584px');
    });

    test('Regression_2026_12_12: Select preserves the identity of option labels while searching', () => {
        render(<e.Select label="Fluid" value={holdValue('oil')} list={['oil', 'water']} searchable
                         getKey={option => option} getLabel={option => <Remember label={option}/>}/>);
        fireEvent.click(screen.getByRole('combobox', { name: 'Fluid' }));
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'water' } });
        expect(screen.getByRole('option').textContent).toBe('water:water');

        function Remember(p: { label: string }) {
            const [initial] = useState(p.label);
            return <m.Span>{p.label}:{initial}</m.Span>;
        }
    });

    test('class adds classes after className, and Spans with the class of an HTML tag look like it', () => {
        const remove = installTheme({ '.big': { fontSize: 30 }, '.red': { color: 'rgb(255, 0, 0)' } });
        try {
            render(<c.FlexCol>
                <m.Span className="big" class="red">Both</m.Span>
                <m.Span class="b">Bold</m.Span>
                <m.Span class="em">Italic</m.Span>
                <m.Span class="code">Code</m.Span>
            </c.FlexCol>);
            const [both, bold, italic, code] = ['Both', 'Bold', 'Italic', 'Code'].map(getStyleOf);
            expect([both.fontSize, both.color]).toEqual(['30px', 'rgb(255, 0, 0)']);
            // react-native-web turns the font `monospace` into `monospace, monospace`
            expect([bold.fontWeight, italic.fontStyle, code.fontFamily])
                .toEqual(['700', 'italic', 'monospace, monospace']);
        } finally {
            act(remove);
        }
    });

    test('Heading is a heading styled by the rules for its level', () => {
        render(<c.FlexCol><m.Heading level={2}>Pumps</m.Heading></c.FlexCol>);
        const style = getStyleOf('Pumps');
        expect(screen.getByRole('heading', { name: 'Pumps' })).toBeTruthy();
        expect([style.fontSize, style.fontWeight]).toEqual(['24px', '700']);
    });

    test('A block puts each run of text and Spans in one Text, and ignores flex container styles', () => {
        const error = vi.spyOn(console, 'error');
        const { container } = render(<>
            <c.FlexCol id="block" style={{ display: 'block', flexDirection: 'row', alignItems: 'center' }}>
                a <m.Span class="b">bold</m.Span> c<m.Button>Go</m.Button>
            </c.FlexCol>
            <c.FlexRow>d <m.Span>e</m.Span></c.FlexRow>
        </>);
        expect(screen.getByText('bold').parentElement!.textContent).toBe('a bold c');
        const block = getComputedStyle(container.querySelector('#block')!);
        expect([block.flexDirection, block.alignItems]).toEqual(['column', 'stretch']);
        // Outside a block, Spans stay separate flex items, as in CSS
        expect(screen.getByText('d').textContent).toBe('d ');
        expect(error).not.toHaveBeenCalled();
    });

    test('whiteSpace nowrap keeps text on one line, ending with an ellipsis if textOverflow says so', () => {
        render(<c.FlexCol>
            <m.Span style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>Ellipsis</m.Span>
            <m.Span style={{ whiteSpace: 'nowrap' }}>Clipped</m.Span>
            <m.Span>Wrapped</m.Span>
        </c.FlexCol>);
        const [ellipsis, clipped, wrapped] = ['Ellipsis', 'Clipped', 'Wrapped'].map(getStyleOf);
        expect([ellipsis.whiteSpace, ellipsis.textOverflow]).toEqual(['nowrap', 'ellipsis']);
        expect([clipped.whiteSpace, clipped.textOverflow]).toEqual(['nowrap', 'clip']);
        expect(wrapped.whiteSpace).not.toBe('nowrap');
    });

    test('Containers and text parts apply line limits, and nativeText can override them', () => {
        render(<>
            <c.FlexCol style={{ display: 'block', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                before <m.Span>inside</m.Span> after
            </c.FlexCol>
            <c.GroupBox title="Title" style={{ '& title': { whiteSpace: 'nowrap' } }}/>
            <e.Select label="Fluid" value={holdValue('oil')} list={['oil']}/>
            <m.Span style={{ whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} nativeText={{ numberOfLines: 0 }}>
                Native override
            </m.Span>
        </>);
        const paragraph = screen.getByText('inside').parentElement!;
        expect(paragraph.textContent).toBe('before inside after');
        const [title, value, overridden] = ['Title', 'oil', 'Native override'].map(getStyleOf);
        const paragraphStyle = getComputedStyle(paragraph);
        expect([paragraphStyle.whiteSpace, paragraphStyle.textOverflow]).toEqual(['nowrap', 'ellipsis']);
        expect([title.whiteSpace, title.textOverflow]).toEqual(['nowrap', 'clip']);
        expect([value.whiteSpace, value.textOverflow]).toEqual(['nowrap', 'ellipsis']);
        expect(overridden.whiteSpace).not.toBe('nowrap');
    });

    test('Regression_2026_12_13: nested text can reset an inherited italic style', () => {
        render(<m.Span style={{ fontStyle: 'italic' }}>Italic
            <m.Span style={{ fontStyle: 'normal' }}>Normal</m.Span>
        </m.Span>);
        expect(getComputedStyle(screen.getByText('Normal')).fontStyle).toBe('normal');
    });

    test('Regression_2026_12_17: a block flows text through inline fragments and arrays', () => {
        const { container } = render(<c.FlexCol style={{ display: 'block' }}>
            before <><m.Span>bold</m.Span></>{[<m.Span key="s">small</m.Span>]} after
        </c.FlexCol>);
        const paragraph = screen.getByText('bold').parentElement!;
        expect(screen.getByText('small').parentElement).toBe(paragraph);
        expect(paragraph.textContent).toBe('before boldsmall after');
        expect(container.firstElementChild!.children.length).toBe(1);
    });
});

describe('T93 React Native head: password boxes, progress bars, images and links', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    test('a password box has secureTextEntry until its button shows the text; alwaysHide has no button', () => {
        const password = holdValue('secret');
        render(<>
            <e.TextBox label="Password" value={password} isPassword/>
            <e.TextBox label="PIN" value={holdValue('1234')} isPassword="alwaysHide"/>
        </>);
        const input = screen.getByLabelText<HTMLInputElement>('Password');
        expect([input.type, screen.getByLabelText<HTMLInputElement>('PIN').type]).toEqual(['password', 'password']);
        fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
        expect([input.type, screen.getAllByRole('button').length]).toEqual(['text', 1]);
        fireEvent.change(input, { target: { value: 'secret2' } });
        expect(password.get()).toBe('secret2');
    });

    test('ProgressBar is a progressbar whose part fill is as wide as the part done', () => {
        render(<m.ProgressBar value={30} max={40} aria-label="Upload"/>);
        const bar = screen.getByRole('progressbar', { name: 'Upload' });
        expect(['aria-valuenow', 'aria-valuemin', 'aria-valuemax'].map(name => bar.getAttribute(name)))
            .toEqual(['30', '0', '40']);
        expect((bar.firstElementChild as HTMLElement).style.width).toBe('75%');
    });

    test('Image shows its URL, named by its alt text', () => {
        render(<m.Image src="https://loyc.net/tank.png" alt="A tank" style={{ width: 40, height: 40 }}/>);
        expect(screen.getByRole('img', { name: 'A tank' })).toBeTruthy();
    });

    test('Regression_2026_12_14: Image preserves an explicit accessible name', () => {
        render(<m.Image src="tank.png" alt="A tank" aria-label="Tank seven"/>);
        expect(screen.getByRole('img', { name: 'Tank seven' })).toBeTruthy();
    });

    test('Link opens its URL after a click, unless a click handler prevents that', async () => {
        const openURL = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
        render(<c.FlexCol>
            <m.Link href="https://loyc.net/">Home</m.Link>
            <c.FlexRow onClick={e => e.preventDefault()}>
                <m.Link href="https://loyc.net/no">Prevented</m.Link>
            </c.FlexRow>
        </c.FlexCol>);
        for (const name of ['Home', 'Prevented'])
            await act(async () => fireEvent.click(screen.getByRole('link', { name })));
        expect(openURL.mock.calls).toEqual([['https://loyc.net/']]);
    });
});

function getStyleOf(text: string): CSSStyleDeclaration {
    return getComputedStyle(screen.getByText(text));
}

describe('T107 React Native head: useClipboard', () => {
    test('does nothing until the app gives a clipboard module, then uses it, in either shape', async () => {
        initUi({ heads: nativeHead });
        const clipboard = useClipboard(); // Uses no React hooks in this head
        clipboard.writeText('lost');
        expect(await clipboard.readText()).toBeUndefined();
        let text = '';
        setClipboardModule({ setString: value => text = value, getString: async () => text });
        clipboard.writeText('community');
        expect(await clipboard.readText()).toBe('community');
        setClipboardModule({ setStringAsync: async value => text = value, getStringAsync: async () => text });
        clipboard.writeText('expo');
        expect(await clipboard.readText()).toBe('expo');

        const png = new Blob(['PNG'], { type: 'image/png' }), setImage = vi.fn();
        expect(await copyBlobToClipboard(png)).toBe(false);
        setClipboardModule({ setString() {}, getString: async () => '', setImage });
        expect([await copyBlobToClipboard(png), await copyBlobToClipboard(new Blob(['x']))]).toEqual([true, false]);
        expect(setImage.mock.calls).toEqual([[btoa('PNG')]]);
    });
});
