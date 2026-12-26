import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import { Icon, Stepper, type Head } from '@loyc/hydral/react';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './Button.js';
import { CheckBox, Switch } from './CheckBox.js';
import { useNativeClipboard } from './clipboard.js';
import { FieldEditorFrame } from './FieldEditorFrame.js';
import { Grid, GridRow } from './Grid.js';
import { NumberBox, StepperButtons } from './NumberBox.js';
import { InfoTip, Popup } from './Popup.js';
import { Select } from './Select.js';
import { TextArea, TextBox } from './TextBox.js';

import { ButtonBar } from './ButtonBar.js';
import { CheckBoxGroup, RadioGroup, SegmentedControl, ToggleButtons } from './Choices.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { ContextMenu, Menu, MenuButton } from './Menu.js';
import { Image, Link, ProgressBar } from './Misc.js';
import { Modal } from './Modal.js';
import { TabPanels, Tabs, TabStrip } from './Tabs.js';
import { ComboBox } from './ComboBox.js';
import { ListBox } from './ListBox.js';
import { Draggable } from './Draggable.js';
import { Slider } from './NumberBox.js';
import { HScrollBar, Scroller, VScrollBar } from './Scroller.js';
import { SplitPane } from './SplitPane.js';
import { installTheme } from './styling.js';
import { nativeSvg, Svg } from './Svg.js';

/** The widgets of the React Native head, for `initUi({ heads: nativeHead })` from `@loyc/hydral/react`. */
export const nativeHead = {
    s: nativeSvg,
    e: { TextBox, TextArea, NumberBox, Stepper, CheckBox, Switch, Select,
         RadioGroup, SegmentedControl, ToggleButtons, CheckBoxGroup,
         ListBox, ComboBox,
         Slider },
    c: { FlexRow, FlexCol, Div, Grid, GridRow, Popup,
         ButtonBar, GroupBox, Expander,
         Modal, TabPanels, Tabs,
         SplitPane, Scroller, Html },
    m: { Button, FieldEditorFrame, InfoTip, Span, Heading, Svg, Icon, StepperButtons,
         ProgressBar, Image, Link, Separator,
         Menu, MenuButton, ContextMenu, TabStrip,
         Draggable, HScrollBar, VScrollBar },
    rendersHtml: false,
    installTheme,
    useClipboard: useNativeClipboard,
    setUp: () => addDefaultTranslations(widgetTranslations),
} satisfies Head;
