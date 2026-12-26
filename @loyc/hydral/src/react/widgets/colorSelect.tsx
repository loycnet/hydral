import { useId, type ReactNode } from 'react';

import { formatColorCode } from '../../all-purpose/colors.js';
import { colorCodec, isSameColor } from '../../holders/codecs.js';
import type { Codec } from '../../holders/holders.js';
import { t } from '../../language/translation.js';
import { ColorTextBox, getPresetColors, useRefreshingHolder } from './colorChoice.js';
import type { ColorChoiceProps, ColorSelectProps, HeldColor, PresetColor } from '../contracts/contracts.js';
import { PickerButton, usePickerPopup, withPopups } from '../logic/dateEditing.js';
import { useEditorAction } from '../logic/editing.js';
import { usePopupContent, type FieldPopupLogic } from '../logic/fieldPopups.js';
import { ArrowDropDown } from '../contracts/icons.js';
import { getListOptionId } from '../logic/lists.js';
import { DefaultPresetColumns } from './presetColors.js';
import { reactive } from '../all-purpose/reactivity.js';
import { c, e, setRegistryDefaults } from '../framework/registry.js';
import { clamp } from '../../all-purpose/numbers.js';

// `import '@loyc/hydral/react/colorSelect'` makes `e.ColorSelect` a text box made of other widgets
// (a "plain" widget), unless a head provides one, and registers `e.ColorChoice` and its parts.

declare module '../framework/registry.js' {
    interface Editors {
        /** A text box for a color's code, after a sample of the color, with a button that opens an
         *  `e.ColorChoice`. Import `@loyc/hydral/react/colorSelect`, which provides
         *  `PlainColorSelect`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/colorSelect';
         *
         *  const color = useHeldState('#4080c0'), border = useHeldState<string | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.ColorSelect label="Color" value={color} tooltip="The color of the tank"/>
         *          <e.ColorSelect label="Border" value={border} noneLabel="Automatic" noneColor="#808080"
         *                         presets={[['#1f77b4', '#d62728', '#2ca02c'], ['#000000', '#ffffff']]}
         *                         allowTransparent tooltip="Automatic borders are gray"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        ColorSelect<T extends HeldColor = string>(props: ColorSelectProps<T>): ReactNode;
    }
}

declare module '../framework/genericEditors.js' {
    interface GenericEditors {
        /** Edits a color: an `e.ColorSelect` by default. Takes `ColorSelectProps` and `ColorChoiceProps`.
         *  Import `@loyc/hydral/react/colorSelect` to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/colorSelect';
         *
         *  const color = useHeldState('#4080c0'), border = useHeldState<string | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.Color label="Color" value={color} tooltip="The color of the tank"/>
         *          <e.Color label="Border" value={border} noneLabel="Automatic" noneColor="#808080"
         *                   presets={[['#1f77b4', '#d62728', '#2ca02c'], ['#000000', '#ffffff']]}
         *                   allowTransparent tooltip="Automatic borders are gray"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        Color<T extends HeldColor = string>(props: ColorSelectProps<T> & ColorChoiceProps<T>): ReactNode;
    }
}

/** A ColorSelect made of other widgets: a `ColorTextBox` whose `atStart` ends with a sample of the
 *  color shown (`noneColor` for `noneValue`), and whose `atEnd` ends with a button (▾, as a
 *  DateBox's picker buttons) that opens an `e.ColorChoice` of the same holder in a popup. The text
 *  box passes the popup arrow keys, PageUp and PageDown, which choose preset colors (see
 *  `ColorSelectChoice`). */
export const PlainColorSelect = reactive(function PlainColorSelect<T extends HeldColor>(p: ColorSelectProps<T>) {
    const held = useRefreshingHolder(p.value);
    const editing = useEditorAction({ ...p, value: held });
    const popup = usePickerPopup({ editable: editing.editable, cancel() {} }, 'dialog');
    const choiceId = useId();
    const presets = getPresetColors(p);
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
        <ColorTextBox {...withPopups(p, [popup])} value={held}
                      atStart={<>
                          {p.atStart}
                          <c.Div style={{ width: 20, height: 16, alignSelf: 'center', borderRadius: 2,
                                          boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.35)',
                                          backgroundColor: color !== undefined ? formatColorCode(color)
                                              : typeof shown === 'string' ? shown : undefined }}/>
                      </>}
                      atEnd={<>
                          {p.atEnd}
                          <PickerButton popup={popup} label={t('Choose a color')} face={ArrowDropDown}>
                              <ColorSelectChoice popup={popup} presets={presets.groups} choiceId={choiceId}
                                                 value={p.codec ? color : value}
                                                 choose={preset => editing.set(presets.convert(preset))}>
                                  <e.ColorChoice<T> {...choice} id={choiceId} labelPlacement="none"/>
                              </ColorSelectChoice>
                          </PickerButton>
                      </>}/>
    );
});

setRegistryDefaults({ e: { ColorSelect: PlainColorSelect } });

/** The ColorChoice (`children`) of an open ColorSelect, whose field passes it keys that choose a
 *  preset color (see `findPresetTarget`); Enter closes the popup. */
function ColorSelectChoice(p: { popup: FieldPopupLogic; presets: readonly (readonly PresetColor[])[]; choiceId: string;
                                value: unknown;
                                choose(preset: PresetColor): void; children: ReactNode }) {
    const groupIndex = p.presets.findIndex(group => group.some(color => isSameColor(color, p.value)));
    const index = p.presets[groupIndex]?.findIndex(color => isSameColor(color, p.value));
    usePopupContent(p.popup, key => {
        const target = findPresetTarget(p.presets, p.value, key);
        if (target !== undefined)
            p.choose(target);
        else if (key === 'Enter')
            p.popup.open.set(false);
        return target !== undefined || key === 'Enter';
    }, index !== undefined ? getListOptionId(getListOptionId(p.choiceId, groupIndex), index) : undefined);
    return p.children;
}

/** Finds the preset color that a key moves to from `value` among groups of `presets`, which a
 *  ColorChoice shows in rows of `defaultPresetColumns`: ArrowLeft and ArrowRight go to the previous
 *  and next preset, ArrowUp and ArrowDown to the same column of the row above and below (or to the
 *  end of a shorter row), and PageUp and PageDown to the first and last presets. From a value that
 *  is not a preset, they go to the first. Returns undefined for other keys. */
function findPresetTarget(presets: readonly (readonly PresetColor[])[], value: unknown,
                          key: string): PresetColor | undefined {
    const columns = DefaultPresetColumns;
    const rows = presets.flatMap(group => Array.from({ length: Math.ceil(group.length / columns) },
                                                     (_, row) => group.slice(row * columns, (row + 1) * columns)));
    const all = rows.flat(), last = all.length - 1;
    const index = all.findIndex(color => isSameColor(color, value));
    const steps: Partial<Record<string, number>> = {
        ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0, PageUp: -all.length, PageDown: all.length,
    };
    const step = steps[key];
    let target: PresetColor | undefined;
    if (step !== undefined && index < 0) {
        target = all[0];
    } else if (step === 0) {
        let row = 0, column = index;
        while (column >= rows[row].length)
            column -= rows[row++].length;
        const toRow = rows[clamp(row + (key === 'ArrowUp' ? -1 : 1), 0, rows.length - 1)];
        target = toRow[Math.min(column, toRow.length - 1)];
    } else if (step !== undefined) {
        target = all[clamp(index + step, 0, last)];
    }
    return target;
}
