/** @jsxImportSource @holders/core/jsx */
/// <reference lib="dom" />
import { initUi } from '@holders/core/react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { nativeHead } from './head.js';

describe('T75 React Native head: HTML-like JSX (@holders/core/jsx)', () => {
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
});
