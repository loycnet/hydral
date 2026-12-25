import { c, e, initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { render, screen } from '@testing-library/react';
import { Component, type ReactNode } from 'react';
import { expect, test, vi } from 'vitest';

import { htmlLazyHead } from './lazyHead.js';

vi.mock('./headWithoutTranslations.js', () => { throw new Error('Offline'); });

const { box } = simpleReactivityAdapter;

// Vitest itself fails if a rejection is unhandled
test('if the larger widgets fail to load, a form still works, and an error boundary catches the error', async () => {
    initUi({ heads: htmlLazyHead, reactivity: simpleReactivityAdapter });
    const { rerender } = render(<e.TextBox label="Name" value={box('Hydra')}/>);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Hydra');

    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    rerender(<ErrorBoundary><c.GroupBox title="Title">Text</c.GroupBox></ErrorBoundary>);
    expect(await screen.findByText('Failed')).toBeTruthy();
    logError.mockRestore();
});

class ErrorBoundary extends Component<{ children: ReactNode }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        return this.state.failed ? 'Failed' : this.props.children;
    }
}
