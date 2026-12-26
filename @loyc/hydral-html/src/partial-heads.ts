import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import { composeHeads, type Head } from '@loyc/hydral/react';

// Not index.js, whose whole heads esbuild would keep in the bundle, since they contain object spreads
import * as html from './widgets.js';

// Keep each export independent so bundlers can discard unused partial heads.
const browser = { rendersHtml: true, useClipboard: html.useBrowserClipboard } satisfies Head;

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Popup] })` */
export const Popup = /* @__PURE__ */ composeHeads(browser, { c: { Popup: html.Popup } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [InfoTip] })` */
export const InfoTip = /* @__PURE__ */ composeHeads(browser, { m: { InfoTip: html.InfoTip } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [FieldEditorFrame] })` */
export const FieldEditorFrame = /* @__PURE__ */ composeHeads(
    InfoTip, { m: { FieldEditorFrame: html.FieldEditorFrame } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Button] })` */
export const Button = /* @__PURE__ */ composeHeads(InfoTip, { m: { Button: html.Button } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Span] })` */
export const Span = /* @__PURE__ */ composeHeads(browser, { m: { Span: html.Span } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Heading] })` */
export const Heading = /* @__PURE__ */ composeHeads(browser, { m: { Heading: html.Heading } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Link] })` */
export const Link = /* @__PURE__ */ composeHeads(browser, { m: { Link: html.Link } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Image] })` */
export const Image = /* @__PURE__ */ composeHeads(browser, { m: { Image: html.Image } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ProgressBar] })` */
export const ProgressBar = /* @__PURE__ */ composeHeads(browser, { m: { ProgressBar: html.ProgressBar } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Draggable] })` */
export const Draggable = /* @__PURE__ */ composeHeads(browser, { m: { Draggable: html.Draggable } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Svg] })` */
export const Svg = /* @__PURE__ */ composeHeads(browser, { m: { Svg: html.Svg }, s: html.htmlSvg });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Icon] })` */
export const Icon = /* @__PURE__ */ composeHeads(Svg, { m: { Icon: html.Icon } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [StepperButtons] })` */
export const StepperButtons = /* @__PURE__ */ composeHeads(Svg, { m: { StepperButtons: html.StepperButtons } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [HScrollBar] })` */
export const HScrollBar = /* @__PURE__ */ composeHeads(Draggable, { m: { HScrollBar: html.HScrollBar } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [VScrollBar] })` */
export const VScrollBar = /* @__PURE__ */ composeHeads(Draggable, { m: { VScrollBar: html.VScrollBar } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Menu] })` */
export const Menu = /* @__PURE__ */ composeHeads(Popup, { m: { Menu: html.Menu } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [MenuButton] })` */
export const MenuButton = /* @__PURE__ */ composeHeads(Menu, Button, { m: { MenuButton: html.MenuButton } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ContextMenu] })` */
export const ContextMenu = /* @__PURE__ */ composeHeads(Menu, { m: { ContextMenu: html.ContextMenu } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [TabStrip] })` */
export const TabStrip = /* @__PURE__ */ composeHeads(browser, { m: { TabStrip: html.TabStrip } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Separator] })` */
export const Separator = /* @__PURE__ */ composeHeads(browser, { m: { Separator: html.Separator } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [FlexRow] })` */
export const FlexRow = /* @__PURE__ */ composeHeads(browser, { c: { FlexRow: html.FlexRow } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [FlexCol] })` */
export const FlexCol = /* @__PURE__ */ composeHeads(browser, { c: { FlexCol: html.FlexCol } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Div] })` */
export const Div = /* @__PURE__ */ composeHeads(browser, { c: { Div: html.Div } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Grid] })` */
export const Grid = /* @__PURE__ */ composeHeads(browser, { c: { Grid: html.Grid } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [GridRow] })` */
export const GridRow = /* @__PURE__ */ composeHeads(browser, { c: { GridRow: html.GridRow } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [GroupBox] })` */
export const GroupBox = /* @__PURE__ */ composeHeads(browser, { c: { GroupBox: html.GroupBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Expander] })` */
export const Expander = /* @__PURE__ */ composeHeads(browser, { c: { Expander: html.Expander } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Html] })` */
export const Html = /* @__PURE__ */ composeHeads(browser, { c: { Html: html.Html } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ButtonBar] })` */
export const ButtonBar = /* @__PURE__ */ composeHeads(browser, { c: { ButtonBar: html.ButtonBar } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [SplitPane] })` */
export const SplitPane = /* @__PURE__ */ composeHeads(Draggable, { c: { SplitPane: html.SplitPane } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Scroller] })` */
export const Scroller = /* @__PURE__ */ composeHeads(HScrollBar, VScrollBar, { c: { Scroller: html.Scroller } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Modal] })` */
export const Modal = /* @__PURE__ */ composeHeads(Button, { c: { Modal: html.Modal } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [TabPanels] })` */
export const TabPanels = /* @__PURE__ */ composeHeads(browser, { c: { TabPanels: html.TabPanels } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Tabs] })` */
export const Tabs = /* @__PURE__ */ composeHeads(TabPanels, TabStrip, { c: { Tabs: html.Tabs } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [TextBox] })` */
export const TextBox = /* @__PURE__ */ composeHeads(FieldEditorFrame, Button, Icon, { e: { TextBox: html.TextBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [TextArea] })` */
export const TextArea = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { TextArea: html.TextArea } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [NumberBox] })` */
export const NumberBox = /* @__PURE__ */ composeHeads(
    FieldEditorFrame, StepperButtons, { e: { NumberBox: html.NumberBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Slider] })` */
