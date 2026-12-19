import type { ReactNode } from 'react';

import { setTranslators, type Translator } from '../translation.js';
import { installReactivityAdapter, type ReactivityAdapter } from './reactivity.js';

import type {
    CheckBoxProps, FullButtonBarProps, FullButtonProps, FullContextMenuProps, FullFieldFrameProps, FullFlexProps,
    FullDivProps, FullInfoTipProps, FullMenuButtonProps, FullSpanProps, FullMenuProps, FullModalProps, FullPopupProps,
    FullStepperButtonsProps, FullTabPanelsProps, FullTabsProps, FullTabStripProps, NumberBoxProps, StepperProps,
    RadioGroupProps, SegmentedControlProps, SelectProps, SliderProps, SwitchProps, TextAreaProps, TextBoxProps,
    CheckBoxGroupProps, ComboBoxProps, ListBoxProps, MultiListBoxProps, ToggleButtonsProps,
} from './contracts.js';
import type {
    FullDraggableProps, FullExpanderProps, FullGroupBoxProps, FullScrollBarProps, FullScrollerProps,
    FullSeparatorProps, FullSplitPaneProps,
} from './layoutContracts.js';
import type { SvgElements, SvgImplementations, SvgProps } from './svg.js';

// The widget registries. Head-neutral code renders `<e.TextBox .../>`, and the widgets of the head
// that `installHead()` installed appear. Library widgets also reach each other through these
// registries, so that replacing an entry (`e.TextBox = MyTextBox`) affects every widget that
// uses it. Packages can add widgets by augmenting Editors, Containers or Misc;
// added entries should be optional, since not every head provides them.

/** Widgets that edit a value in a holder. */
export interface Editors {
    TextBox<T = string>(props: TextBoxProps<T>): ReactNode;
    TextArea<T = string>(props: TextAreaProps<T>): ReactNode;
    NumberBox<T extends number | undefined = number>(props: NumberBoxProps<T>): ReactNode;
    Slider<T extends number | undefined = number>(props: SliderProps<T>): ReactNode;
    /** The value of a number holder, after buttons that step it (see `Stepper` in this package,
     *  which heads install). */
    Stepper<T extends number | undefined = number>(props: StepperProps<T>): ReactNode;
    CheckBox(props: CheckBoxProps): ReactNode;
    Switch(props: SwitchProps): ReactNode;
    RadioGroup<T>(props: RadioGroupProps<T>): ReactNode;
    SegmentedControl<T>(props: SegmentedControlProps<T>): ReactNode;
    Select<T>(props: SelectProps<T>): ReactNode;

    /** A list of options to choose one of or, if `multiple`, any number of. */
    ListBox<T>(props: ListBoxProps<T>): ReactNode;
    ListBox<T>(props: MultiListBoxProps<T>): ReactNode;
    /** A text box whose options are suggestions, listed while they match the text. */
    ComboBox<T = string>(props: ComboBoxProps<T>): ReactNode;
    /** Joined push buttons, of which any number can be pressed. */
    ToggleButtons<T>(props: ToggleButtonsProps<T>): ReactNode;
    CheckBoxGroup<T>(props: CheckBoxGroupProps<T>): ReactNode;
}

/** Widgets that contain and arrange other widgets. */
export interface Containers {
    FlexRow(props: FullFlexProps): ReactNode;
    FlexCol(props: FullFlexProps): ReactNode;
    /** A container with `display: block`: inline children (text, `m.Span`s) flow in paragraphs
     *  and block children stack, as in an HTML `<div>`. */
    Div(props: FullDivProps): ReactNode;

    /** Content shown above the page, next to an anchor, until the user closes it. */
    Popup(props: FullPopupProps): ReactNode;
    Modal(props: FullModalProps): ReactNode;
    /** A TabStrip (`m.TabStrip`) and the TabPanels of its tabs. */
    Tabs(props: FullTabsProps): ReactNode;
    TabPanels(props: FullTabPanelsProps): ReactNode;
    ButtonBar(props: FullButtonBarProps): ReactNode;

    SplitPane(props: FullSplitPaneProps): ReactNode;
    /** A scrolling area with adornments over its edges. */
    Scroller(props: FullScrollerProps): ReactNode;
    GroupBox(props: FullGroupBoxProps): ReactNode;
    Expander(props: FullExpanderProps): ReactNode;
}

/** Other widgets. */
export interface Misc {
    Button(props: FullButtonProps): ReactNode;
    /** The frame around an editor's control: its label, adornments, InfoTip and message. */
    Field(props: FullFieldFrameProps): ReactNode;
    InfoTip(props: FullInfoTipProps): ReactNode;
    /** A run of text; use it instead of HTML elements such as `<span>` (see `SpanProps`). */
    Span(props: FullSpanProps): ReactNode;
    /** An SVG surface whose children come from the `s` registry. */
    Svg(props: SvgProps): ReactNode;
    /** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`). */
    StepperButtons(props: FullStepperButtonsProps): ReactNode;

