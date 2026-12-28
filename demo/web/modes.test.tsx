import { act, fireEvent, screen } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';

import { closeDemo, showMode } from './modes.js';

afterEach(() => void vi.restoreAllMocks());

test('switching to another head keeps the state', async () => {
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(() => showMode(root, 'HTML'));
    const getName = () => screen.getAllByLabelText<HTMLInputElement>('Name')[0];
    fireEvent.change(getName(), { target: { value: 'Tank 99' } });
    for (const [mode, selector] of [['MUI', '.MuiInputBase-root'], ['3D', '.h-3d-stage'],
                                    ['React Native', '[role=slider]:not(input)'],
                                    ['Custom', '.blocks-slider'], ['HTML', '.page']]) {
        await act(async () => fireEvent.click(screen.getByRole('radio', { name: mode })));
        await vi.waitFor(() => expect(document.querySelector(selector)).toBeTruthy(), 10_000);
        expect(getName().value).toBe('Tank 99');
        // Only the custom head's theme gives the form two columns
        const form = document.querySelector('.tank-form');
        expect(!!form && getComputedStyle(form).display === 'grid').toBe(mode === 'Custom');
    }
    expect(document.querySelector('.MuiInputBase-root, .h-3d-stage')).toBeNull();
    // Last, since its Head control is text, which is hard to click. jsdom has no layout, so its
    // window needs a height to have room for the form.
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1000);
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'Terminal' })));
    await vi.waitFor(() => expect(document.querySelector('.terminal-page')!.textContent).toContain('Tank 99'), 10_000);
    act(() => closeDemo(root));
    expect(document.querySelector('.terminal-page')).toBeNull();
}, 60_000);
