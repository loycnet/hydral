import { createElement, lazy, Suspense, type ReactNode } from 'react';

import { isElementCreationReplaced, replaceElementCreation } from '../jsx/global.js';
import { setLanguage, setTranslators, type Translator } from '../translation.js';
import { installReactivityAdapter, type AnyComponent, type ReactivityAdapter } from './reactivity.js';

import type {
    CheckBoxProps, FullButtonBarProps, FullButtonProps, FullContextMenuProps, FullFieldFrameProps, FullFlexProps,
    FullDivProps, FullHeadingProps, FullHtmlProps, FullImageProps, FullInfoTipProps, FullLinkProps, FullMenuButtonProps,
    FullIconProps, FullSpanProps, FullMenuProps, FullModalProps, FullPopupProps, FullProgressBarProps,
    FullStepperButtonsProps, FullTabPanelsProps, FullTabsProps, FullTabStripProps, NumberBoxProps, StepperProps,
    RadioGroupProps, SegmentedControlProps, SelectProps, SliderProps, SwitchProps, TextAreaProps, TextBoxProps,
    CheckBoxGroupProps, ComboBoxProps, ListBoxProps, MultiListBoxProps, ToggleButtonsProps,
} from './contracts.js';
import type {
    FullDraggableProps, FullExpanderProps, FullGridProps, FullGridRowProps, FullGroupBoxProps, FullScrollBarProps,
    FullScrollerProps, FullSeparatorProps, FullSplitPaneProps,
} from './layoutContracts.js';
import type { SvgElements, SvgImplementations, SvgProps } from './svg.js';

// The widget registries. Head-neutral code renders `<e.TextBox .../>`, and the widgets of the head
// that `initUi()` installed appear. Library widgets also reach each other through these
// registries, so that replacing an entry (`e.TextBox = MyTextBox`) affects every widget that
// uses it. Packages can add widgets by augmenting Editors, Containers or Misc;
// added entries should be optional, since not every head provides them. "Plain" widgets, made only
// of registry widgets, are the exception: their modules (such as `@loyc/hydra/react/dateBox`) add
// a required entry and fill it with a default (see `setRegistryDefaults`) when imported.

/** Widgets that edit a value in a holder. */
export interface Editors {
    TextBox<T = string>(props: TextBoxProps<T>): ReactNode;
    TextArea<T = string>(props: TextAreaProps<T>): ReactNode;
    /** A text box for a number, with an optional unit. `value` stays in the base unit (cubic meters
     *  below) whatever unit the user sees and types.
     *  @example
     *  ```tsx demo
     *  import { Unit } from '@loyc/hydra';
     *
     *  const volume = useHeldState(1.5);
     *  return <e.NumberBox label="Volume" value={volume} unit={new Unit('L', 1000)} min={0} step={0.1}/>;
     *  ``` */
    NumberBox<T extends number | undefined = number>(props: NumberBoxProps<T>): ReactNode;
    Slider<T extends number | undefined = number>(props: SliderProps<T>): ReactNode;
    /** The value of a number holder, after buttons that step it (see `Stepper` in this package,
     *  which heads install). */
    Stepper<T extends number | undefined = number>(props: StepperProps<T>): ReactNode;
    CheckBox(props: CheckBoxProps): ReactNode;
    Switch(props: SwitchProps): ReactNode;
    RadioGroup<T>(props: RadioGroupProps<T>): ReactNode;
    SegmentedControl<T>(props: SegmentedControlProps<T>): ReactNode;
    /** A drop-down list of options to choose one of.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere');
     *  return <e.Select label="Shape" value={shape} options={['cylinder', 'sphere', 'box']}/>;
     *  ``` */
    Select<T>(props: SelectProps<T>): ReactNode;

    /** A list of options to choose one of or, if `multiple`, any number of. */
    ListBox<T>(props: ListBoxProps<T>): ReactNode;
    ListBox<T>(props: MultiListBoxProps<T>): ReactNode;
    /** A text box whose options are suggestions, listed while they match the text. */
    ComboBox<T = string>(props: ComboBoxProps<T>): ReactNode;
    /** Joined push buttons, of which any number can be pressed. */
    ToggleButtons<T>(props: ToggleButtonsProps<T>): ReactNode;
    CheckBoxGroup<T>(props: CheckBoxGroupProps<T>): ReactNode;
}

