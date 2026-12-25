import {
    Icon, isSearchable, lazyWidget, reactive, type AnyComponent, type Head, type SelectProps,
} from '@loyc/hydral/react';

import { Button, Div, FlexCol, FlexRow, Heading, Html, Span } from './Button.js';
import { CheckBox, Switch } from './CheckBox.js';
import { NativeSelect, RadioGroup, SegmentedControl } from './Choices.js';
import { useBrowserClipboard } from './clipboard.js';
import { Field } from './Field.js';
import type { htmlHead } from './head.js';
import { Link } from './Misc.js';
import { NumberBox, Slider } from './NumberBox.js';
import { htmlSvg, Svg } from './Svg.js';
import { TextArea, TextBox } from './TextBox.js';
import { htmlStyles } from './themes.js';

// The other widgets. They start to load when the app's code does, not when a widget is first used,
// so that opening a menu, for example, need not wait for the network.
const largeHead = import('./head.js');
// If that fails, the widgets throw the error when they render, where an error boundary can catch it.
// Without this, it would also be an unhandled rejection in apps that show none of them.
largeHead.catch(() => {});
const LargeSelect = loadLater('e', 'Select');

/** `htmlHead` in two parts: the page first loads the common widgets, those that a form is made of,
 *  and meanwhile the others, which show nothing until they have loaded. Bundlers that cannot split
 *  code, such as Metro, put both in one bundle. */
export const htmlLazyHead = {
    s: htmlSvg,
    e: {
        TextBox, TextArea, NumberBox, Slider, CheckBox, Switch, RadioGroup, SegmentedControl,
        Select: reactive<typeof htmlHead.e.Select>(function Select<T>(p: SelectProps<T>) {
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
        Button, Field, Span, Heading, Link, Icon, Svg, ...htmlStyles.m,
        ...loadAllLater('m', ['Image', 'MenuButton', 'ContextMenu', 'Draggable', 'HScrollBar', 'VScrollBar', 'InfoTip',
                              'StepperButtons', 'ProgressBar', 'Menu', 'TabStrip', 'Separator']),
    },
    rendersHtml: true,
    useClipboard: useBrowserClipboard,
    setUp: htmlStyles.setUp,
} satisfies Head;

type Widgets = Pick<typeof htmlHead, 'e' | 'c' | 'm'>;

function loadAllLater<R extends keyof Widgets, N extends keyof Widgets[R]>(registry: R, names: N[])
    : Pick<Widgets[R], N> {
    return Object.fromEntries(names.map(name => [name, loadLater(registry, name)])) as Pick<Widgets[R], N>;
}

function loadLater<R extends keyof Widgets, N extends keyof Widgets[R]>(registry: R, name: N): Widgets[R][N] {
    const load = async () => {
        const widgets: Widgets = (await largeHead).htmlHead;
        return widgets[registry][name] as AnyComponent;
    };
    return lazyWidget(load) as Widgets[R][N];
}
