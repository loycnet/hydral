import * as dom from '@testing-library/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Driver } from './driver.js';

/** Makes a driver of heads that render to jsdom, with react-native-web for the native head. */
export function makeDomDriver(kind: 'html' | 'native'): Driver {
    return {
        kind, dom,
        async render(element) { cleanup(); render(element); },
        text: () => document.body.textContent ?? '',
        input: label => screen.getByLabelText<HTMLInputElement>(label).value,
        async change(label, text) {
            const input = screen.getByLabelText(label);
            act(() => input.focus());
            fireEvent.change(input, { target: { value: text } });
        },
        async press(...keys) {
            for (const key of keys)
                fireEvent.keyDown(document.activeElement!, { key });
        },
        async click(text) { fireEvent.click(screen.getByText(text)); },
        cleanup,
    };
}
