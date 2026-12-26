import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import type { Head } from '@loyc/hydral/react';
import { htmlStructureHead, InfoTip, Separator, StepperButtons } from '@loyc/hydral-html';

import { Button, ButtonBar } from './panels/Button.js';
import { CheckBox, CheckBoxGroup, RadioGroup, SegmentedControl, Select, Switch, ToggleButtons } from './value-editors/Choices.js';
import { FieldEditorFrame } from './panels/FieldEditorFrame.js';
import { Expander, GroupBox } from './panels/GroupBox.js';
import { ComboBox, ListBox } from './value-editors/ListBox.js';
import { Menu } from './popups/Menu.js';
import { Link, ProgressBar } from './panels/Misc.js';
import { Modal, Popup } from './popups/Popup.js';
import { TabStrip } from './panels/Tabs.js';
import { NumberBox, Slider, TextArea, TextBox } from './value-editors/TextBox.js';

/** The MUI head of `@loyc/hydral`, for `initUi({ heads: htmlMuiHead })`: `htmlStructureHead` and a few
 *  controls of `htmlHead` (InfoTip, Separator, StepperButtons), with widgets made of MUI components
 *  in place of the HTML head's other controls (docs/design/widgets.md). It leaves out `htmlHead`
 *  itself, so that bundles do not carry the HTML controls that it replaces. */
export const htmlMuiHead = {
    ...htmlStructureHead,
    e: { ...htmlStructureHead.e, TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl,
         Select, ListBox, ComboBox, ToggleButtons, CheckBoxGroup },
    c: { ...htmlStructureHead.c, Popup, Modal, ButtonBar, GroupBox, Expander },
    m: { ...htmlStructureHead.m, InfoTip, Separator, StepperButtons, Button, FieldEditorFrame, ProgressBar, Link, Menu,
         TabStrip },
    setUp() {
        htmlStructureHead.setUp();
        addDefaultTranslations(widgetTranslations);
    },
} satisfies Head;
