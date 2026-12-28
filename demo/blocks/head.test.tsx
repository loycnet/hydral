import { holdValue } from '@loyc/hydral';
import { c, e, initUi, m } from '@loyc/hydral/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FormEvent } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { makeDomDriver } from '../../test-kit/domDriver.js';
import { describeHeadConformance } from '../../test-kit/headConformance.js';
import { describeSharedBehavior } from '../../test-kit/sharedBehavior.js';
import { blocksHead } from './head.js';

describeSharedBehavior(blocksHead, { ...makeDomDriver('html'), arrangesSlider: true });
describeHeadConformance('Blocks head', blocksHead);

describe('T110 the look of the blocks', () => {
    beforeAll(() => initUi({ heads: blocksHead }));
    afterEach(cleanup);

    test('a Slider is filled up to its value, and its text is on the bigger side', () => {
        const heads = holdValue(3);
        const { container, rerender } = render(<e.Slider label="Heads" value={heads} min={0} max={10}/>);
        const getBlock = () => container.querySelector<HTMLElement>('.blocks-slider')!;
        expect(getBlock().style.getPropertyValue('--filled')).toBe('30%');
        expect(getBlock().className).not.toContain('filled');
        expect(getBlock().textContent).toBe('Heads3');

        fireEvent.change(screen.getByRole('slider', { name: 'Heads' }), { target: { value: '6' } });
        rerender(<e.Slider label="Heads" value={heads} min={0} max={10}/>);
        expect(getBlock().style.getPropertyValue('--filled')).toBe('60%');
        expect(getBlock().className).toContain('filled');
    });

    test('a Slider leaves its label to the frame if the label belongs outside the block', () => {
        const { container } = render(
            <e.Slider label="Heads" value={holdValue(3)} min={0} max={10} labelPlacement="top"/>);
        expect(container.querySelector('.blocks-slider')!.textContent).toBe('3');
        expect(screen.getByText('Heads').tagName).toBe('LABEL');
    });

    test('a Slider with a `render` of its own has a visible label, in the border as other fields do', () => {
        const { container } = render(
            <e.Slider label="Heads" value={holdValue(3)} render={({ input, value }) => <>{value}{input}</>}/>);
        expect(container.querySelector('.blocks-slider')).toBeNull();
        expect(container.querySelector('.h-Slider')!.getAttribute('data-state')).toContain('label-border');
    });

    test('a TextBox wraps its text, but keeps it one line, and Enter still submits a form', () => {
        const name = holdValue('Hydra'), onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
        render(<form onSubmit={onSubmit}><e.TextBox label="Name" value={name}/></form>);
        const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Name' });
        expect(box.tagName).toBe('TEXTAREA');
        fireEvent.change(box, { target: { value: 'Hydra\r\nof Lerna' } });
        expect(name.get()).toBe('Hydra of Lerna');
        expect(fireEvent.keyDown(box, { key: 'Enter' })).toBe(false); // so no line break
        expect(onSubmit).toHaveBeenCalledTimes(1);
        // An input method uses Enter to confirm a Japanese or Chinese word
        fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    test('only the head\'s own widgets have the class that its style sheet applies to', () => {
        render(<c.FlexCol className="col">
            <e.CheckBox label="Fire" value={holdValue(true)}/>
            <m.Button>Cut</m.Button>
        </c.FlexCol>);
        expect(document.querySelector('.h-CheckBox')!.className).toContain('blocks');
        expect(screen.getByRole('button', { name: 'Cut' }).className).toContain('blocks');
        expect(document.querySelector('.col')!.className).not.toContain('blocks');
    });
});