    Menu(props: FullMenuProps): ReactNode;
    MenuButton(props: FullMenuButtonProps): ReactNode;
    ContextMenu(props: FullContextMenuProps): ReactNode;
    TabStrip(props: FullTabStripProps): ReactNode;

    Draggable(props: FullDraggableProps): ReactNode;
    Separator(props: FullSeparatorProps): ReactNode;
    HScrollBar(props: FullScrollBarProps): ReactNode;
    VScrollBar(props: FullScrollBarProps): ReactNode;
}

/** The widgets of a head, for `installHead()`. */
export interface Head {
    e?: Partial<Editors>;
    c?: Partial<Containers>;
    m?: Partial<Misc>;
    s?: Partial<SvgImplementations>;
}

export const e: Editors = makeRegistry('e', ['TextBox', 'TextArea', 'NumberBox', 'Slider', 'Stepper', 'CheckBox',
                                             'Switch', 'RadioGroup', 'SegmentedControl', 'Select',
                                             'ListBox', 'ComboBox', 'ToggleButtons', 'CheckBoxGroup']);
export const c: Containers = makeRegistry('c', ['FlexRow', 'FlexCol', 'Div',
                                                'Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar',
                                                'SplitPane', 'Scroller', 'GroupBox', 'Expander']);
export const m: Misc = makeRegistry('m', ['Button', 'Field', 'InfoTip', 'Span', 'Svg', 'StepperButtons',
                                         'Menu', 'MenuButton', 'ContextMenu', 'TabStrip',
                                         'Draggable', 'Separator', 'HScrollBar', 'VScrollBar']);

/** SVG children of `m.Svg`. Use these entries in JSX, as a head can supply a tag or a component. */
export const s: SvgElements = makeRegistry('s', [
    'G', 'Path', 'Circle', 'Rect', 'Ellipse', 'Line', 'Polyline', 'Polygon', 'Text', 'TSpan', 'TextPath', 'Image',
    'Defs', 'Symbol', 'Use', 'ClipPath', 'Mask', 'Pattern', 'LinearGradient', 'RadialGradient', 'Stop',
]);

/** Puts the widgets of heads in the `e`, `c`, `m` and `s` registries, and installs a
 *  `ReactivityAdapter` (via `installReactivityAdapter`) and translators (via `setTranslators`), if
 *  given. For example,
 *
 *      installHead(htmlHead, mobxReactivityAdapter, makeTranslator(widgetTranslations, language))
 *
 *  An object with an `observer` member is a ReactivityAdapter; a function is a Translator; anything
 *  else is a head, or a set of add-on widgets or overrides, as in
 *  `installHead(htmlHead, { e: { TextBox: MyTextBox } })`. Later heads replace entries of earlier
 *  ones. If any translators are given, `t` asks them in the order given, replacing those installed
 *  before; otherwise the translators stay as they were.
 *
 *  Call it once at startup, before rendering. The adapter can come anywhere among the arguments,
 *  since `reactive()` widgets apply it when they render, but installing an adapter after they have
 *  rendered replaces their components and resets the state of their subtrees. Installing
 *  translators later re-renders nothing: widgets that have rendered keep their text until they
 *  re-render. Do not destructure a registry (e.g. `const { TextBox } = e`) before `installHead()`
 *  runs, or you will capture the throwing stubs. */
export function installHead(...items: Array<Head | ReactivityAdapter | Translator>): void {
    const translators: Translator[] = [];
    for (const item of items) {
        if (typeof item === 'function') {
            translators.push(item);
        } else if (isReactivityAdapter(item)) {
            installReactivityAdapter(item);
        } else {
            Object.assign(e, item.e);
            Object.assign(c, item.c);
            Object.assign(m, item.m);
            Object.assign(s, item.s);
        }
    }
    if (translators.length)
        setTranslators(...translators);
}

function isReactivityAdapter(part: Head | ReactivityAdapter): part is ReactivityAdapter {
    return 'observer' in part && typeof part.observer === 'function';
}

/** Makes a registry whose entries throw until a head is installed. */
function makeRegistry<R>(registryName: string, names: ReadonlyArray<keyof R & string>): R {
    const entries: Partial<Record<string, () => never>> = {};
    for (const name of names) {
        entries[name] = () => {
            throw new Error(`${registryName}.${name} is missing: call installHead() with a head such as htmlHead`);
        };
    }
    return entries as R;
}
