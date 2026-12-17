import type { Head } from '@holders/core/react';

import { Button, FlexCol, FlexRow, Span } from './Button.js';
import { CheckBox, Switch } from './CheckBox.js';
import { Field } from './Field.js';
import { NumberBox } from './NumberBox.js';
import { InfoTip, Popup } from './Popup.js';
import { Select } from './Select.js';
import { TextArea, TextBox } from './TextBox.js';

import { ButtonBar } from './ButtonBar.js';
import { CheckBoxGroup, RadioGroup, SegmentedControl, ToggleButtons } from './Choices.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { ContextMenu, Menu, MenuButton } from './Menu.js';
import { Modal } from './Modal.js';
import { TabPanels, Tabs, TabStrip } from './Tabs.js';
import { ComboBox } from './ComboBox.js';
import { ListBox } from './ListBox.js';

/** The widgets of the React Native head, for `installHead(nativeHead)` from `@holders/core/react`. */
export const nativeHead = {
    e: { TextBox, TextArea, NumberBox, CheckBox, Switch, Select,
         RadioGroup, SegmentedControl, ToggleButtons, CheckBoxGroup,
         ListBox, ComboBox },
    c: { FlexRow, FlexCol, Popup,
         ButtonBar, GroupBox, Expander,
         Modal, TabPanels, Tabs },
    m: { Button, Field, InfoTip, Span,
         Separator,
         Menu, MenuButton, ContextMenu, TabStrip },
} satisfies Head;
