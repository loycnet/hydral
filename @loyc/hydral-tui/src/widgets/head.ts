import { addDefaultTranslations, colorTranslations, widgetTranslations } from '@loyc/hydral';
import { Stepper, type Head, type TextClipboard } from '@loyc/hydral/react';

import { useTuiSession } from '../host/session.js';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Icon, Span } from './Button.js';
import { CheckBox, CheckBoxGroup, RadioGroup, SegmentedControl, Switch, ToggleButtons } from './CheckBox.js';
import { ColorBar, ColorWheel } from './Colors.js';
import { FieldEditorFrame } from './FieldEditorFrame.js';
import { layoutWidgets } from './layoutWidgets.js';
import { Image, Link, ProgressBar } from './Misc.js';
import { NumberBox, Slider, StepperButtons } from './NumberBox.js';
import { overlayWidgets } from './overlayWidgets.js';
import { InfoTip, Popup } from './Popup.js';
import { installTheme } from './styling.js';
import { TextArea, TextBox } from './TextBox.js';

/** The basic widgets: containers, text, icons, buttons, editors, progress bars, images and links,
 *  and the parts of a color picker that the plain ones draw with `m.Svg`. */
const basicWidgets = {
    e: { TextBox, TextArea, NumberBox, Stepper, Slider, CheckBox, Switch, RadioGroup, SegmentedControl, ToggleButtons,
         CheckBoxGroup, ColorWheel, ColorBar },
    c: { FlexRow, FlexCol, Div, Popup, Html },
    m: { Button, FieldEditorFrame, InfoTip, Span, Heading, Icon, StepperButtons, ProgressBar, Image, Link },
} satisfies Head;

/** The widgets of the terminal head, for `initUi({ heads: tuiHead })` from `@loyc/hydral/react`. */
export const tuiHead = {
    e: { ...basicWidgets.e, ...overlayWidgets.e, ...layoutWidgets.e },
    c: { ...basicWidgets.c, ...overlayWidgets.c, ...layoutWidgets.c },
    m: { ...basicWidgets.m, ...overlayWidgets.m, ...layoutWidgets.m },
    s: layoutWidgets.s,
    rendersHtml: false,
    installTheme,
    useClipboard: useTerminalClipboard,
    setUp() {
        addDefaultTranslations(widgetTranslations);
        addDefaultTranslations(colorTranslations); // for its ColorWheel and ColorBar
    },
} satisfies Head;

/** Gets the clipboard of the terminal that shows the calling component (OSC 52). */
function useTerminalClipboard(): TextClipboard {
    return useTuiSession().session.clipboard;
}
