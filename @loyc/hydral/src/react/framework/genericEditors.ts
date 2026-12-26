import { createElement, type ReactNode } from 'react';

import type {
    CheckBoxGroupProps, CheckBoxProps, NumberBoxProps, RadioGroupProps, SegmentedControlProps, SelectProps, SliderProps,
    StepperProps, SwitchProps, TextAreaProps, TextBoxProps, ToggleButtonsProps,
} from '../contracts/contracts.js';
import type { Editors } from './registry.js';

// Generic editors: entries of the `e` registry that are named after the type of value that they
// edit rather than after a specific editor component. Each renders another entry, which an app
// can change (see `GenericEditors`).

/** The props of `e.Boolean`: those of every standard editor of booleans. */
export type BooleanProps = SwitchProps & CheckBoxProps;
/** The props of `e.Number`: those of every standard editor of numbers. */
export type NumberProps<T extends number | undefined = number> = NumberBoxProps<T> & SliderProps<T> & StepperProps<T>;
/** The props of `e.String`: those of a TextBox and a TextArea, except those that a TextArea cannot
 *  honor: it would show a password, and hide the unit. For those, use an `e.TextBox`. */
export type StringProps<T = string> = TextBoxProps<T> & TextAreaProps<T> & { isPassword?: never; unit?: never };
/** The props of `e.Choice`: those of a Select, a SegmentedControl and a RadioGroup. */
export type ChoiceProps<T> = SelectProps<T> & SegmentedControlProps<T> & RadioGroupProps<T>;
/** The props of `e.MultiChoice`: those of a ToggleButtons and a CheckBoxGroup. */
export type MultiChoiceProps<T> = ToggleButtonsProps<T> & CheckBoxGroupProps<T>;

/** The entries of the `e` registry that are named after a type of value. Each renders the app's
 *  default editor of that type, which `initUi` can change:
 *
 *      initUi({ heads: [htmlHead, { e: { Boolean: p => <e.CheckBox {...p}/> } }] })
 *
 *  A generic editor takes the props of the standard editors of its type. An editor may ignore a prop
 *  only if the user can still see and store the same values: `hideValue` affects an `e.Number` only
 *  while that is a Stepper, but every editor that an `e.Choice` can be has the "(None)" option of
 *  `noneLabel` or `noneValue`. An editor that an app makes for a generic editor should do the same. */
export interface GenericEditors {
    /** Edits a boolean: an `e.Switch` by default. Takes `BooleanProps`.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true);
     *  return <e.Boolean label="Alarms" value={alarms} labelAfter tooltip="Sounds when the tank is full"/>;
     *  ``` */
    Boolean(props: BooleanProps): ReactNode;
    /** Edits a number: an `e.NumberBox` by default. Takes `NumberProps`.
     *  @example
     *  ```tsx demo
     *  const level = useHeldState(40), alarm = useHeldState<number | undefined>(90);
     *  return (
     *      <c.FlexCol>
     *          <e.Number label="Level" value={level} min={0} max={100} unit="%" tooltip="Of its capacity"/>
     *          <e.Number label="Alarm at" value={alarm} min={0} max={100} step={5} decimals={0} unit="%"
     *                    blank={undefined} placeholder="No alarm" tooltip="Erase it to turn off the alarm"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Number<T extends number | undefined = number>(props: NumberProps<T>): ReactNode;
    /** Edits a string: an `e.TextBox` by default. Takes `StringProps`.
     *  @example
     *  ```tsx demo
     *  const name = useHeldState('Tank 7');
     *  return <e.String label="Name" value={name} placeholder="Name of the tank" tooltip="As on the map"/>;
     *  ``` */
    String<T = string>(props: StringProps<T>): ReactNode;
    /** Chooses one of several options: an `e.Select` by default. Takes `ChoiceProps`.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere'), volume = useHeldState<number | undefined>(1000);
     *  return (
     *      <c.FlexCol>
     *          <e.Choice label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>
     *          <e.Choice label="Volume" value={volume} list={[500, 1000, 2000]} getLabel={liters => `${liters} L`}
     *                    noneLabel="Unknown" tooltip="As written on the tank"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Choice<T>(props: ChoiceProps<T>): ReactNode;
    /** Chooses any number of options: an `e.ToggleButtons` by default. Takes `MultiChoiceProps`.
     *  @example
     *  ```tsx demo
     *  const days = useHeldState(['Monday']), pumps = useHeldState([1, 3]);
     *  return (
     *      <c.FlexCol>
     *          <e.MultiChoice label="Days" value={days} list={['Monday', 'Tuesday', 'Wednesday']}/>
     *          <e.MultiChoice label="Pumps" value={pumps} list={[1, 2, 3]} getLabel={n => `Pump ${n}`}
     *                         tooltip="Those that run on the chosen days"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    MultiChoice<T>(props: MultiChoiceProps<T>): ReactNode;
}

/** The entry that each generic editor renders by default. The modules of plain editors declare the
 *  generic editors that render them (`@loyc/hydral/react/dateBox` declares `e.Date`). TypeScript
 *  programs that do not import those modules have no such keys of `Editors`, hence the `string`s. */
const genericTargets: Record<string, string> = {
    Boolean: 'Switch', Number: 'NumberBox', String: 'TextBox', Choice: 'Select', MultiChoice: 'ToggleButtons',
    Date: 'DateBox', Time: 'TimeBox', DateTime: 'DateTimeBox', Color: 'ColorSelect',
};

/** Makes the default generic editors of `editors`. Each finds its target when it renders, so that
 *  replacing `e.Switch` changes `e.Boolean` too. */
export function makeGenericEditors(editors: Editors): GenericEditorComponents {
    const components: GenericEditorComponents = {};
    for (const [name, target] of Object.entries(genericTargets))
        components[name] = props => createElement(Reflect.get(editors, target), props);
    return components;
}

type GenericEditorComponents = Record<string, (props: object) => ReactNode>;
