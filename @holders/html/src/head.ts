import type { Head } from '@holders/core/react';

import { Button, FlexCol, FlexRow } from './Button.js';
import { CheckBox, Switch } from './CheckBox.js';
import { RadioGroup, SegmentedControl, Select } from './Choices.js';
import { Field } from './Field.js';
import { InfoTip } from './InfoTip.js';
import { NumberBox, Slider } from './NumberBox.js';
import { TextArea, TextBox } from './TextBox.js';

/** The widgets of the HTML head, for `installHead(htmlHead)` from `@holders/core/react`. */
export const htmlHead = {
    e: { TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl, Select },
    c: { FlexRow, FlexCol },
    m: { Button, Field, InfoTip },
} satisfies Head;
