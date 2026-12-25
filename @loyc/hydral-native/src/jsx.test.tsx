/** @jsxImportSource @loyc/hydral/jsx */
/// <reference lib="dom" />
import { addStyleRewrites } from '@loyc/hydral/css';
import { addTagConversions, type KeyedProps } from '@loyc/hydral/jsx';
import { initUi, m, type ButtonProps } from '@loyc/hydral/react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { nativeHead } from './head.js';

declare module '@loyc/hydral/jsx' {
    namespace JSX {
        interface IntrinsicElements { button: KeyedProps<ButtonProps & { type?: string }> }
    }
}
declare module '@loyc/hydral/css' {
    interface ExtraStyleProps { background?: string }
}

describe('T75 React Native head: HTML-like JSX (@loyc/hydral/jsx)', () => {
    beforeAll(() => initUi({ heads: nativeHead }));
    afterEach(cleanup);

    test('tags become widgets: a paragraph is one Text, <br/> a line break, <b> bold', () => {
        const error = vi.spyOn(console, 'error');
        render(<div>
            <h2>Title</h2>
            <p>Some <b>bold</b><br/>text</p>
        </div>);
        expect(screen.getByRole('heading', { name: 'Title' })).toBeTruthy();
        expect(screen.getByText('bold').parentElement!.textContent).toBe('Some bold\ntext');
        expect(getComputedStyle(screen.getByText('bold')).fontWeight).toBe('700');
        const paragraph = getComputedStyle(screen.getByText('bold').parentElement!.parentElement!);
        expect([paragraph.marginTop, paragraph.marginBottom]).toEqual(['16px', '16px']);
        expect(error).not.toHaveBeenCalled();
    });

    test('a table becomes a Grid, with a bold header cell', () => {
        render(<table columns="1fr 1fr"><tr><th>Tank</th><td>Level</td></tr></table>);
        expect(getComputedStyle(screen.getByText('Tank')).fontWeight).toBe('700');
        expect(screen.getByText('Level')).toBeTruthy();
    });

    test('T82: apps can add tags and CSS, even after widgets have rendered', () => {
        const show = () => render(<div id="box" style={{ background: '#ff0000' }}><button type="submit">Go</button></div>);
        addTagConversions({ button: () => m.Button });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const getBackground = () => getComputedStyle(document.getElementById('box')!).backgroundColor;
        show();
        expect(getBackground()).toBe('rgba(0, 0, 0, 0)');
        cleanup();
        addStyleRewrites({ background: value => ({ backgroundColor: value }) });
        show();
        expect(getBackground()).toBe('rgb(255, 0, 0)');
        expect(screen.getByRole('button', { name: 'Go' })).toBeTruthy();
        warn.mockRestore();
    });
});
