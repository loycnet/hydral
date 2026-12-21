import { useState, type ReactNode } from 'react';

import { t } from '../translation.js';
import type { FieldProps, TextBoxOwnProps } from './contracts.js';
import { m, s } from './registry.js';

/** What `usePasswordReveal` gives a TextBox. */
export interface PasswordReveal {
    /** Whether the box hides its text as a password: `isPassword` is set, and the user has not
     *  revealed the text. */
    isHidden: boolean;
    /** The Field's `atEnd`: `p.atEnd`, followed (when `isPassword` is true) by an `m.Button` with
     *  the class `reveal` that shows or hides the text. Its accessible name is "Show password" or
     *  "Hide password" (translated). */
    atEnd: ReactNode;
}

/** Hides a TextBox's text while `p.isPassword` is set and, if it is true, makes the button that
 *  reveals the text. `drawFace(isHidden)` draws the button's face: by default an eye (`drawEye`),
 *  crossed out while the text is shown; a head that cannot draw an `m.Svg` passes text. */
export function usePasswordReveal(p: Pick<TextBoxOwnProps, 'isPassword'> & Pick<FieldProps, 'atEnd'>
                                     & { disabled?: boolean },
                                  drawFace: (isHidden: boolean) => ReactNode = drawEye): PasswordReveal {
    const [isRevealed, setRevealed] = useState(false);
    const canReveal = p.isPassword === true;
    const isHidden = !!p.isPassword && !(canReveal && isRevealed);
    const button = canReveal &&
        <m.Button class="reveal" aria-label={isHidden ? t('Show password') : t('Hide password')} disabled={p.disabled}
                  onClick={() => setRevealed(!isRevealed)}>
            {drawFace(isHidden)}
        </m.Button>;
    return { isHidden, atEnd: button ? <>{p.atEnd}{button}</> : p.atEnd };
}

/** Draws an eye, 18px square, in `m.Svg` (hidden from screen readers), crossed out unless
 *  `isOpen`. Its color is the `color` of the text around it. */
export function drawEye(isOpen: boolean): ReactNode {
    return (
        <m.Svg viewBox="0 0 24 24" width={18} height={18} aria-hidden>
            <s.Path d={isOpen ? eyePath : crossedEyePath} fill="currentColor"/>
        </m.Svg>
    );
}

// Material Design's icons "visibility" and "visibility_off" (Apache License 2.0)
const eyePath = 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 '
    + '17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3'
    + '-1.34-3-3-3z';
const crossedEyePath = 'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75'
    + '-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 '
    + '8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 '
    + '9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53'
    + '-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z';