/** Widgets that contain and arrange other widgets. */
export interface Containers {
    FlexRow(props: FullFlexProps): ReactNode;
    FlexCol(props: FullFlexProps): ReactNode;
    /** A container with `display: block`: inline children (text, `m.Span`s) flow in paragraphs
     *  and block children stack, as in an HTML `<div>`. */
    Div(props: FullDivProps): ReactNode;
    /** Cells in columns, as in a CSS grid, standing in for HTML's `<table>` (see `GridProps`).
     *  @example
     *  ```tsx demo
     *  <c.Grid columns="auto 1fr" style={{ gap: 10 }}>
     *      <m.Span>Tank 7</m.Span> <m.Span>1500 L</m.Span>
     *      <m.Span>Tank 8</m.Span> <m.Span>320 L</m.Span>
     *  </c.Grid>
     *  ``` */
    Grid(props: FullGridProps): ReactNode;
    /** A row of a Grid, whose children are its cells. */
    GridRow(props: FullGridRowProps): ReactNode;

    /** Content shown above the page, next to an anchor, until the user closes it. */
    Popup(props: FullPopupProps): ReactNode;
    Modal(props: FullModalProps): ReactNode;
    /** A TabStrip (`m.TabStrip`) and the TabPanels of its tabs. */
    Tabs(props: FullTabsProps): ReactNode;
    TabPanels(props: FullTabPanelsProps): ReactNode;
    ButtonBar(props: FullButtonBarProps): ReactNode;

    SplitPane(props: FullSplitPaneProps): ReactNode;
    /** A scrolling area with adornments over its edges. */
    Scroller(props: FullScrollerProps): ReactNode;
    GroupBox(props: FullGroupBoxProps): ReactNode;
    Expander(props: FullExpanderProps): ReactNode;

    /** The escape hatch to HTML features outside the widgets, such as floats, iframes, terminals
     *  and DOM refs: renders its `children` in heads that render to the DOM (see `isHtmlHead`),
     *  and its `fallback` in others. */
    Html(props: FullHtmlProps): ReactNode;
}

/** Other widgets. */
export interface Misc {
    Button(props: FullButtonProps): ReactNode;
    /** The frame around an editor's control: its label, adornments, InfoTip and message. */
    Field(props: FullFieldFrameProps): ReactNode;
    InfoTip(props: FullInfoTipProps): ReactNode;
    /** A run of text; use it instead of HTML elements such as `<span>` (see `SpanProps`). */
    Span(props: FullSpanProps): ReactNode;
    /** The heading of a section, like HTML's `<h1>`...`<h6>` (see `HeadingProps`). */
    Heading(props: FullHeadingProps): ReactNode;
    /** An SVG surface whose children come from the `s` registry. */
    Svg(props: SvgProps): ReactNode;
    /** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`). */
    StepperButtons(props: FullStepperButtonsProps): ReactNode;
    /** A bar that fills as a task progresses, like HTML's `<progress>` (see `ProgressBarProps`). */
    ProgressBar(props: FullProgressBarProps): ReactNode;
    /** A picture from a URL, like HTML's `<img>` (see `ImageProps`). */
    Image(props: FullImageProps): ReactNode;
    /** Content that opens a URL when clicked, like HTML's `<a href>` (see `LinkProps`). */
    Link(props: FullLinkProps): ReactNode;
    /** A small picture in the color of the text, such as a Material icon (see `IconProps`). */
    Icon(props: FullIconProps): ReactNode;

    Menu(props: FullMenuProps): ReactNode;
    MenuButton(props: FullMenuButtonProps): ReactNode;
    ContextMenu(props: FullContextMenuProps): ReactNode;
    TabStrip(props: FullTabStripProps): ReactNode;

    Draggable(props: FullDraggableProps): ReactNode;
    Separator(props: FullSeparatorProps): ReactNode;
    HScrollBar(props: FullScrollBarProps): ReactNode;
    VScrollBar(props: FullScrollBarProps): ReactNode;
}

/** The widgets of a head, for `initUi()`. */
export interface Head {
    e?: Partial<Editors>;
    c?: Partial<Containers>;
    m?: Partial<Misc>;
    s?: Partial<SvgImplementations>;
    /** Whether the head renders to the DOM, so that its `c.Html` renders HTML elements (see
     *  `isHtmlHead`). Leave it out in a set of add-on widgets or overrides. */
    rendersHtml?: boolean;
    /** Gets the clipboard for `useClipboard()`: a hook, since one terminal-head process serves many
     *  terminals, each with its own clipboard. */
    useClipboard?(): TextClipboard;
}

/** The text of the clipboard of the user's machine, from `useClipboard()`. */
export interface TextClipboard {
    /** Puts text on the clipboard where the platform allows it. It does not report success, since a
     *  terminal never says whether it took the text. */
    writeText(text: string): void;
    /** Gets the clipboard's text, or undefined where it cannot: where the platform, the terminal or
     *  the user refuses, or (in a terminal) when no answer comes soon. */
    readText(): Promise<string | undefined>;
}

/** The registry entries that throw until something fills them (declared before the registries,
 *  which fill it). */
