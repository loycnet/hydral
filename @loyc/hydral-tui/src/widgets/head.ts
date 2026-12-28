import { addDefaultTranslations, colorTranslations, widgetTranslations, type HeadClipboard } from '@loyc/hydral';
import { Stepper, type Head } from '@loyc/hydral/react';

import { getOnlySession, useTuiSession } from '../host/session.js';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Icon, Span } from './panels/Button.js';
import { CheckBox, CheckBoxGroup, RadioGroup, SegmentedControl, Switch, ToggleButtons } from './value-editors/CheckBox.js';
import { ColorBar, ColorWheel } from './value-editors/Colors.js';
import { FieldEditorFrame } from './panels/FieldEditorFrame.js';
import { layoutWidgets } from './layoutWidgets.js';
import { Image, Link, ProgressBar } from './panels/Misc.js';
import { NumberBox, Slider, StepperButtons } from './value-editors/NumberBox.js';
import { overlayWidgets } from './overlayWidgets.js';
import { InfoTip, Popup } from './popups/Popup.js';
import { installTheme } from './css/styling.js';
import { TextArea, TextBox } from './value-editors/TextBox.js';

/** The basic widgets: containers, text, icons, buttons, editors, progress bars, images and links,
 *  and the parts of a color picker that the plain ones draw with `m.Svg`. */
const basicWidgets = {
    e: { TextBox, TextArea, NumberBox, Stepper, Slider, CheckBox, Switch, RadioGroup, SegmentedControl, ToggleButtons,
         CheckBoxGroup, ColorWheel, ColorBar },
    c: { FlexRow, FlexCol, Div, Popup, Html },
    m: { Button, FieldEditorFrame, InfoTip, Span, Heading, Icon, StepperButtons, ProgressBar, Image, Link },
} satisfies Head;

/** The clipboard of the terminal for code outside components (`copyToClipboard`). In a process that
 *  serves several terminals, it cannot tell whose is meant, so it does nothing. */
const onlyTerminalClipboard: HeadClipboard = {
    writeText(text) {
        getOnlySession()?.clipboard.writeText(text);
    },
    readText: async () => getOnlySession()?.clipboard.readText(),
};

/** The widgets of the terminal head, for `initUi({ heads: tuiHead })` from `@loyc/hydral/react`. */
export const tuiHead = {
    e: { ...basicWidgets.e, ...overlayWidgets.e, ...layoutWidgets.e },
    c: { ...basicWidgets.c, ...overlayWidgets.c, ...layoutWidgets.c },
    m: { ...basicWidgets.m, ...overlayWidgets.m, ...layoutWidgets.m },
    s: layoutWidgets.s,
    rendersHtml: false,
    installTheme,
    clipboard: onlyTerminalClipboard,
    useClipboard: useTerminalClipboard,
    setUp() {
        addDefaultTranslations(widgetTranslations);
        addDefaultTranslations(colorTranslations); // for its ColorWheel and ColorBar
    },
} satisfies Head;

/** Gets the clipboard of the terminal that shows the calling component (OSC 52). */
function useTerminalClipboard(): HeadClipboard {
    return useTuiSession().session.clipboard;
}
