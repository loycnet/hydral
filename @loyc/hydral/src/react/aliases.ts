import { createElement, type ReactNode } from 'react';

import type {
    CheckBoxGroupProps, CheckBoxProps, ListBoxProps, MultiListBoxProps, NumberBoxProps, RadioGroupProps,
    SegmentedControlProps, SelectProps, SliderProps, StepperProps, SwitchProps, TextAreaProps, TextBoxProps,
    ToggleButtonsProps,
} from './contracts.js';
import type { Editors } from './registry.js';

// Aliases: entries of the `e` registry that are named after the type of value that they edit rather
// than after a widget. Each renders another entry, which an app can change (see `EditorAliases`).

/** The props of `e.Boolean`: those of every standard editor of booleans. */
export type BooleanProps = SwitchProps & CheckBoxProps;
/** The props of `e.Number`: those of every standard editor of numbers. */
export type NumberProps<T extends number | undefined = number> = NumberBoxProps<T> & SliderProps<T> & StepperProps<T>;
/** The props of `e.String`: those of a TextBox and a TextArea. */
export type StringProps<T = string> = TextBoxProps<T> & TextAreaProps<T>;
/** The props of `e.Choice`: those of a Select, a SegmentedControl and a RadioGroup. */
export type ChoiceProps<T> = SelectProps<T> & SegmentedControlProps<T> & RadioGroupProps<T>;
/** The props of `e.MultiChoice`: those of a ToggleButtons and a CheckBoxGroup. */
export type MultiChoiceProps<T> = ToggleButtonsProps<T> & CheckBoxGroupProps<T>;

/** The entries of the `e` registry that are named after a type of value. Each renders the app's
 *  default editor of that type, which `initUi` can change:
 *
 *      initUi({ heads: [htmlHead, { e: { Boolean: p => <e.CheckBox {...p}/> } }] })
 *
 *  An alias takes the props of all the standard editors of its type, and an editor ignores those
 *  that it does not support: `hideValue` affects an `e.Number` only while that is a Stepper. */
export interface EditorAliases {
    /** Edits a boolean: an `e.Switch` by default. Takes `BooleanProps`.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true);
     *  return <e.Boolean label="Alarms" value={alarms}/>;
     *  ``` */
    Boolean(props: BooleanProps): ReactNode;
    /** Edits a number: an `e.NumberBox` by default. Takes `NumberProps`.
     *  @example
     *  ```tsx demo
     *  const level = useHeldState(40);
     *  return <e.Number label="Level" value={level} min={0} max={100} unit="%"/>;
     *  ``` */
    Number<T extends number | undefined = number>(props: NumberProps<T>): ReactNode;
    /** Edits a string: an `e.TextBox` by default. Takes `StringProps`.
     *  @example
     *  ```tsx demo
     *  const name = useHeldState('Tank 7');
     *  return <e.String label="Name" value={name}/>;
     *  ``` */
    String<T = string>(props: StringProps<T>): ReactNode;
    /** Chooses one of several options: an `e.Select` by default. Takes `ChoiceProps`.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere');
     *  return <e.Choice label="Shape" value={shape} options={['cylinder', 'sphere', 'box']}/>;
     *  ``` */
    Choice<T>(props: ChoiceProps<T>): ReactNode;
    /** Chooses any number of options: an `e.ToggleButtons` by default. Takes `MultiChoiceProps`.
     *  @example
     *  ```tsx demo
     *  const days = useHeldState(['Monday']);
     *  return <e.MultiChoice label="Days" value={days} options={['Monday', 'Tuesday', 'Wednesday']}/>;
     *  ``` */
    MultiChoice<T>(props: MultiChoiceProps<T>): ReactNode;
    /** Shows a list of options, to choose one of or, if `multiple`, any number of: an `e.ListBox` by
     *  default. Takes `ListBoxProps` or `MultiListBoxProps`.
     *  @example
     *  ```tsx demo
     *  const planet = useHeldState('Earth');
     *  return <e.List label="Planet" value={planet} options={['Mercury', 'Venus', 'Earth', 'Mars']}/>;
     *  ``` */
    List<T>(props: ListBoxProps<T>): ReactNode;
    List<T>(props: MultiListBoxProps<T>): ReactNode;
}

/** The entry that each alias renders by default. The modules of plain widgets declare the aliases
 *  that render them (`@loyc/hydral/react/dateBox` declares `e.Date`). TypeScript programs that do
 *  not import those modules have no such keys of `Editors`, hence the `string`s. */
const aliasTargets: Record<string, string> = {
    Boolean: 'Switch', Number: 'NumberBox', String: 'TextBox', Choice: 'Select', MultiChoice: 'ToggleButtons',
    List: 'ListBox', Date: 'DateBox', Time: 'TimeBox', DateTime: 'DateTimeBox', Color: 'ColorSelect',
};

/** Makes the default aliases of `editors`. Each finds its target when it renders, so that replacing
 *  `e.Switch` changes `e.Boolean` too. */
export function makeEditorAliases(editors: Editors): AliasComponents {
    const aliases: AliasComponents = {};
    for (const [alias, target] of Object.entries(aliasTargets))
        aliases[alias] = props => createElement(Reflect.get(editors, target), props);
    return aliases;
}

type AliasComponents = Record<string, (props: object) => ReactNode>;
