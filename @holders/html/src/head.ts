import { Stepper, type Head } from '@holders/core/react';

import { Button, Div, FlexCol, FlexRow, Html, Span } from './Button.js';
import { ButtonBar } from './ButtonBar.js';
import { CheckBox, Switch } from './CheckBox.js';
import { RadioGroup, SegmentedControl, Select } from './Choices.js';
import { ComboBox } from './ComboBox.js';
import { Draggable } from './Draggable.js';
import { Field } from './Field.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { InfoTip } from './InfoTip.js';
import { ListBox } from './ListBox.js';
import { ContextMenu, Menu, MenuButton } from './Menu.js';
import { Modal } from './Modal.js';
import { CheckBoxGroup, ToggleButtons } from './MultiChoices.js';
import { NumberBox, Slider, StepperButtons } from './NumberBox.js';
import { Popup } from './Popup.js';
import { HScrollBar, Scroller, VScrollBar } from './Scroller.js';
import { SplitPane } from './SplitPane.js';
import { htmlSvg, Svg } from './Svg.js';
import { TabPanels, Tabs, TabStrip } from './Tabs.js';
import { TextArea, TextBox } from './TextBox.js';

/** The widgets of the HTML head, for `initUi({ heads: htmlHead })` from `@holders/core/react`. */
export const htmlHead = {
    s: htmlSvg,
    e: { TextBox, TextArea, NumberBox, Slider, Stepper, CheckBox, Switch, RadioGroup, SegmentedControl, Select,
         ListBox, ComboBox, ToggleButtons, CheckBoxGroup },
    c: { FlexRow, FlexCol, Div,
         Popup, Modal, Tabs, TabPanels, ButtonBar,
         SplitPane, Scroller, GroupBox, Expander, Html },
    m: { Button, Field, InfoTip, Span, Svg, StepperButtons,
         Menu, MenuButton, ContextMenu, TabStrip,
         Draggable, Separator, HScrollBar, VScrollBar },
    rendersHtml: true,
} satisfies Head;
