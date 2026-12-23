import { useState, type ReactNode } from 'react';

import { t } from '../translation.js';
import type { FieldProps, TextBoxOwnProps } from './contracts.js';
import { Visibility, VisibilityOff } from './icons.js';
import { m } from './registry.js';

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
 *  reveals the text, whose face is an `m.Icon`: an eye (Material's "visibility"), crossed out
 *  while the text is shown ("visibility_off"). */
export function usePasswordReveal(p: Pick<TextBoxOwnProps, 'isPassword'> & Pick<FieldProps, 'atEnd'>
                                     & { disabled?: boolean }): PasswordReveal {
    const [isRevealed, setRevealed] = useState(false);
    const canReveal = p.isPassword === true;
    const isHidden = !!p.isPassword && !(canReveal && isRevealed);
    const button = canReveal &&
        <m.Button class="reveal" aria-label={isHidden ? t('Show password') : t('Hide password')} disabled={p.disabled}
                  onClick={() => setRevealed(!isRevealed)}>
            <m.Icon icon={isHidden ? Visibility : VisibilityOff}/>
        </m.Button>;
    return { isHidden, atEnd: button ? <>{p.atEnd}{button}</> : p.atEnd };
}