const stubs = new WeakSet<object>();

export const e: Editors = makeRegistry('e', ['TextBox', 'TextArea', 'NumberBox', 'Slider', 'Stepper', 'CheckBox',
                                             'Switch', 'RadioGroup', 'SegmentedControl', 'Select',
                                             'ListBox', 'ComboBox', 'ToggleButtons', 'CheckBoxGroup'],
                                       // Plain widgets
                                       ['DateBox', 'TimeBox', 'DateTimeBox', 'PresetColors', 'ColorWheel', 'ColorBar',
                                        'ColorChoice', 'ColorSelect']);
export const c: Containers = makeRegistry('c', ['FlexRow', 'FlexCol', 'Div', 'Grid', 'GridRow',
                                                'Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar',
                                                'SplitPane', 'Scroller', 'GroupBox', 'Expander', 'Html']);
export const m: Misc = makeRegistry('m', ['Button', 'Field', 'InfoTip', 'Span', 'Heading', 'Svg', 'StepperButtons',
                                         'ProgressBar', 'Image', 'Link', 'Icon',
                                         'Menu', 'MenuButton', 'ContextMenu', 'TabStrip',
                                         'Draggable', 'Separator', 'HScrollBar', 'VScrollBar']);

/** SVG children of `m.Svg`. Use these entries in JSX, as a head can supply a tag or a component. */
export const s: SvgElements = makeRegistry('s', [
    'G', 'Path', 'Circle', 'Rect', 'Ellipse', 'Line', 'Polyline', 'Polygon', 'Text', 'TSpan', 'TextPath', 'Image',
    'Defs', 'Symbol', 'Use', 'ClipPath', 'Mask', 'Pattern', 'LinearGradient', 'RadialGradient', 'Stop',
]);

let rendersHtml = false;
/** The `useClipboard` of the last head given to `initUi` that has one. */
let useHeadClipboard = (): TextClipboard => noClipboard;
const noClipboard: TextClipboard = { writeText() {}, readText: async () => undefined };

/** What `initUi` sets up. Each setting left out stays as it was. */
export interface UiSettings {
    /** Heads, or sets of add-on widgets or overrides such as `{ e: { TextBox: MyTextBox } }`, put
     *  in the `e`, `c`, `m` and `s` registries in order, so that later ones replace entries of
     *  earlier ones. */
    heads?: Head | readonly Head[];
    /** The reactivity adapter, installed with `installReactivityAdapter`. */
    reactivity?: ReactivityAdapter;
    /** The user's language, installed with `setLanguage` before the translators. */
    language?: string;
    /** The translators that `t` asks, in order, replacing those installed before (see
     *  `setTranslators`). */
    translators?: readonly Translator[];
    /** Replaces React's `createElement`, `jsx`, `jsxs` and `jsxDEV`, for the whole app, with
     *  functions that turn the lowercase tags of `@loyc/hydra/jsx` (`<b>`, `<div>`, `<br/>`...)
     *  into widgets, so that HTML-like elements work in heads that cannot render HTML even where
     *  libraries create them; false puts React's functions back. Only for heads that do not render
     *  HTML: `initUi` rejects an HTML head while this is enabled (see `isHtmlHead`). Unlike
     *  `@loyc/hydra/jsx`, it leaves unsupported props unchecked, even in development builds.
     *  Pitfalls:
     *
     *  1. Code that inspects elements, such as a library that checks `element.type === 'b'`,
     *     sees widgets instead of tags.
     *  2. It is for apps whose UI is made of these widgets: in the HTML head, it would turn the
     *     `<div>`s of other components into `c.Div`s. It also breaks React Native for Web, whose
     *     `View` renders a `<div>`.
     *  3. It reaches calls through React's CommonJS exports and default imports. Node ESM named
     *     imports, Babel wildcard imports, destructuring and some bundlers copy the functions:
     *     copies made before `initUi` keep the originals; copies made while enabled stay wrapped
     *     after disabling. Read-only exports make `initUi` throw. Separate copies of React or
     *     its JSX runtime are unaffected.
     *  4. Elements created before `initUi` runs, such as JSX at the top level of a module, keep
     *     their tags.
     *  5. Every element of the app costs a type check, and each tag (including React Native's
     *     host components, such as `'RCTView'`) a `Map` lookup.
     *  6. React DevTools show the widgets instead of the tags.
     *  7. Tests that turn it on must turn it off (`false`) afterwards, since React's module is
     *     shared by the tests that run after them.
     *  8. Only the tags of `JSX.IntrinsicElements` become widgets. Other HTML tags still cannot
     *     render in a native head, and widgets do not reproduce DOM refs or every HTML prop,
     *     style or event behavior. Unsupported props are passed through, not removed. */
    globallyReplaceElementCreation?: boolean;
}

