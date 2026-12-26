// App-facing React API: registries (`e`, `c`, `m`, `s`), component prop contracts, contexts,
// holders hooks, reactivity helpers, MessageBox, and portable SVG/drawing types.
// Head and low-level component implementation helpers live in `@loyc/hydral/impl`.

export * from './contexts.js';
export type {
    BooleanEditorProps, ButtonBarProps, ButtonProps, CheckBoxGroupProps, CheckBoxProps, ChoiceEditorProps, CodecProps,
    ColorBarProps, ColorChoiceProps, ColorEditorProps, ColorSelectProps, ColorWheelProps, ComboBoxProps,
    ComponentExtras, ContextMenuProps, DateBoxProps, DateEditorProps, DateTimeBoxProps, DivProps, EditorProps,
    ElementAccessibilityProps, ElementProps, FieldEditorFrameProps, FlexProps, HeadingLevel, HeadingProps, HeldColor,
    HtmlProps, IconColor, IconData, IconLayer, IconProps, ImageFit, ImageProps, InfoTipProps, LabelPlacement, LinkProps,
    ListBoxChoice, ListBoxProps, Measurable, MenuButtonProps, MenuCommand, MenuItem, MenuProps, MessageBoxContent,
    MessageBoxFunc, MessageBoxProps, MessageBoxProviderProps, MessageBoxRef, MessageBoxTarget, ModalButton, ModalProps,
    MultiChoiceEditorProps, NoneOptionProps, NumberBoxProps, NumberEditorProps, NumberRange, ParsedTextEntryProps,
    PopupAnchor, PopupProps, PresetColor, PresetColorsProps, ProgressBarProps, RadioGroupProps, SegmentedControlProps,
    SelectionMode, SelectProps, SliderProps, SpanProps, StepperButtonsProps, StepperControl, StepperProps,
    StringEditorProps, SwitchProps, TabItem, TabPanelsProps, TabsProps, TabStripProps, TextAreaProps, TextBoxProps,
    TextEntryProps, TimeBoxProps, ToggleButtonsProps, TooltipMode,
} from './contracts.js';
export type {
    ElementEvent, ElementEventProps, ElementFocusEvent, ElementKeyEvent, ElementMouseEvent, ElementPointerEvent,
    ElementTouch, ElementTouchEvent, ElementTouchList, ElementWheelEvent, FocusHandlers, KeyHandlers, KeyPress,
    ModifierKeys, PointerCaptureTarget, PointerHandlers, TouchHandlers,
} from './events.js';
export * from './hooks.js';
export { Observer, reactive, reactiveWithRef, useComputed } from './reactivity.js';
export * from './simpleReactivity.js';
export * from './registry.js';
export type {
    BooleanProps, ChoiceProps, GenericEditors, MultiChoiceProps, NumberProps, StringProps,
} from './genericEditors.js';
export type {
    SvgCircleProps, SvgElementProps, SvgElements, SvgLength, SvgPaint, SvgPathProps, SvgProps, SvgRectProps,
    SvgShapeProps, SvgTextProps,
} from './svg.js';
export { linearGradient, radialGradient, SvgGradients, type SvgGradient } from './svgGradients.js';
export type { DrawingHandle, DrawingHit, HitTestOptions } from './svgHitTesting.js';
export * from './messageBox.js';
export type * from './layoutContracts.js';
export { Stepper } from './stepper.js';
export { Icon } from './icon.js';
export { colorCodec } from './colorEditing.js';
export type { ButtonColor } from './buttonColors.js';
export { ScrollerContext, type ScrollAxis, type ScrollerContextValue } from './scrolling.js';
export * from './search.js';
export type { SpanTag } from './styling.js';
