import { useState, type ReactNode } from 'react';

import { isLightColor } from '../../all-purpose/colors.js';
import { colorCodec, isSameColor } from '../../holders/codecs.js';
import { getCssColor } from '../logic/colorEditing.js';
import type { HeldColor, PresetColorsProps } from '../contracts/contracts.js';
import { getChoice, getFieldFrameProps, useEditorAction, useField } from '../logic/editing.js';
import type { ElementKeyEvent } from '../all-purpose/events.js';
import { getListOptionId } from '../logic/lists.js';
import { reactive } from '../all-purpose/reactivity.js';
import { c, m, setRegistryDefaults } from '../framework/registry.js';
import { getNodeText } from '../all-purpose/text.js';
import { clamp } from '../../all-purpose/numbers.js';

// `import '@loyc/hydral/react/presetColors'` makes `e.PresetColors` a grid of buttons made of other
// widgets (a "plain" widget), unless a head provides one.

declare module '../framework/registry.js' {
    interface Editors {
        /** A grid of buttons, one per preset color, to choose one of. Import
         *  `@loyc/hydral/react/presetColors`, which provides `PlainPresetColors`, to use it.
         *  @example
         *  ```tsx demo
         *  import '@loyc/hydral/react/presetColors';
         *
         *  const color = useHeldState('#d62728'), colors = ['#1f77b4', '#d62728', '#2ca02c'];
         *  const names: Record<string, string> = { '#1f77b4': 'Blue', '#d62728': 'Red', '#2ca02c': 'Green' };
         *  return (
         *      <c.FlexCol>
         *          <e.PresetColors label="Color" value={color} list={colors} tooltip="Of the tank"/>
         *          <e.PresetColors label="In rows of 2" value={color} list={colors} columns={2}
         *                          getLabel={color => names[color]} tooltip="Point at a color to see its name"/>
         *      </c.FlexCol>
         *  );
         *  ``` */
        PresetColors<T extends HeldColor = string>(props: PresetColorsProps<T>): ReactNode;
    }
}

/** PresetColors made of other widgets: rows of `columns` (6 by default) `m.Button`s, one per
 *  option, with the option's color as their face (`--h-btn-face`), named and titled by
 *  `getLabel` or else by the color's code, as radio buttons. The chosen one shows ✓. Options
 *  are equal if they are the same color (`isSameColor`) unless `equals` says otherwise. A click
 *  chooses a color, and so do arrow keys (ArrowUp and ArrowDown move a row), Home and End. */
export const PlainPresetColors = reactive(function PlainPresetColors<T extends HeldColor>(p: PresetColorsProps<T>) {
    const props = p.equals ? p : { ...p, equals: isSameColor };
    const editing = useEditorAction(props);
    const field = useField(props, editing.error);
    const choice = getChoice(props);
    // The focused button, which arrow keys move from. It mounts again when a key moves it, so that
    // `autoFocus` focuses it.
    const [cursor, setCursor] = useState({ index: -1, autoFocus: false });
    const columns = p.columns ?? DefaultPresetColumns;
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('PresetColors', p, field)}>
            <c.FlexCol role="radiogroup" aria-label={field.labelText} style={{ gap: 2 }} onKeyDown={onKeyDown}>
                {Array.from({ length: Math.ceil(p.list.length / columns) }, (_, row) =>
                    <c.FlexRow key={row} style={{ gap: 2 }}>
                        {p.list.slice(row * columns, (row + 1) * columns).map((option, i) =>
                            renderButton(option, row * columns + i))}
                    </c.FlexRow>)}
            </c.FlexCol>
        </m.FieldEditorFrame>
    );

    function renderButton(option: T, i: number) {
        const label = p.getLabel ? getNodeText(p.getLabel(option)) : getCssColor(option) ?? '';
        const isChosen = i === choice.selectedIndex;
        const autoFocus = i === cursor.index ? cursor.autoFocus
            : !!p.autoFocus && i === Math.max(0, choice.selectedIndex);
        return (
            <m.Button key={choice.rows[i].key + (autoFocus ? '*' : '')} id={getListOptionId(field.controlId, i)}
                      autoFocus={autoFocus} disabled={!field.editable}
                      role="radio" aria-checked={isChosen} aria-label={label} title={label}
                      style={{ width: 24, height: 24, minWidth: 0, padding: 0, justifyContent: 'center',
                               '--h-btn-face': getCssColor(option),
                               '--h-btn-text': isLightColor(colorCodec.decode(option) ?? 0) ? '#000' : '#fff' }}
                      onFocus={() => {
                          // Keeps the key, so that the button stays mounted
                          if (i !== cursor.index)
                              setCursor({ index: i, autoFocus });
                      }}
                      onClick={() => editing.change(choice.rows[i].choose)}>
                {isChosen ? '✓' : ' '}
            </m.Button>
        );
    }
    function onKeyDown(e: ElementKeyEvent) {
        const steps: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns,
                                                         ArrowDown: columns };
        const from = cursor.index >= 0 ? cursor.index : choice.selectedIndex, last = p.list.length - 1;
        const step = steps[e.key];
        const target = e.key === 'Home' ? 0 : e.key === 'End' ? last
            : step && (from < 0 ? 0 : clamp(from + step, 0, last));
        if (target !== undefined && field.editable && !e.altKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            setCursor({ index: target, autoFocus: true });
            editing.change(choice.rows[target].choose);
        }
    }
});

setRegistryDefaults({ e: { PresetColors: PlainPresetColors } });

/** The number of columns of PresetColors without `columns`. */
export const DefaultPresetColumns = 6;
