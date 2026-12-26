import { act, fireEvent, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { mountDemo } from '../../heads/html';
import { editorLook, pickerCode } from './EditorLookPicker';

vi.mock('./HeadDemo', () => ({ HeadDemo: () => null })); // needs Docusaurus

test('the picker is a Hydral form that shows and changes the look of the editors on the page', async () => {
    const element = document.body.appendChild(document.createElement('div'));
    const onError = vi.fn(), demo = mountDemo(element, onError, editorLook), view = within(element);
    await act(() => demo.show(pickerCode, 'Picker', { isDark: false }));
    const isDefault = () => view.getByRole('radio', { name: 'Default' }).getAttribute('aria-checked');
    expect(isDefault()).toBe('true');
    await act(async () => fireEvent.click(view.getByRole('radio', { name: 'Top' })));
    expect(isDefault()).toBe('false');
    for (const label of ['Show tooltips as InfoTips', 'Read-only'])
        await act(async () => fireEvent.click(view.getByLabelText(label)));
    expect(editorLook.get()).toEqual({ labelPlacement: 'top', tooltipMode: 'title', readOnly: true });
    await act(async () => fireEvent.click(view.getByRole('radio', { name: 'Default' })));
    expect(editorLook.get().labelPlacement).toBeUndefined();
    expect(onError).not.toHaveBeenCalledWith(expect.any(String));
    demo.unmount();
});
