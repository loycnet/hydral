// App-facing React API: registries (`e`, `c`, `m`, `s`), component prop contracts, contexts,
// holders hooks, reactivity helpers, MessageBox, and portable SVG/drawing types.
// Head and low-level component implementation helpers live in `@loyc/hydral/impl`.

export * from './framework/contexts.js';
export type {
    ArrangedChoiceProps, BooleanEditorProps, ButtonBarProps, ButtonProps, CheckBoxGroupProps, CheckBoxProps,
    ChoiceEditorProps, ChoicePieces, CodecProps,
    ColorBarProps, ColorChoiceProps, ColorEditorProps, ColorSelectProps, ColorWheelProps, ComboBoxProps,
    ComponentExtras, ContextMenuProps, DateBoxProps, DateEditorProps, DateTimeBoxProps, DivProps, EditorProps,
    ElementAccessibilityProps, ElementProps, FieldEditorFrameProps, FlexProps, HeadingLevel, HeadingProps, HeldColor,
    HtmlProps, IconColor, IconData, IconLayer, IconProps, ImageFit, ImageProps, InfoTipProps, LabelPlacement,
    LinkProps, ListBoxChoice, ListBoxProps, MenuButtonProps, MenuCommand, MenuItem, MenuProps, MessageBoxContent,
    MessageBoxFunc, MessageBoxProps, MessageBoxProviderProps, MessageBoxRef, MessageBoxTarget, ModalButton, ModalProps,
    MultiChoiceEditorProps, NoneOptionProps, NumberBoxProps, NumberEditorProps, NumberRange, ParsedTextEntryProps,
    PopupProps, PresetColor, PresetColorsProps, ProgressBarProps, RadioGroupProps,
    SegmentedControlProps, SelectionMode, SelectProps, SliderPieces, SliderProps, SpanProps,
    StepperButtonsProps, StepperControl, StepperProps, StringEditorProps, SwitchProps, TabItem, TabPanelsProps,
    TabsProps, TabStripProps, TextAreaProps, TextBoxProps, TextEntryProps, TimeBoxProps, ToggleButtonsProps,
    TooltipMode,
} from './contracts/contracts.js';
export type {
    ElementEvent, ElementEventProps, ElementFocusEvent, ElementKeyEvent, ElementMouseEvent, ElementPointerEvent,
    ElementTouch, ElementTouchEvent, ElementTouchList, ElementWheelEvent, FocusHandlers, KeyHandlers, KeyPress,
    ModifierKeys, PointerCaptureTarget, PointerHandlers, TouchHandlers,
} from './all-purpose/events.js';
export * from './all-purpose/hooks.js';
export { Observer, reactive, reactiveWithRef, useComputed } from './all-purpose/reactivity.js';
export * from './all-purpose/simpleReactivity.js';
export * from './framework/registry.js';
export type {
    BooleanProps, ChoiceProps, GenericEditors, MultiChoiceProps, NumberProps, StringProps,
} from './framework/genericEditors.js';
export type {
    DrawingHandle, DrawingHit, HitTestOptions, SvgCircleProps, SvgElementProps, SvgElements, SvgGradient, SvgLength,
    SvgPaint, SvgPathProps, SvgProps, SvgRectProps, SvgShapeProps, SvgTextProps,
} from './contracts/svg.js';
export { linearGradient, radialGradient, SvgGradients } from './logic/svgGradients.js';
export * from './widgets/messageBox.js';
export type * from './contracts/layoutContracts.js';
export { Stepper } from './widgets/stepper.js';
export { Icon } from './widgets/icon.js';
export { ScrollerContext, type ScrollerContextValue } from './logic/scrolling.js';

// Lower-level parts that the API above uses
export * from '../all-purpose/search.js';
export type { Measurable, PopupAnchor } from '../all-purpose/geometry.js';
export type { ButtonColor } from '../css/buttonColors.js';
export type { SpanTag } from '../css/sharedSheets.js';
export type { AdornmentPlacement } from '../geometry/adornments.js';
export type { ScrollAxis } from '../geometry/scrollBars.js';
export { colorCodec } from '../holders/codecs.js';
