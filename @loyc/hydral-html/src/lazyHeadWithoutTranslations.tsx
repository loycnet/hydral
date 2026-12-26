import { type Head, Icon, lazyWidget, reactive, type SelectProps } from '@loyc/hydral/react';
import { type AnyComponent, isSearchable } from '@loyc/hydral/impl';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './panels/Button.js';
import { CheckBox, Switch } from './value-editors/CheckBox.js';
import { NativeSelect, RadioGroup, SegmentedControl } from './value-editors/Choices.js';
import { useBrowserClipboard } from './basics/clipboard.js';
import { FieldEditorFrame } from './panels/FieldEditorFrame.js';
import type { htmlHeadWithoutTranslations } from './headWithoutTranslations.js';
import { Link } from './panels/Misc.js';
import { NumberBox, Slider } from './value-editors/NumberBox.js';
import { htmlSvg, Svg } from './panels/Svg.js';
import { TextArea, TextBox } from './value-editors/TextBox.js';
import { htmlStyles } from './css/themes.js';

// The other widgets. They start to load when the app's code does, not when a widget is first used,
// so that opening a menu, for example, need not wait for the network.
const largeHead = import('./headWithoutTranslations.js');
// If that fails, the widgets throw the error when they render, where an error boundary can catch it.
// Without this, it would also be an unhandled rejection in apps that show none of them.
largeHead.catch(() => {});
const LargeSelect = loadLater('e', 'Select');

/** `htmlLazyHead` without the translations of Hydral's own phrases (`widgetTranslations`). */
export const htmlLazyHeadWithoutTranslations = {
    s: htmlSvg,
    e: {
        TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl,
        Select: reactive<Widgets['e']['Select']>(function Select<T>(p: SelectProps<T>) {
            return (p.htmlNative ?? !isSearchable(p)) ? <NativeSelect {...p}/> : <LargeSelect {...p}/>;
        }),
        ...loadAllLater('e', ['Stepper', 'ListBox', 'ComboBox', 'ToggleButtons', 'CheckBoxGroup']),
    },
    c: {
        FlexRow, FlexCol, Div, Html,
        ...loadAllLater('c', ['Grid', 'GridRow', 'Tabs', 'TabPanels', 'SplitPane', 'Scroller', 'Popup', 'Modal',
                              'ButtonBar', 'GroupBox', 'Expander']),
    },
    m: {
        Button, FieldEditorFrame, Span, Heading, Link, Icon, Svg,
        ...loadAllLater('m', ['Image', 'MenuButton', 'ContextMenu', 'Draggable', 'HScrollBar', 'VScrollBar', 'InfoTip',
                              'StepperButtons', 'ProgressBar', 'Menu', 'TabStrip', 'Separator']),
    },
    rendersHtml: true,
    installTheme: htmlStyles.installTheme,
    useClipboard: useBrowserClipboard,
    setUp: htmlStyles.setUp,
} satisfies Head;

type Widgets = Pick<typeof htmlHeadWithoutTranslations, 'e' | 'c' | 'm'>;

function loadAllLater<R extends keyof Widgets, N extends keyof Widgets[R]>(registry: R, names: N[])
    : Pick<Widgets[R], N> {
    return Object.fromEntries(names.map(name => [name, loadLater(registry, name)])) as Pick<Widgets[R], N>;
}

function loadLater<R extends keyof Widgets, N extends keyof Widgets[R]>(registry: R, name: N): Widgets[R][N] {
    const load = async () => {
        const widgets: Widgets = (await largeHead).htmlHeadWithoutTranslations;
        return widgets[registry][name] as AnyComponent;
    };
    return lazyWidget(load) as Widgets[R][N];
}
