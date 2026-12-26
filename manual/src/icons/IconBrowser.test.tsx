import { act, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { MountDemo } from '../../heads/demoHost';
import { iconPackages, readIcons } from '../../scripts/readIcons';
import { headNames } from '../heads';
import { makeSharedState } from '../sharedState';
import { iconPageCode } from './iconPageCode';
import type { IconState } from './iconState';

const heads = import.meta.glob<{ mountDemo: MountDemo }>('../../heads/*.tsx');
const [popularIcons, moreIcons] = iconPackages.map(readIcons);

afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

test.each(headNames)('shows icons in the %s head', async head => {
    const { element, state, demo } = await showBrowser(head);
    const text = () => element.textContent!.replaceAll('\u00a0', ' ');
    await vi.waitFor(() => expect(text()).toContain('1,000 icons'), 5000);
    expect(text()).toContain('CheckCircle');
    await act(async () => state.set('search', '3d rotation'));
    await vi.waitFor(() => expect(text()).toContain('Icon3d'));
    await act(async () => state.set('includeMore', false));
    await vi.waitFor(() => expect(text()).toContain('0 icons'));
    demo.unmount();
}, 30_000);

test('searches as the user types, renders only the rows in view, and shows the icon clicked', async () => {
    const { element, state, demo } = await showBrowser('html');
    const view = within(element);
    await view.findByText('1,000 icons');
    const getButtons = () => element.querySelectorAll('button[aria-pressed]');
    expect(getButtons().length).toBeLessThan(150);
    await act(async () => fireEvent.change(view.getByPlaceholderText(/^Search icons/), { target: { value: 'trash' } }));
    expect(state.get().search).toBe('trash');
    await act(async () => fireEvent.click(view.getByRole('button', { name: 'Delete' })));
    view.getByText("import Delete from '@loyc/hydral-icons/Delete';");
    // In the grid and in the details
    expect(view.getAllByTitle(/^Delete Synonyms: .*\btrash\b/)).toHaveLength(2);
    expect(element.textContent).toMatch(/Terminal quality: [1-4]/);
    // An icon of the extended package stays selected, though it is not in the grid without a search
    await act(async () => state.set('selected', 'Icon3dRotation'));
    view.getByText("import Icon3dRotation from '@loyc/hydral-icons-more/Icon3dRotation';");
    await act(async () => state.set('search', ''));
    view.getByText('1,000 icons');
    demo.unmount();
}, 30_000);

test.each(['html', 'native'])('Regression_2026_12_CopyImport: copies the import in the %s head', async head => {
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: navigator.userAgent });
    const { element, demo } = await showBrowser(head);
    const view = within(element);
    await act(async () => fireEvent.click(await view.findByRole('button', { name: 'Copy import' })));
    expect(writeText).toHaveBeenCalledWith("import CheckCircle from '@loyc/hydral-icons/CheckCircle';");
    demo.unmount();
}, 30_000);

async function showBrowser(head: string) {
    vi.resetModules(); // gives the head its own copy of @loyc/hydral, as its bundle has
    const { mountDemo } = await heads[`../../heads/${head}.tsx`]();
    const state = makeSharedState<IconState>({
        search: '', includeMore: true, selected: 'CheckCircle', popularIcons, moreIcons,
    });
    const element = document.body.appendChild(document.createElement('div'));
    const demo = mountDemo(element, message => {
        if (message)
            throw new Error(message);
    }, state);
    await act(() => demo.show(iconPageCode, 'Icons', { isDark: false }));
    return { element, state, demo };
}