export const Slider = /* @__PURE__ */ composeHeads(FieldEditorFrame, Button, { e: { Slider: html.Slider } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Stepper] })` */
export const Stepper = /* @__PURE__ */ composeHeads(FieldEditorFrame, StepperButtons, Span, Button,
                                                      { e: { Stepper: html.Stepper } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [CheckBox] })` */
export const CheckBox = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { CheckBox: html.CheckBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Switch] })` */
export const Switch = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { Switch: html.Switch } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [RadioGroup] })` */
export const RadioGroup = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { RadioGroup: html.RadioGroup } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [SegmentedControl] })` */
export const SegmentedControl = /* @__PURE__ */ composeHeads(FieldEditorFrame,
    { e: { SegmentedControl: html.SegmentedControl } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ListBox] })` */
export const ListBox = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { ListBox: html.ListBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [Select] })` */
export const Select = /* @__PURE__ */ composeHeads(Popup, TextBox, ListBox, { e: { Select: html.Select } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  Installs the browser control as `e.Select`, without search.
 *  `initUi({ heads: [NativeSelect] })` */
export const NativeSelect = /* @__PURE__ */ composeHeads(FieldEditorFrame, { e: { Select: html.NativeSelect } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ComboBox] })` */
export const ComboBox = /* @__PURE__ */ composeHeads(Popup, ListBox, { e: { ComboBox: html.ComboBox } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [ToggleButtons] })` */
export const ToggleButtons = /* @__PURE__ */ composeHeads(
    FieldEditorFrame, { e: { ToggleButtons: html.ToggleButtons } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  `initUi({ heads: [CheckBoxGroup] })` */
export const CheckBoxGroup = /* @__PURE__ */ composeHeads(
    FieldEditorFrame, { e: { CheckBoxGroup: html.CheckBoxGroup } });

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  Add themes and nested styles with `initUi({ heads: [Button, Styles] })`. */
export const Styles = html.htmlStyles;

/** Use partial heads like this one in place of `htmlHead` to reduce bundle size.
 *  Translate the widgets' own phrases, such as "No matches", with
 *  `initUi({ heads: [Select, Translations] })`. */
export const Translations = {
    setUp: () => addDefaultTranslations(widgetTranslations),
} satisfies Head;
