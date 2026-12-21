import { act, renderHook } from '@testing-library/react';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import type { FullButtonProps } from './contracts.js';
import { usePasswordReveal } from './password.js';

describe('T91 usePasswordReveal', () => {
    test('hides the text of a password until its button reveals it; the button follows atEnd', () => {
        const { result } = renderHook(() => usePasswordReveal({ isPassword: true, atEnd: 'kg' }, face));
        expect(result.current.isHidden).toBe(true);
        expect(getButtonProps(result.current.atEnd)).toMatchObject({
            class: 'reveal', 'aria-label': 'Show password', children: 'hidden',
        });
        act(() => (getButtonProps(result.current.atEnd).onClick as () => void)());
        expect(result.current.isHidden).toBe(false);
        expect(getButtonProps(result.current.atEnd))
            .toMatchObject({ 'aria-label': 'Hide password', children: 'shown' });
    });

    test('alwaysHide hides the text without a button; without isPassword, atEnd stays as it was', () => {
        const alwaysHidden = renderHook(() => usePasswordReveal({ isPassword: 'alwaysHide', atEnd: 'kg' })).result;
        expect(alwaysHidden.current).toEqual({ isHidden: true, atEnd: 'kg' });
        const plain = renderHook(() => usePasswordReveal({ atEnd: undefined })).result;
        expect(plain.current).toEqual({ isHidden: false, atEnd: undefined });
    });
});

function face(isHidden: boolean) {
    return isHidden ? 'hidden' : 'shown';
}

/** Gets the props of the reveal button, the last child of the Fragment that `atEnd` is. */
function getButtonProps(atEnd: ReactNode): FullButtonProps {
    const fragment = atEnd as ReactElement<{ children: ReactNode[] }>;
    const button = fragment.props.children[1];
    if (!isValidElement<FullButtonProps>(button))
        throw new Error('atEnd has no button');
    return button.props;
}
