import type { Head } from '@holders/core/react';
import { htmlHead } from '@holders/html';

import { Button, ButtonBar } from './Button.js';
import { CheckBox, CheckBoxGroup, RadioGroup, SegmentedControl, Select, Switch, ToggleButtons } from './Choices.js';
import { Field } from './Field.js';
import { Expander, GroupBox } from './GroupBox.js';
import { ComboBox, ListBox } from './ListBox.js';
import { Menu } from './Menu.js';
import { Modal, Popup } from './Popup.js';
import { TabStrip } from './Tabs.js';
import { NumberBox, Slider, TextArea, TextBox } from './TextBox.js';

/** The MUI head of `@holders`, for `initUi({ heads: htmlMuiHead })`: every widget of `htmlHead`,
 *  with those that MUI has replaced by widgets made of MUI components (see docs/widgets.md). */
export const htmlMuiHead = {
    ...htmlHead,
    e: { ...htmlHead.e, TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl, Select,
         ListBox, ComboBox, ToggleButtons, CheckBoxGroup },
    c: { ...htmlHead.c, Popup, Modal, ButtonBar, GroupBox, Expander },
    m: { ...htmlHead.m, Button, Field, Menu, TabStrip },
} satisfies Head;
