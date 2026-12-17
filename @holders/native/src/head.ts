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

/** The widgets of the React Native head, for `installHead(nativeHead)` from `@holders/core/react`. */
export const nativeHead = {
    e: { TextBox, TextArea, NumberBox, CheckBox, Switch, Select,
         RadioGroup, SegmentedControl, ToggleButtons, CheckBoxGroup },
    c: { FlexRow, FlexCol, Popup,
         ButtonBar, GroupBox, Expander },
    m: { Button, Field, InfoTip, Span,
         Separator },
} satisfies Head;
