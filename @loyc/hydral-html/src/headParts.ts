import { Icon, Stepper, type Head } from '@loyc/hydral/react';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './panels/Button.js';
import { ButtonBar } from './panels/ButtonBar.js';
import { CheckBox, Switch } from './value-editors/CheckBox.js';
import { useBrowserClipboard } from './basics/clipboard.js';
import { RadioGroup, SegmentedControl, Select } from './value-editors/Choices.js';
import { ComboBox } from './value-editors/ComboBox.js';
import { Draggable } from './panels/Draggable.js';
import { FieldEditorFrame } from './panels/FieldEditorFrame.js';
import { Grid, GridRow } from './panels/Grid.js';
import { Expander, GroupBox, Separator } from './panels/GroupBox.js';
import { InfoTip } from './popups/InfoTip.js';
import { ListBox } from './value-editors/ListBox.js';
import { ContextMenu, Menu, MenuButton } from './popups/Menu.js';
import { Image, Link, ProgressBar } from './panels/Misc.js';
import { Modal } from './popups/Modal.js';
import { CheckBoxGroup, ToggleButtons } from './value-editors/MultiChoices.js';
import { NumberBox, Slider, StepperButtons } from './value-editors/NumberBox.js';
import { Popup } from './popups/Popup.js';
import { HScrollBar, Scroller, VScrollBar } from './panels/Scroller.js';
import { SplitPane } from './panels/SplitPane.js';
import { htmlSvg, Svg } from './panels/Svg.js';
import { TabPanels, Tabs, TabStrip } from './panels/Tabs.js';
import { TextArea, TextBox } from './value-editors/TextBox.js';
import { htmlStyles } from './css/themes.js';

/** The widgets of the HTML head that a head for a design system (such as `htmlMuiHead`) can
 *  borrow without bundling the HTML head's controls: layout (including grids), scrolling,
 *  dragging, SVG, icons and images, widgets made of other widgets (`Stepper`, `Tabs`,
 *  `MenuButton`, `ContextMenu`), themes, and the browser's clipboard. */
export const htmlStructureHead = {
    s: htmlSvg,
    e: { Stepper },
    c: { FlexRow, FlexCol, Div, Grid, GridRow, Tabs, TabPanels, SplitPane, Scroller, Html },
    m: { Span, Heading, Svg, Icon, Image, MenuButton, ContextMenu, Draggable, HScrollBar, VScrollBar },
    rendersHtml: true,
    installTheme: htmlStyles.installTheme,
    useClipboard: useBrowserClipboard,
    setUp: htmlStyles.setUp,
} satisfies Head;

/** The controls of the HTML head: the widgets that a head for a design system replaces with its
 *  own, such as editors, buttons, fields, progress bars, links, overlays, menus and boxes. */
export const htmlControlsHead = {
    e: { TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl, Select,
         ListBox, ComboBox, ToggleButtons, CheckBoxGroup },
    c: { Popup, Modal, ButtonBar, GroupBox, Expander },
    m: { Button, FieldEditorFrame, InfoTip, StepperButtons, ProgressBar, Link, Menu, TabStrip, Separator },
} satisfies Head;