/** Sets up the widgets: puts the widgets of heads in the registries and installs a reactivity
 *  adapter, the user's language and translators. For example,
 *
 *      initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter, language,
 *               translators: [makeTranslator(widgetTranslations)] })
 *
 *  Call it once at startup, before rendering; call it again to change settings. Installing an
 *  adapter after `reactive()` widgets have rendered replaces their components and resets the state
 *  of their subtrees. Installing translators later re-renders nothing: widgets that have rendered
 *  keep their text until they re-render. Do not destructure a registry (e.g.
 *  `const { TextBox } = e`) before `initUi()` runs, or you will capture the throwing stubs. */
export function initUi(settings: UiSettings): void {
    const heads = [settings.heads ?? []].flat();
    const nextRendersHtml = heads.reduce((value, head) => head.rendersHtml ?? value, rendersHtml);
    if ((settings.globallyReplaceElementCreation ?? isElementCreationReplaced()) && nextRendersHtml)
        throw new Error('globallyReplaceElementCreation is only for heads that do not render HTML');
    if (settings.globallyReplaceElementCreation !== undefined)
        replaceElementCreation(settings.globallyReplaceElementCreation);
    for (const head of heads) {
        Object.assign(e, head.e);
        Object.assign(c, head.c);
        Object.assign(m, head.m);
        Object.assign(s, head.s);
        rendersHtml = head.rendersHtml ?? rendersHtml;
        useHeadClipboard = head.useClipboard ?? useHeadClipboard;
    }
    if (settings.reactivity)
        installReactivityAdapter(settings.reactivity);
    if (settings.language !== undefined)
        setLanguage(settings.language);
    if (settings.translators)
        setTranslators(...settings.translators);
}

/** Puts default widgets, such as the plain widgets that work in every head, in the registries:
 *  each where no head (or earlier default) has put a widget, so that heads given to `initUi`
 *  before or after replace them. A plain widget's module calls it when imported. */
export function setRegistryDefaults(defaults: Head): void {
    for (const [registry, entries] of [[e, defaults.e], [c, defaults.c], [m, defaults.m], [s, defaults.s]] as const) {
        for (const [name, widget] of Object.entries(entries ?? {})) {
            const current = Reflect.get(registry, name);
            if (current === undefined || stubs.has(current))
                Reflect.set(registry, name, widget);
        }
    }
}

/** Makes a widget that loads its component with `load` (e.g. with `import()`, which lets bundlers
 *  put it in a chunk of its own) when it first renders, showing `fallback` until then. */
export function lazyWidget<F extends AnyComponent>(load: () => Promise<F>, fallback?: ReactNode): F {
    // Erase F's props only inside the wrapper; callers retain its generic component signature
    const Lazy = lazy(async () => {
        const component: AnyComponent = await load();
        return { default: component as (props: object) => ReactNode };
    });
    const widget = (props: never) => createElement(Suspense, { fallback }, createElement(Lazy, props));
    return widget as F;
}

/** Whether the installed head renders to the DOM, so that `c.Html` renders its children: true
 *  if the last head given to `initUi` that has `rendersHtml` has it true. Head-neutral code can
 *  call it to skip work that only HTML needs. */
export function isHtmlHead(): boolean {
    return rendersHtml;
}

/** Gets the clipboard of the user's machine, as the head installed by `initUi` reaches it: the
 *  browser's in the HTML heads, the terminal's (OSC 52) in the terminal head, and in the React
 *  Native head, the clipboard module that the app gave it (see `setClipboardModule` there). Without
 *  a head that has one, writing does nothing and reading gets undefined. */
export function useClipboard(): TextClipboard {
    return useHeadClipboard();
}

/** Makes a registry whose entries throw until a head is installed, or for `plainNames`, until
 *  their modules (`@loyc/hydra/react/dateBox` for DateBox) are imported. `plainNames` are not
 *  keys of R unless their modules are in the TypeScript program. */
function makeRegistry<R>(registryName: string, names: ReadonlyArray<keyof R & string>,
                         plainNames: readonly string[] = []): R {
    const entries: Partial<Record<string, () => never>> = {};
    for (const name of [...names, ...plainNames]) {
        const isPlain = plainNames.includes(name);
        const stub = () => {
            throw new Error(`${registryName}.${name} is missing: ` + (isPlain
                ? `import '@loyc/hydra/react/${name[0].toLowerCase() + name.slice(1)}' (or '@loyc/hydra/react/plain')`
                : 'call initUi({ heads }) with a head such as htmlHead'));
        };
        stubs.add(stub);
        entries[name] = stub;
    }
    return entries as R;
}
