import { Icon, Stepper, type Head } from '@loyc/hydral/react';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './Button.js';
import { ButtonBar } from './ButtonBar.js';
import { CheckBox, Switch } from './CheckBox.js';
import { useBrowserClipboard } from './clipboard.js';
import { RadioGroup, SegmentedControl, Select } from './Choices.js';
import { ComboBox } from './ComboBox.js';
import { Draggable } from './Draggable.js';
import { FieldEditorFrame } from './FieldEditorFrame.js';
import { Grid, GridRow } from './Grid.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { InfoTip } from './InfoTip.js';
import { ListBox } from './ListBox.js';
import { ContextMenu, Menu, MenuButton } from './Menu.js';
import { Image, Link, ProgressBar } from './Misc.js';
import { Modal } from './Modal.js';
import { CheckBoxGroup, ToggleButtons } from './MultiChoices.js';
import { NumberBox, Slider, StepperButtons } from './NumberBox.js';
import { Popup } from './Popup.js';
import { HScrollBar, Scroller, VScrollBar } from './Scroller.js';
import { SplitPane } from './SplitPane.js';
import { htmlSvg, Svg } from './Svg.js';
import { TabPanels, Tabs, TabStrip } from './Tabs.js';
import { TextArea, TextBox } from './TextBox.js';
import { htmlStyles } from './themes.js';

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
