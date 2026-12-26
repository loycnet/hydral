import type { ReactNode } from 'react';

import { t } from '../../language/translation.js';
import type { NumberEditorProps } from '../contracts/contracts.js';
import type { FieldLogic, NumberEditLogic } from './editing.js';
import { m } from '../framework/registry.js';

/** What `getClearing` gives a Slider or a Stepper. */
export interface ClearingLogic {
    /** A button (`m.Button` with the classes `reveal` and `clear`) to show after the value, or
     *  false if the user cannot clear it. It is disabled while the value is `blank`, when style
     *  sheets hide it but leave its room, so that the widgets beside it stay put. It is not
     *  focusable, since `onKeyDown` does the same with the keyboard. */
    button: ReactNode;
    /** Clears the value on Delete or Backspace. For the element that has the focus. */
    onKeyDown(e: { key: string; preventDefault(): void }): void;
}

/** Lets the user clear a number editor that has no text to erase, which stores `p.blank`, if the
 *  caller gave it. */
export function getClearing<T extends number | undefined>(
    p: NumberEditorProps<T>, editing: NumberEditLogic<T>, field: FieldLogic): ClearingLogic {
    const canClear = 'blank' in p && field.editable, isBlank = editing.getShownValue() === p.blank;
    const clear = () => editing.store(p.blank as T);
    return {
        button: canClear &&
            <m.Button class="reveal clear" focusable={false} pointerTarget={!isBlank} aria-label={t('Clear')}
                      aria-hidden={isBlank} disabled={isBlank} onClick={clear}>×</m.Button>,
        onKeyDown(e) {
            if (canClear && (e.key === 'Delete' || e.key === 'Backspace')) {
                e.preventDefault();
                if (!isBlank)
                    clear();
            }
        },
    };
}
