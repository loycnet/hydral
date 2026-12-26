// The parts of the panel, which this module registers too
import './colorBar.js';
import './colorWheel.js';
import './presetColors.js';

import { useReducer, type ReactNode } from 'react';

import { ColorBlindPresets, formatColorCode, parseColorCode } from '../../all-purpose/colors.js';
import type { Codec, ReadOnlyHolder } from '../../holders/holders.js';
import { t } from '../../language/translation.js';
import { colorCodec } from '../logic/colorEditing.js';
import type { ColorChoiceProps, ColorEditorProps, HeldColor, PresetColor } from '../contracts/contracts.js';
import { getFieldFrameProps, hasNoneOption, useField } from '../logic/editing.js';
import { getListOptionId } from '../logic/lists.js';
import { reactive } from '../all-purpose/reactivity.js';
import { c, e, m, setRegistryDefaults } from '../framework/registry.js';
import { getNodeText } from '../all-purpose/text.js';

// `import '@loyc/hydral/react/colorChoice'` makes `e.ColorChoice` a panel made of other widgets (a
// "plain" widget), unless a head provides one, and registers its parts: `e.ColorWheel`,
// `e.ColorBar` and `e.PresetColors`.

declare module '../framework/registry.js' {
    interface Editors {
        /** A panel that edits a color with a wheel, bars, preset colors and a text box. Import
         *  `@loyc/hydral/react/colorChoice`, which provides `PlainColorChoice`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/colorChoice';
         *
         *  const color = useHeldState('#4080c0'), border = useHeldState<string | undefined>(undefined);
         *  return (
         *      <c.FlexCol>
         *          <e.ColorChoice label="Color" value={color} tooltip="The color of the tank"/>
         *          <e.ColorChoice label="Border" value={border} noneLabel="Automatic" noneColor="#808080"
         *                         presets={[['#1f77b4', '#d62728', '#2ca02c'], ['#000000', '#ffffff']]}
         *                         allowTransparent tooltip="Automatic borders are gray"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        ColorChoice<T extends HeldColor = string>(props: ColorChoiceProps<T>): ReactNode;
    }
}

/** A ColorChoice made of other widgets, in a column: an `e.CheckBox` labeled `noneLabel` ("Default
 *  color" by default), if it has a none option (`noneLabel` or `noneValue`), which is checked while
 *  the value is `noneValue`, stores `noneValue` when checked, and stores the color shown when
 *  unchecked; an `e.ColorWheel`; an `e.ColorBar` of lightness and, with `allowTransparent`, one of
 *  opacity; an `e.PresetColors` for each group of `presets`; and a `ColorTextBox`. Its parts edit
 *  the same holder, and `autoFocus` focuses the first group of presets (a ColorSelect's does not:
 *  its text box keeps the focus). */
export const PlainColorChoice = reactive(function PlainColorChoice<T extends HeldColor>(p: ColorChoiceProps<T>) {
    const held = useRefreshingHolder(p.value);
    const field = useField(p);
    const value = p.value.get();
    const presets = getPresetColors(p);
    const convertPreset = presets.convert;
    const preview = p.preview && ((color: T, isBeingSet: boolean) => p.preview?.(color, isBeingSet, p));
    // The parts' names come from their own defaults ("Lightness"...), not from the panel's label,
    // and the panel alone shows the holder's validation messages
    const common = { readOnly: p.readOnly, disabled: p.disabled, labelPlacement: 'none' as const };
    const parts = { ...common, value: { get: held.get, set: held.set }, codec: p.codec, noneValue: p.noneValue,
                    noneColor: p.noneColor, preview };
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ColorChoice', p, field)}>
            <c.FlexCol style={{ gap: 6 }}>
                {hasNoneOption(p) &&
                    <e.CheckBox label={p.noneLabel ?? t('Default color')} labelAfter labelPlacement="top"
                                readOnly={p.readOnly} disabled={p.disabled} value={{
                                    get: () => value === p.noneValue,
                                    set: held.set && ((isNone: boolean) => store(isNone ? p.noneValue as T
                                        : convertPreset(p.noneColor ?? 0x808080))),
                                }}/>}
                <e.ColorWheel {...parts}/>
                <e.ColorBar {...parts} channel="lightness"/>
                {p.allowTransparent && <e.ColorBar {...parts} channel="opacity"/>}
                {presets.groups.map((group, i) =>
                    <e.PresetColors<PresetColor | T> key={i} id={getListOptionId(field.controlId, i)}
                                                     {...common} list={group}
                                                     autoFocus={p.autoFocus && !i}
                                                     value={{
                                                         get: () => p.codec?.decode(held.get()) ?? held.get(),
                                                         set: held.set && (preset => held.set?.(convertPreset(preset))),
                                                     }}
                                                     preview={preview && ((preset, isBeingSet) =>
                                                         preview(convertPreset(preset), isBeingSet))}/>)}
                <ColorTextBox {...parts} noneLabel={p.noneLabel} allowTransparent={p.allowTransparent}
                              label={t('Color code')}/>
            </c.FlexCol>
        </m.FieldEditorFrame>
    );

    /** Stores a color that the panel itself chose, calling `preview` first, as editors do. */
    function store(color: T) {
        preview?.(color, true);
        held.set?.(color);
    }
});

setRegistryDefaults({ e: { ColorChoice: PlainColorChoice } });

/** An `e.TextBox` for a color's # code, for a ColorChoice and a ColorSelect. It shows the color's
 *  code (or a string that is not a # code, such as "red", as it is; or nothing for `noneValue`),
 *  and stores a typed # code as the holder's type (see `ColorEditorOwnProps.codec`). Without
 *  `allowTransparent`, it refuses codes of transparent colors. With a none option, blank text
 *  stores `noneValue`, and the placeholder is `noneLabel`; without one, blank text is an error. */
export function ColorTextBox<T extends HeldColor>(p: ColorTextBoxProps<T>) {
    const codec = p.codec ?? colorCodec as Codec<T, number>;
    const hasNone = hasNoneOption(p);
    return (
        <e.TextBox<T> {...p} placeholder={hasNone ? getNodeText(p.noneLabel ?? t('Default color')) : undefined}
                      parse={(text, oldValue) => {
                          const color = parseColorCode(text);
                          if (hasNone && !text.trim())
                              return p.noneValue as T;
                          if (color === undefined || color >>> 24 && !p.allowTransparent)
                              return new Error(t('Please enter a color like {example}', { example: '#ff8000' }));
                          return codec.encode(color, oldValue);
                      }}
                      stringify={value => {
                          const color = codec.decode(value);
                          return value === p.noneValue || value == null ? ''
                              : color !== undefined ? formatColorCode(color) : String(value);
                      }}/>
    );
}

/** Props of a `ColorTextBox`. */
export type ColorTextBoxProps<T extends HeldColor> = ColorEditorProps<T>
    & Pick<ColorChoiceProps, 'presets' | 'allowTransparent'> & { noneLabel?: ReactNode };

/** Gets the groups of preset colors of a color editor (by default, `ColorBlindPresets`), leaving out
 *  named colors (such as "red") if the holder holds numbers or has a codec, and a function that
 *  converts a preset (or noneColor) to the holder's type, keeping named colors as strings when
 *  possible, or using medium gray if a named noneColor cannot be converted to a number. */
export function getPresetColors<T extends HeldColor>(
    p: ColorEditorProps<T> & Pick<ColorChoiceProps, 'presets' | 'allowTransparent'>) {
    const codec = p.codec ?? colorCodec as Codec<T, number>;
    const allowNamedPresets = !p.codec && typeof p.value.get() !== 'number';
    return {
        groups: (p.presets ?? [ColorBlindPresets]).map(group =>
            group.filter(color => allowNamedPresets || colorCodec.decode(color) !== undefined)),
        convert(preset: PresetColor | T): T {
            const color = colorCodec.decode(preset);
            return color === undefined && allowNamedPresets ? preset as T
                : codec.encode(color ?? 0x808080, p.value.get());
        },
    };
}

/** Wraps a holder so that storing a value through it refreshes the component that called this, as
 *  editors do for themselves, so that a widget made of several editors of one holder shows the
 *  value in all of them, even if the holder is not observable. */
export function useRefreshingHolder<T>(holder: ReadOnlyHolder<T>): ReadOnlyHolder<T> {
    const [, refresh] = useReducer((n: number) => n + 1, 0);
    return {
        get: () => holder.get(),
        set: holder.set && ((value: T) => {
            holder.set?.(value);
            refresh();
        }),
        $name: holder.$name,
    };
}
