import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import { Icon, Stepper, type Head } from '@loyc/hydral/react';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './panels/Button.js';
import { CheckBox, Switch } from './value-editors/CheckBox.js';
import { useNativeClipboard } from './basics/clipboard.js';
import { FieldEditorFrame } from './panels/FieldEditorFrame.js';
import { Grid, GridRow } from './panels/Grid.js';
import { NumberBox, StepperButtons } from './value-editors/NumberBox.js';
import { InfoTip, Popup } from './popups/Popup.js';
import { Select } from './value-editors/Select.js';
import { TextArea, TextBox } from './value-editors/TextBox.js';

import { ButtonBar } from './panels/ButtonBar.js';
import { CheckBoxGroup, RadioGroup, SegmentedControl, ToggleButtons } from './value-editors/Choices.js';
import { Expander, GroupBox, Separator } from './panels/GroupBox.js';
import { ContextMenu, Menu, MenuButton } from './popups/Menu.js';
import { Image, Link, ProgressBar } from './panels/Misc.js';
import { Modal } from './popups/Modal.js';
import { TabPanels, Tabs, TabStrip } from './panels/Tabs.js';
import { ComboBox } from './value-editors/ComboBox.js';
import { ListBox } from './value-editors/ListBox.js';
import { Draggable } from './panels/Draggable.js';
import { Slider } from './value-editors/NumberBox.js';
import { HScrollBar, Scroller, VScrollBar } from './panels/Scroller.js';
import { SplitPane } from './panels/SplitPane.js';
import { installTheme } from './css/styling.js';
import { nativeSvg, Svg } from './panels/Svg.js';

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
