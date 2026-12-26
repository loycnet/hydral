import { act, renderHook } from '@testing-library/react';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import type { ButtonProps, IconProps } from '../contracts/contracts.js';
import { Visibility, VisibilityOff } from '../contracts/icons.js';
import { usePasswordReveal } from './password.js';

describe('T91 usePasswordReveal', () => {
    test('hides the text of a password until its button reveals it; the button follows atEnd', () => {
        const { result } = renderHook(() => usePasswordReveal({ isPassword: true, atEnd: 'kg' }));
        expect(result.current.isHidden).toBe(true);
        expect(getButtonProps(result.current.atEnd)).toMatchObject({ class: 'reveal', 'aria-label': 'Show password' });
        act(() => (getButtonProps(result.current.atEnd).onClick as () => void)());
        expect(result.current.isHidden).toBe(false);
        expect(getButtonProps(result.current.atEnd)).toMatchObject({ 'aria-label': 'Hide password' });
    });

    test('draws an eye on the button, crossed out while the text shows', () => {
        const { result } = renderHook(() => usePasswordReveal({ isPassword: true, atEnd: undefined }));
        expect(getFaceIcon(result.current.atEnd)).toBe(Visibility);
        act(() => (getButtonProps(result.current.atEnd).onClick as () => void)());
        expect(getFaceIcon(result.current.atEnd)).toBe(VisibilityOff);
    });

    test('alwaysHide hides the text without a button; without isPassword, atEnd stays as it was', () => {
        const alwaysHidden = renderHook(() => usePasswordReveal({ isPassword: 'alwaysHide', atEnd: 'kg' })).result;
        expect(alwaysHidden.current).toEqual({ isHidden: true, atEnd: 'kg' });
        const plain = renderHook(() => usePasswordReveal({ atEnd: undefined })).result;
        expect(plain.current).toEqual({ isHidden: false, atEnd: undefined });
    });
});

/** Gets the props of the reveal button, the last child of the Fragment that `atEnd` is. */
function getButtonProps(atEnd: ReactNode): ButtonProps {
    const fragment = atEnd as ReactElement<{ children: ReactNode[] }>;
    const button = fragment.props.children[1];
    if (!isValidElement<ButtonProps>(button))
        throw new Error('atEnd has no button');
    return button.props;
}

/** Gets the icon of the `m.Icon` on the reveal button. */
function getFaceIcon(atEnd: ReactNode) {
    return (getButtonProps(atEnd).children as ReactElement<IconProps>).props.icon;
}
