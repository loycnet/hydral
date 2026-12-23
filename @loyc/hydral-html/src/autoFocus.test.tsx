import { holdValue } from '@loyc/hydral';
import { e, initUi, m } from '@loyc/hydral/react';
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { focusSettles } from '../../../test-kit/headConformance.js';
import { htmlHead } from './index.js';

// `npm run test:compat` runs these with Preact, where the head itself focuses the controls.
describe('T101 HTML head: autoFocus', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(cleanup);

    const renderForm = () => <>
        <m.Button autoFocus>Go</m.Button>
        <e.TextBox label="Name" value={holdValue('')} autoFocus/>
        <e.TextBox label="Other" value={holdValue('')}/>
    </>;

    test('Regression_2026_12_22: the last control with autoFocus gets the focus, in StrictMode too', async () => {
        render(<StrictMode>{renderForm()}</StrictMode>);
        await focusSettles;
        expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    });

    test('Regression_2026_12_22: hydrating a page leaves the focus where the user put it', async () => {
        const html = render(renderForm()).container.innerHTML;
        cleanup();
        const container = document.body.appendChild(document.createElement('div'));
        // As in a server's HTML
        container.innerHTML = html.replace(/ autofocus=""/g, '').replace('<button', '<button autofocus=""');
        await focusSettles;
        screen.getByLabelText('Other').focus();
        render(renderForm(), { container, hydrate: true });
        await focusSettles;
        expect(document.activeElement).toBe(screen.getByLabelText('Other'));
    });

    test('Regression_2026_12_22: an option that arrives later gets the focus', async () => {
        const days = holdValue<string[]>([]);
        const { rerender } = render(<e.CheckBoxGroup label="Days" value={days} options={[]} autoFocus/>);
        rerender(<e.CheckBoxGroup label="Days" value={days} options={['Monday', 'Tuesday']} autoFocus/>);
        await focusSettles;
        expect(document.activeElement).toBe(screen.getByLabelText('Monday'));
    });
});
