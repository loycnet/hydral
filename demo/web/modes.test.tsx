import { act, fireEvent, screen } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';

import { showMode } from './modes.js';

test('switching to another head keeps the state', async () => {
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(() => showMode(root, 'HTML'));
    const getName = () => screen.getAllByLabelText<HTMLInputElement>('Name')[0];
    fireEvent.change(getName(), { target: { value: 'Tank 99' } });
    for (const [mode, selector] of [['MUI', '.MuiInputBase-root'], ['3D', '.h-3d-stage'], ['HTML', '.page']]) {
        await act(async () => fireEvent.click(screen.getByRole('radio', { name: mode })));
        await vi.waitFor(() => expect(document.querySelector(selector)).toBeTruthy(), 10_000);
        expect(getName().value).toBe('Tank 99');
    }
    expect(document.querySelector('.MuiInputBase-root, .h-3d-stage')).toBeNull();
    act(() => root.unmount());
}, 30_000);
