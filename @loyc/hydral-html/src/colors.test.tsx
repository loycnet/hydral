import '@loyc/hydral/react/colorSelect';

import { convertHslaToColor, formatColorCode, holdValue, type Holder } from '@loyc/hydral';
import { colorCodec, e, initUi } from '@loyc/hydral/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { logEdits } from '../../../test-kit/editLog.js';
import { focusSettles } from '../../../test-kit/headConformance.js';
import { htmlHead } from './head.js';

// The plain color editors (imported above, as an app would) in the HTML head. The drawings' screen
// matrix is the identity, so client coordinates are viewBox coordinates.

describe('T100 HTML head: plain color editors', () => {
    beforeAll(() => {
        initUi({ heads: htmlHead, language: 'en-US' });
        Object.assign(SVGElement.prototype, { setPointerCapture: vi.fn(), getScreenCTM: () => identity });
    });
    afterEach(cleanup);
    afterAll(() => {
        Reflect.deleteProperty(SVGElement.prototype, 'setPointerCapture');
        Reflect.deleteProperty(SVGElement.prototype, 'getScreenCTM');
    });

    test('colorCodec reads # codes and numbers, and writes the type it read, or a # code', () => {
        expect(['#f80', 0xff8800, '#ff880080', 'red', undefined, -1].map(colorCodec.decode))
            .toEqual([0xff8800, 0xff8800, 0x7fff8800, undefined, undefined, 0xffffffff]);
        expect([colorCodec.encode(0x00ff00, 0xff0000), colorCodec.encode(0x00ff00, '#f00'),
                colorCodec.encode(0x7f00ff00, undefined)]).toEqual([0x00ff00, '#00ff00', '#00ff0080']);
    });

    test('the text box stores a typed code as the type that the holder held', () => {
        const text = holdValue('#ff0000'), number = holdValue(0xff0000);
        const blank = holdValue<string | number | undefined>(undefined);
        render(<>
            <e.ColorSelect label="Text" value={text}/>
            <e.ColorSelect label="Number" value={number}/>
            <e.ColorSelect label="Blank" value={blank} noneLabel="None"/>
        </>);
        expect(['Text', 'Number', 'Blank'].map(getText)).toEqual(['#ff0000', '#ff0000', '']);
        for (const label of ['Text', 'Number', 'Blank'])
            type(label, '#0F0');
        expect([text.get(), number.get(), blank.get()]).toEqual(['#00ff00', 0x00ff00, '#00ff00']);
        fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'green' } });
        fireEvent.change(screen.getByLabelText('Number'), { target: { value: '#00ff0080' } });
        expect([text.get(), number.get(), screen.getAllByText('Please enter a color like #ff8000')])
            .toEqual(['#00ff00', 0x00ff00, [expect.anything(), expect.anything()]]);
        type('Blank', '');
        expect(blank.get()).toBeUndefined();
    });

    test('a preset button stores its color as the holder\'s type; arrow keys choose others', async () => {
        const { log, ...edits } = logEdits(0x969696);
        render(<e.ColorChoice label="Color" {...edits}/>);
        const chosen = screen.getByRole('radio', { checked: true });
        expect([chosen.getAttribute('aria-label'), chosen.textContent]).toEqual(['#969696', '✓']);
        fireEvent.click(screen.getByRole('radio', { name: '#ffff00' }));
        fireEvent.keyDown(screen.getByRole('radio', { name: '#ffff00' }), { key: 'ArrowDown' });
        expect(log).toEqual([[0xffff00, true], ['set', 0xffff00], [0x00ff80, true], ['set', 0x00ff80]]);
        await focusSettles;
        expect(document.activeElement?.getAttribute('aria-label')).toBe('#00ff80');
    });

    test('named presets cannot write strings into number holders or bypass a codec', () => {
        const number = holdValue(0xff0000), blank = holdValue<number | undefined>(undefined);
        render(<>
            <e.ColorChoice value={number} presets={[['red', '#123456']]}/>
            <e.ColorChoice value={blank} presets={[['red', '#abcdef']]}
                           codec={{ decode: color => color, encode: color => color }}/>
        </>);
        expect(screen.queryByRole('radio', { name: 'red' })).toBeNull();
        fireEvent.click(screen.getByRole('radio', { name: '#123456' }));
        fireEvent.click(screen.getByRole('radio', { name: '#abcdef' }));
        expect([number.get(), blank.get()]).toEqual([0x123456, 0xabcdef]);
    });

    test('dragging the wheel previews colors, and releasing stores the last; Escape cancels a drag', () => {
        const { log, ...edits } = logEdits('#ff0000');
        render(<e.ColorWheel label="Wheel" {...edits}/>);
        const wheel = screen.getByRole('slider', { name: 'Wheel' });
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 152, clientY: 80 });
        fireEvent.pointerMove(wheel, { pointerId: 1, clientX: 80, clientY: 116 });
        fireEvent.pointerUp(wheel, { pointerId: 1 });
        expect(log.splice(0)).toEqual([['#80ff00', false], ['#40bfbf', false], ['#40bfbf', true], ['set', '#40bfbf']]);
        expect(wheel.getAttribute('aria-valuetext')).toBe('180°, 50%');
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 152, clientY: 80 });
        fireEvent.keyDown(wheel, { key: 'Escape' });
        fireEvent.pointerUp(wheel, { pointerId: 1 });
        expect([log, edits.value.get()]).toEqual([[['#80ff00', false], ['#40bfbf', false]], '#40bfbf']);
    });

    test('closing a popup during a drag cancels the preview', () => {
        const { log, ...edits } = logEdits('#ff0000');
        render(<e.ColorSelect label="Color" {...edits}/>);
        const picker = screen.getByRole('button', { name: 'Choose a color' });
        fireEvent.click(picker);
        const wheel = screen.getByRole('slider', { name: 'Hue and saturation' });
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 152, clientY: 80 });
        fireEvent.click(picker);
        expect(log).toEqual([['#80ff00', false], ['#ff0000', false]]);
    });

    test('another pointer cannot move or end a drag', () => {
        const { log, ...edits } = logEdits('#ff0000');
        render(<e.ColorWheel label="Wheel" {...edits}/>);
        const wheel = screen.getByRole('slider', { name: 'Wheel' });
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 152, clientY: 80 });
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 2, clientX: 80, clientY: 152 });
        fireEvent.pointerMove(wheel, { pointerId: 2, clientX: 80, clientY: 8 });
        fireEvent.pointerCancel(wheel, { pointerId: 2 });
        fireEvent.pointerUp(wheel, { pointerId: 2 });
        expect([edits.value.get(), log]).toEqual(['#ff0000', [['#80ff00', false]]]);
        fireEvent.pointerUp(wheel, { pointerId: 1 });
        expect(log).toEqual([['#80ff00', false], ['#80ff00', true], ['set', '#80ff00']]);
    });

    test('without preview, a drag stores each color, and Escape restores the color it started from', () => {
        const color = holdValue(0xff0000);
        render(<e.ColorWheel label="Wheel" value={color}/>);
        const wheel = screen.getByRole('slider', { name: 'Wheel' });
        fireEvent.pointerDown(wheel, { button: 0, pointerId: 1, clientX: 152, clientY: 80 });
        expect(color.get()).toBe(0x80ff00);
        fireEvent.keyDown(wheel, { key: 'Escape' });
        expect(color.get()).toBe(0xff0000);
    });

    test('arrow keys change the wheel\'s hue and saturation, and a bar\'s channel, one step per press', () => {
        const { log, ...edits } = logEdits('#ff0000');
        render(<><e.ColorWheel label="Wheel" {...edits}/><e.ColorBar label="Light" channel="lightness" {...edits}/></>);
        const wheel = screen.getByRole('slider', { name: 'Wheel' });
        fireEvent.keyDown(wheel, { key: 'ArrowRight' });
        fireEvent.keyDown(wheel, { key: 'ArrowDown' });
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Light' }), { key: 'End' });
        expect(log).toEqual([[hsl(5, 1, 0.5), true], ['set', hsl(5, 1, 0.5)], [hsl(5, 0.95, 0.5), true],
                             ['set', hsl(5, 0.95, 0.5)], ['#ffffff', true], ['set', '#ffffff']]);
    });

    test('dragging a bar sets its channel at the pointer; the bar names itself after its channel', () => {
        const color = holdValue('#ff0000');
        render(<e.ColorBar channel="lightness" value={color}/>);
        const bar = screen.getByRole('slider', { name: 'Lightness' });
        fireEvent.pointerDown(bar, { button: 0, pointerId: 1, clientX: 4 + 152 / 4, clientY: 10 });
        fireEvent.pointerUp(bar, { pointerId: 1 });
        expect([color.get(), bar.getAttribute('aria-valuenow')]).toEqual([hsl(0, 1, 0.25), '25']);
    });

    test('with a none option, a CheckBox stores noneValue, and unchecking it stores noneColor', () => {
        const color: Holder<string | undefined> = holdValue(undefined);
        render(<e.ColorChoice label="Fill" value={color} noneLabel="Automatic" noneColor="#00f"/>);
        const none = screen.getByLabelText<HTMLInputElement>('Automatic');
        const wheel = screen.getByRole('slider', { name: 'Hue and saturation' });
        expect([none.checked, wheel.getAttribute('aria-valuetext'),
                screen.getByLabelText<HTMLInputElement>('Color code').placeholder])
            .toEqual([true, '240°, 100%', 'Automatic']);
        fireEvent.click(none);
        expect([color.get(), none.checked]).toEqual(['#0000ff', false]);
        fireEvent.click(none);
        expect([color.get(), none.checked]).toEqual([undefined, true]);
    });

    test('unchecking a named noneColor stores it as a string, with preview before set', () => {
        const { log, ...edits } = logEdits<string | undefined>(undefined);
        render(<e.ColorChoice {...edits} noneLabel="Automatic" noneColor="red"/>);
        fireEvent.click(screen.getByLabelText('Automatic'));
        fireEvent.click(screen.getByLabelText('Automatic'));
        expect(log).toEqual([['red', true], ['set', 'red'], [undefined, true], ['set', undefined]]);
    });

    test('a ColorSelect shows a sample of its color, and opens a ColorChoice whose presets store colors', () => {
        const color = holdValue<string>('#ff0000');
        const { container } = render(<e.ColorSelect label="Line" value={color} presets={[['#123456', 'red']]}/>);
        const sample = () => container.querySelector<HTMLElement>('.h-start .h-Div')!.style.backgroundColor;
        expect(sample()).toBe('rgb(255, 0, 0)');
        fireEvent.click(screen.getByRole('button', { name: 'Choose a color' }));
        fireEvent.click(screen.getByRole('radio', { name: 'red' }));
        expect([color.get(), getText('Line'), sample()]).toEqual(['red', 'red', 'red']);
        fireEvent.click(screen.getByRole('radio', { name: '#123456' }));
        expect([color.get(), getText('Line'), sample()]).toEqual(['#123456', '#123456', 'rgb(18, 52, 86)']);
    });
});

/** Like the SVGMatrix that browsers return, it has no `transformPoint` (Bug_2026_12_A: without it,
 *  pressing a ColorBar or ColorWheel threw an error in browsers). */
const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse: () => identity };

/** Gets the # code of an opaque color in HSL. */
function hsl(h: number, s: number, l: number): string {
    return formatColorCode(convertHslaToColor({ h, s, l, a: 1 }));
}

function getText(label: string): string {
    return screen.getByLabelText<HTMLInputElement>(label).value;
}

/** Types `text` in the box labeled `label`, and leaves the box. */
function type(label: string, text: string): void {
    const input = screen.getByLabelText(label);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
}
