import type { ReactNode } from 'react';

import { formatColorCode } from '../colors.js';
import { t } from '../translation.js';
import { ColorTextBox, useRefreshingHolder } from './colorChoice.js';
import { colorCodec } from './colorEditing.js';
import type { Codec, ColorChoiceProps, ColorSelectProps, HeldColor } from './contracts.js';
import { PickerButton } from './dateEditing.js';
import { useEditorAction } from './editing.js';
import { reactive } from './reactivity.js';
import { c, e, setRegistryDefaults } from './registry.js';

// `import '@loyc/hydra/react/colorSelect'` makes `e.ColorSelect` a text box made of other widgets
// (a "plain" widget), unless a head provides one, and registers `e.ColorChoice` and its parts.

declare module './registry.js' {
    interface Editors {
        /** A text box for a color's code, after a sample of the color, with a button that opens an
         *  `e.ColorChoice`. Import `@loyc/hydra/react/colorSelect`, which provides
         *  `PlainColorSelect`, to use it. */
        ColorSelect<T extends HeldColor = string>(props: ColorSelectProps<T>): ReactNode;
    }
}

/** A ColorSelect made of other widgets: a `ColorTextBox` whose `atStart` ends with a sample of the
 *  color shown (`noneColor` for `noneValue`), and whose `atEnd` ends with a button (▾, as a
 *  DateBox's picker buttons) that opens an `e.ColorChoice` of the same holder in a popup. */
export const PlainColorSelect = reactive(function PlainColorSelect<T extends HeldColor>(p: ColorSelectProps<T>) {
    const held = useRefreshingHolder(p.value);
    const editable = useEditorAction(p).editable;
    const codec = p.codec ?? colorCodec as Codec<T, number>;
    const value = held.get(), shown = value === p.noneValue ? p.noneColor : value;
    const color = value === p.noneValue ? colorCodec.decode(shown) : codec.decode(value);
    // The copied noneLabel and noneValue preserve p's conditional NoneOptionProps<T> constraint.
    const choice = {
        value: held, codec: p.codec, noneValue: p.noneValue, noneLabel: p.noneLabel, noneColor: p.noneColor,
        presets: p.presets, allowTransparent: p.allowTransparent, readOnly: p.readOnly, disabled: p.disabled,
        preview: p.preview && ((v: T, isBeingSet: boolean) => p.preview?.(v, isBeingSet, p)),
    } as ColorChoiceProps<T>;
    return (
        <ColorTextBox {...p} value={held}
                      atStart={<>
                          {p.atStart}
                          <c.Div style={{ width: 20, height: 16, alignSelf: 'center', borderRadius: 2,
                                          boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.35)',
                                          backgroundColor: color !== undefined ? formatColorCode(color)
                                              : typeof shown === 'string' ? shown : undefined }}/>
                      </>}
                      atEnd={<>
                          {p.atEnd}
                          <PickerButton picking={{ editable, cancel() {} }} label={t('Choose a color')} face="▾">
                              {() => <e.ColorChoice<T> {...choice} autoFocus labelPlacement="none"/>}
                          </PickerButton>
                      </>}/>
    );
});

setRegistryDefaults({ e: { ColorSelect: PlainColorSelect } });
