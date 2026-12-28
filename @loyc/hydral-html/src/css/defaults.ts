import { getTriangleStyle, type StyleSheet } from '@loyc/hydral/css';
import {
    blockTagSheet, getButtonColorProperties, getRaisedStyle, headingSheet, iconSheet, spanTagSheet,
} from '@loyc/hydral/impl';

// The look of the HTML head: plain and compact, with labels on the left, thin borders, little
// rounding and little animation. Colors come from CSS variables, so a theme can change them all:
// --h-text, --h-muted, --h-line, --h-field, --h-accent, --h-accent-text, --h-error, --h-warning,
// --h-background (the color behind the widgets), --h-label-width (the width of the label column).
// Buttons, steppers and scroll bar arrows take the colors of a button color set (see
// `getButtonColorProperties`): --h-btn-<set> and --h-btn-<set>-text, where <set> is default,
// primary, secondary, error, warning, info, success or a theme's own.

/** A chunk that hides Edge's own button for revealing passwords, which would bypass `alwaysHide` and
 *  duplicate Hydral's. It is CSS because the style language has no pseudo-elements. */
export const noRevealButton = '.h-TextBox input::-ms-reveal,.h-MuiTextBox input::-ms-reveal{display:none}';

/** A chunk that hides the thumb of a Slider whose value is undefined, and grays its track. Each
 *  browser has its own pseudo-element, and ignores a rule whose list of selectors has another's. */
export const blankSlider = '.h-Slider input[data-state=blank]{filter:grayscale(1) opacity(.6)}'
    + ['-webkit-slider-thumb', '-moz-range-thumb'].map(thumb =>
        `.h-Slider input[data-state=blank]::${thumb}{visibility:hidden}`).join('');

const text = 'var(--h-text, #1f2328)';
const muted = 'var(--h-muted, #656d76)';
const line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)';
const accent = 'var(--h-accent, #0b63c5)';
const accentText = 'var(--h-accent-text, #ffffff)';
const error = 'var(--h-error, #c4221b)';
const background = 'var(--h-background, #ffffff)';
const warning = 'var(--h-warning, #9a6700)';
const focusRing = { '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 1 } };
const box = { display: 'flex', minWidth: 0, minHeight: 0, position: 'relative', boxSizing: 'border-box' } as const;
const barThickness = 20; // of HScrollBar and VScrollBar
// With `labelPlacement="border"`, editors whose control sits in a bordered frame draw the top of
// the frame's border through the label's middle: the label spans the first two rows of the
// control's grid and the frame the last two, so the first row is half as tall as the label,
// whatever the label holds. The label is indented past the frame's rounded corner, and its opaque
// background starts 2px above its middle to hide both the border and the focus ring. Text editors
// use --h-background for read-only and disabled labels to match their transparent frames.
const labelOnBorder = {
    '&:label-border > control > label': {
        gridRow: '1 / 3', margin: '0 0 0 6px', padding: '0 3px', zIndex: 1,
        background: `linear-gradient(transparent calc(50% - 2px), ${field} 0)`,
    },
} as const;

// A column as wide as the control, for what the `render` of a choice editor returns
const arrangedOptions = { flex: '1 1 auto', display: 'flex', flexDirection: 'column', flexWrap: 'nowrap', minWidth: 0 } as const;

/** The head's style sheet, in chunks. `npm run css` compiles each into a constant of css.ts, such as
 *  `buttonCss`, that the widgets which need it install (see `installCss`), so that an app bundles
 *  only the CSS of its widgets, and not this file; a test fails until css.ts is up to date. Where
 *  two rules are equally specific, the one in the later chunk wins, in whatever order widgets first
 *  render. `headExtends` applies to it too. */
export const defaultSheets = {
    span: {
        ...spanTagSheet,
    },
    heading: {
        ...headingSheet,
    },
    div: {
        ...blockTagSheet,
        Div: { display: 'block', boxSizing: 'border-box' },
    },
    svg: {
        ...iconSheet,
        // Centered on the text beside it
        'Svg.icon': { ...iconSheet['Svg.icon'], verticalAlign: '-0.3em' },
        // The drawings of the plain ColorWheel and ColorBar, which touches drag rather than scroll
        'ColorWheel Svg, ColorBar Svg': { touchAction: 'none' },
    },
    flex: {
        'FlexRow, FlexCol': { extends: [box], gap: 8 },
        FlexRow: { flexDirection: 'row', alignItems: 'center' },
        FlexCol: { flexDirection: 'column' },
    },
    grid: {
        // A grid without columns reads the count of columns that Grid infers from its GridRows
        Grid: { display: 'grid', gridTemplateColumns: 'var(--h-grid-columns)', boxSizing: 'border-box' },
        GridRow: { display: 'grid', gridColumn: '1 / -1', gridTemplateColumns: 'subgrid' },
    },
    field: {
        Field: {
            display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center', columnGap: 8, rowGap: 2,
            minWidth: 0, color: text,
            '&:label-left': { gridTemplateColumns: 'var(--h-label-width, 9em) minmax(0, 1fr)' },
            '&:label-left > control, &:label-left > message': { gridColumn: 2 },
            // The second column is for a value beside the label (see `FieldEditorFrameProps.shownValue`)
            '&:label-top': { gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 0 },
            '&:label-top > value': { paddingLeft: 8 },
            '&:label-top > control, &:label-top > message': { gridColumn: '1 / -1' },
            '& > label': { color: muted },
            '&:label-none > label': {
                position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)',
                whiteSpace: 'nowrap',
            },
            '& > control': { display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 },
            '& > control > frame': { display: 'flex', alignItems: 'center', flex: '1 1 auto', minWidth: 0,
                                     position: 'relative' },
            // The label (and maybe a value) is above the frame, and the InfoTip beside the frame, in a
            // grid of three rows (see labelOnBorder)
            '&:label-border > control': {
                display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gridTemplateRows: 'auto auto auto',
                rowGap: 0,
            },
            '&:label-border > control > label': {
                gridColumn: 1, gridRow: 1, alignSelf: 'start', justifySelf: 'start', fontSize: '0.88em',
            },
            '&:label-border > control > value': { gridColumn: 2, gridRow: 1, fontSize: '0.88em' },
            '&:label-border > control > label, &:label-border > control > value': { marginBottom: 3 },
            '&:label-border > control > frame': { gridColumn: '1 / 3', gridRow: '2 / 4' },
            '&:label-border > control > InfoTip': { gridColumn: 3, gridRow: '2 / 4' },
            '& > message': { fontSize: '0.85em', color: error },
            '&:warning > message': { color: warning },
            '& adornment': { display: 'flex', alignItems: 'center', color: muted, padding: '0 4px' },
        },
    },
    framedEditor: {
        // Editors whose control sits in a bordered frame
        'TextBox, TextArea, NumberBox, Select': {
            ...labelOnBorder,
            '& unit': { paddingRight: 6, color: muted },
            '& > control > frame': { border: `1px solid ${line}`, borderRadius: 3, backgroundColor: field },
            '&:focus > control > frame': { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` },
            '&:invalid > control > frame': { borderColor: error },
            // An editor in another one's frame, such as a unit picker
            '& adornment Field > control > frame': { borderColor: 'transparent' },
            '&:read-only > control > frame, &:disabled > control > frame': { backgroundColor: 'transparent' },
            '&:read-only:label-border > control > label, &:disabled:label-border > control > label': {
                background: `linear-gradient(transparent calc(50% - 2px), ${background} 0)`,
            },
            '& input': {
                flex: '1 1 auto', minWidth: 0, padding: '4px 6px', border: 'none', outline: 'none',
                background: 'transparent', font: 'inherit', color: 'inherit',
            },
            // Room for the lower half of the label, and as much below the text. Transparent borders add
            // it without overriding each input's own padding, and keep it clickable, unlike margins.
            '&:label-border > control > frame > input': {
                borderTop: '3px solid transparent', borderBottom: '3px solid transparent',
            },
        },
    },
    textArea: {
        TextArea: { '&:label-left': { alignItems: 'start' }, '& input': { resize: 'vertical' } },
    },
    numberBox: {
        NumberBox: {
            '& input': { textAlign: 'right' },
            // The stepper stretches to the frame's height, and follows its rounded corners
            '& > control > frame': { overflow: 'hidden' },
            '& > control > frame > StepperButtons': {
                alignSelf: 'stretch', height: 'auto', borderLeft: `1px solid ${line}`,
            },
        },
    },
    stepper: {
        // Square, as tall as a text box (`aspectRatio` would not turn a stretched height into a width)
        StepperButtons: {
            extends: [focusRing], display: 'block', position: 'relative', flex: 'none', width: '2em', height: '2em',
            cursor: 'pointer',
            ...getButtonColorProperties(),
            '&:disabled': { cursor: 'default' },
            '& > Svg': { position: 'absolute', inset: 0 },
            '& face': { color: 'var(--h-btn-face)' },
            '& highlight, & up:pressed shadow, & down:pressed shadow': { color: 'var(--h-btn-light)' },
            '& shadow, & up:pressed highlight, & down:pressed highlight': { color: 'var(--h-btn-dark)' },
            '& glyph': { color: 'var(--h-btn-text)' },
            '& up:hover glyph, & down:hover glyph': { color: accent },
            // Not editable: flat, with a faint glyph
            '& up:disabled, & down:disabled': {
                '& face, & highlight, & shadow': { color: 'transparent' }, '& glyph': { color: line },
            },
        },
        Stepper: {
            '& StepperButtons': { border: `1px solid ${line}`, borderRadius: 3, overflow: 'hidden' },
            '& .value': { paddingLeft: 4 },
        },
    },
    select: {
        Select: { '& input': { padding: '3px 2px', appearance: 'auto' } },
    },
    check: {
        'CheckBox, Switch, RadioGroup': {
            '& check, & option': { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' },
            '& input': { accentColor: accent, margin: 0 },
        },
        RadioGroup: {
            '& options': { display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
            '& options:arranged': arrangedOptions,
        },
    },
    switch: {
        Switch: {
            '& input': {
                extends: [focusRing], width: 30, height: 16, padding: 2, border: 'none', borderRadius: 8,
                backgroundColor: line, display: 'inline-flex', cursor: 'pointer',
            },
            // This grows to push the thumb to the other end, whatever the sizes and the text direction
            '& space': { flexGrow: 0 },
            '& input, & space': { transition: 'background-color .15s, flex-grow .15s' },
            '& thumb': { width: 12, height: 12, borderRadius: 6, backgroundColor: field },
            '&:checked input': { backgroundColor: accent },
            '&:checked space': { flexGrow: 1 },
        },
    },
    segmented: {
        SegmentedControl: {
            '& options': { display: 'inline-flex', border: `1px solid ${line}`, borderRadius: 3, overflow: 'hidden' },
            '& option': {
                extends: [focusRing], padding: '4px 12px', border: 'none', background: field, color: text,
                font: 'inherit', cursor: 'pointer',
            },
            '& option:not(:first-child)': { borderLeft: `1px solid ${line}` },
            '& option:checked': { backgroundColor: accent, color: accentText },
            // Separate buttons, wherever `render` puts them
            '& options:arranged': { ...arrangedOptions, border: 'none', overflow: 'visible' },
            '& options:arranged option': { border: `1px solid ${line}`, borderRadius: 3 },
        },
    },
    slider: {
        Slider: {
            '& input': { flex: '1 1 auto', minWidth: 0, accentColor: accent },
            '& value': {
                display: 'inline-flex', justifyContent: 'flex-end', alignItems: 'center', columnGap: 2,
                flexShrink: 0, minWidth: '3em', color: muted, fontVariantNumeric: 'tabular-nums',
            },
        },
    },
    button: {
        Button: {
            extends: [focusRing, getRaisedStyle('active', [4, 14])], borderRadius: 3, font: 'inherit',
            cursor: 'pointer',
            '&:hover': { backgroundColor: 'color-mix(in srgb, var(--h-btn-face), white 20%)' },
            '&:disabled': { opacity: 0.5, cursor: 'default' },
        },
        // A button in a field, such as the one of a password box that shows and hides its text (see
        // `usePasswordReveal`): its face alone, in the color around it
        'Button.reveal': {
            display: 'inline-flex', padding: 2, border: 'none', boxShadow: 'none', background: 'transparent',
            color: 'inherit',
            '&:hover, &:active': { padding: 2, boxShadow: 'none', background: 'transparent', color: text },
        },
        // See `getClearing`
        'Button.clear': { lineHeight: 1, '&:disabled': { visibility: 'hidden' } },
    },
    progressBar: {
        // A bar as wide as its container, whose part `fill` is as wide as the part of the task done
        ProgressBar: {
            display: 'block', boxSizing: 'border-box', width: '100%', minWidth: 0, height: 10, overflow: 'hidden',
            border: `1px solid ${line}`, borderRadius: 5, backgroundColor: field,
            '& > fill': { height: '100%', backgroundColor: accent },
        },
    },
    image: {
        Image: { maxWidth: '100%' },
    },
    link: {
        Link: {
            extends: [focusRing], color: accent, textDecorationLine: 'underline', cursor: 'pointer', borderRadius: 2,
            '&:hover': { textDecorationThickness: 2 },
        },
    },
    infoTip: {
        InfoTip: {
            display: 'inline-flex', color: muted,
            '& icon': { display: 'inline-flex', cursor: 'help', borderRadius: 8, extends: [focusRing] },
            '& bubble': {
                position: 'fixed', inset: 'auto', margin: 0, border: 'none', zIndex: 1000, maxWidth: 320,
                padding: '6px 8px', borderRadius: 4,
                backgroundColor: '#24292f', color: '#ffffff', fontSize: '0.85em', lineHeight: 1.4,
                boxShadow: '0 2px 8px rgb(0 0 0 / 0.25)',
            },
        },
    },
    popup: {
        // `inset` and `margin` undo the browser's centering of popovers; placePopover sets `left`
        // and `top`
        Popup: {
            position: 'fixed', inset: 'auto', margin: 0, zIndex: 1000, padding: 4, overflow: 'auto',
            border: `1px solid ${line}`, borderRadius: 4, backgroundColor: field, color: text,
            boxShadow: '0 4px 12px rgb(0 0 0 / 0.15)',
        },
    },
    menu: {
        Menu: {
            display: 'flex', flexDirection: 'column', minWidth: 160,
            '& item': {
                display: 'flex', alignItems: 'center', gap: 8, padding: '3px 10px', borderRadius: 2,
                whiteSpace: 'nowrap', cursor: 'default', outline: 'none',
            },
            '& item:focus, & item:expanded': { backgroundColor: accent, color: accentText },
            '& item:disabled': { opacity: 0.5 },
            '& check, & icon': { display: 'inline-flex', justifyContent: 'center', width: '1em' },
            '& text': { flex: '1 1 auto' },
            '& shortcut': { paddingLeft: 16, color: muted },
            '& item:focus shortcut, & item:expanded shortcut': { color: 'inherit' },
            '& separator': { height: 1, margin: '4px 6px', backgroundColor: line },
        },
        MenuButton: { '& arrow': { marginLeft: 6, fontSize: '0.8em' } },
        ContextMenu: { display: 'contents' },
    },
    modal: {
        // Its parts have the padding, so that a click on the dialog itself is on its backdrop
        Modal: {
            minWidth: 280, maxWidth: 'min(640px, 100vw)', padding: 0, border: `1px solid ${line}`, borderRadius: 4,
            backgroundColor: field, color: text, boxShadow: '0 8px 24px rgb(0 0 0 / 0.25)',
            '& title': { padding: '12px 16px 0', fontSize: '1.1em', fontWeight: 600 },
            '& content': { padding: '10px 16px' },
            '& buttons': { display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '4px 16px 12px' },
        },
    },
    tabs: {
        Tabs: { extends: [box], flexDirection: 'column', '&:vertical': { flexDirection: 'row' } },
    },
    tabStrip: {
        TabStrip: {
            display: 'flex', borderBottom: `1px solid ${line}`,
            '&:vertical, &:vertical > tabs': { flexDirection: 'column' },
            '&:vertical': { borderBottom: 'none', borderRight: `1px solid ${line}` },
            '& > tabs': { display: 'flex' },
            '& > adornment': { display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' },
            '& > adornment:end': { flex: '1 1 auto', justifyContent: 'flex-end' },
            '&:vertical > adornment': { flexDirection: 'column', alignItems: 'stretch', padding: '8px 12px' },
            '& tab': {
                extends: [focusRing], display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px',
                marginBottom: -1, border: 'none', borderBottom: '2px solid transparent', background: 'transparent',
                color: muted, font: 'inherit', cursor: 'pointer',
            },
            '&:vertical tab': {
                marginBottom: 0, marginRight: -1, borderBottom: 'none', borderRight: '2px solid transparent',
            },
            '& tab:hover': { color: text },
            '& tab:selected': { color: accent, borderBottomColor: accent, borderRightColor: accent },
            '& close': { padding: '0 3px', borderRadius: 3, lineHeight: 1 },
            '& close:hover': { backgroundColor: line, color: text },
        },
    },
    tabPanels: {
        TabPanels: {
            flex: '1 1 auto', minWidth: 0, minHeight: 0, overflow: 'auto',
            '& panel': { extends: [focusRing], padding: 8 },
        },
    },
    buttonBar: {
        ButtonBar: {
            display: 'inline-flex',
            '&:vertical': { flexDirection: 'column' },
            // Neighbors overlap by their 1px borders; the hovered or focused one is drawn on top
            '& > Button': { position: 'relative', borderRadius: 0 },
            '& > Button:hover, & > Button:focus-visible': { zIndex: 1 },
            '& > Button:not(:first-child)': { marginLeft: -1 },
            '&:vertical > Button:not(:first-child)': { marginLeft: 0, marginTop: -1 },
            '& > Button:first-child': { borderRadius: '3px 0 0 3px' },
            '& > Button:last-child': { borderRadius: '0 3px 3px 0' },
            '&:vertical > Button:first-child': { borderRadius: '3px 3px 0 0' },
            '&:vertical > Button:last-child': { borderRadius: '0 0 3px 3px' },
            '& > Button:only-child': { borderRadius: 3 },
        },
    },
    draggable: {
        Draggable: { extends: [box], flexDirection: 'column', touchAction: 'none', userSelect: 'none' },
    },
    splitPane: {
        // SplitPane's separator: a thin line in a wider strip that overlaps the panes' edges, so that
        // it is easy to grab but takes 1px of space. Its rules do not mention the SplitPane, which
        // may omit its container (`noContainer`).
        'Draggable.h-separator': {
            flex: '0 0 auto', alignSelf: 'stretch', zIndex: 3, outline: 'none',
            backgroundImage: `linear-gradient(${line}, ${line})`,
            backgroundRepeat: 'no-repeat', backgroundPosition: 'center',
            '&:hover, &:focus-visible, &:dragging': { backgroundImage: `linear-gradient(${accent}, ${accent})` },
            '&:horizontal': { width: 7, margin: '0 -3px', cursor: 'col-resize', backgroundSize: '1px 100%' },
            '&:vertical': { height: 7, margin: '-3px 0', cursor: 'row-resize', backgroundSize: '100% 1px' },
            '&:horizontal:hover, &:horizontal:focus-visible, &:horizontal:dragging': { backgroundSize: '3px 100%' },
            '&:vertical:hover, &:vertical:focus-visible, &:vertical:dragging': { backgroundSize: '100% 3px' },
        },
        SplitPane: {
            extends: [box], flex: '1 1 0', overflow: 'hidden',
            '&:horizontal': { flexDirection: 'row' },
            '&:vertical': { flexDirection: 'column' },
            '&:overlapping > pane': { backgroundColor: field },
            '&:overlapping > pane:not(:covered)': { boxShadow: '0 0 12px rgb(0 0 0 / 0.2)' },
        },
        // These panes also appear without a SplitPane container when `noContainer` is true.
        'split-pane': { extends: [box], flexDirection: 'column', alignSelf: 'stretch', overflow: 'hidden' },
    },
    scroller: {
        Scroller: {
            extends: [box], flexDirection: 'column', overflow: 'hidden',
            '&:fill': { flex: '1 1 0' },
            '&:fit': { flex: '0 1 auto' },
            // The viewport is the browser's scroll container, so it takes the Scroller's scrollPadding
            '& > viewport': {
                extends: [box], flexDirection: 'column', flex: '1 1 auto', overflow: 'auto',
                overscrollBehavior: 'contain', scrollbarGutter: 'stable', scrollPadding: 'inherit',
            },
            '&:hidden-scrollbars > viewport': { scrollbarWidth: 'none' },
            '&:vertical > viewport': { overflowX: 'hidden' },
            '&:horizontal > viewport': { overflowY: 'hidden' },
            // `fit-content` lets text wrap, yet grows to fit content that cannot wrap, so that the
            // padding (the adornments' scroll room) follows the content on every side
            '& > viewport > content': {
                extends: [box], flexDirection: 'column', flex: '1 0 auto', width: 'fit-content', minWidth: '100%',
            },
            '&:vertical > viewport > content': { width: '100%' },
            '&:horizontal > viewport > content': { flex: '1 1 auto', minHeight: 0 },
            // An adornment shrinks to fit the room left along its edge (its inline maxWidth and
            // maxHeight): a VScrollBar as a flex item, an HScrollBar through its maxWidth
            '& > adornment': { extends: [box], flexDirection: 'column', position: 'absolute', zIndex: 1 },
        },
    },
    scrollBar: {
        // The track is as long as the CSS variable, which comes from computeScrollBarLength unless a
        // theme overrides it, and shrinks when the bar does. The arrows hit-test as squares as thick
        // as the bar, but draw only their glyphs.
        'HScrollBar, VScrollBar': {
            extends: [box], maxWidth: '100%',
            '& > track': {
                extends: [box], flex: '1 1 0', backgroundColor: field, border: `1px solid ${line}`, borderRadius: 3,
            },
            '& > track > thumb': { position: 'absolute', backgroundColor: line, borderRadius: 2 },
            '& > track > thumb:hover, & > track > thumb:dragging': { backgroundColor: muted },
            '&:disabled > track > thumb': { visibility: 'hidden' },
            '& > start-arrow, & > end-arrow': {
                extends: [box, getRaisedStyle('active', [1, 1])], flex: 'none', width: barThickness, height: barThickness,
                alignItems: 'center', justifyContent: 'center', color: muted,
            },
            '& > start-arrow:hover, & > end-arrow:hover': { color: text },
            '&:disabled > start-arrow, &:disabled > end-arrow': { opacity: 0.4 },
        },
        HScrollBar: {
            flexDirection: 'row', width: `calc(var(--h-scrollbar-length) + ${2 * barThickness}px)`,
            height: barThickness,
            '& > track > thumb': { top: 1, bottom: 1 },
            '& > start-arrow': { borderRadius: '3px 0 0 3px' }, '& > end-arrow': { borderRadius: '0 3px 3px 0' },
            '& > start-arrow > glyph': getTriangleStyle('left', 'currentColor'),
            '& > end-arrow > glyph': getTriangleStyle('right', 'currentColor'),
        },
        VScrollBar: {
            flexDirection: 'column', width: barThickness,
            height: `calc(var(--h-scrollbar-length) + ${2 * barThickness}px)`,
            '& > track > thumb': { left: 1, right: 1 },
            '& > start-arrow': { borderRadius: '3px 3px 0 0' }, '& > end-arrow': { borderRadius: '0 0 3px 3px' },
            '& > start-arrow > glyph': getTriangleStyle('up', 'currentColor'),
            '& > end-arrow > glyph': getTriangleStyle('down', 'currentColor'),
        },
    },
    groupBox: {
        GroupBox: {
            extends: [box], flexDirection: 'column', gap: 8, margin: 0, padding: '4px 10px 10px',
            border: `1px solid ${line}`, borderRadius: 3, color: text,
            '& > title': { padding: '0 4px', color: muted },
        },
    },
    expander: {
        Expander: {
            extends: [box], flexDirection: 'column', color: text,
            '& > header': {
                extends: [focusRing], display: 'flex', alignItems: 'center', gap: 4, padding: '2px 0', border: 'none',
                background: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer',
                flexShrink: 0,
            },
            '& > header > icon': { display: 'inline-flex', color: muted },
            '&:open > header > icon': { transform: 'rotate(90deg)' },
            '& > content': {
                extends: [box], flexDirection: 'column', flex: '1 1 auto', gap: 8, padding: '4px 0 0 20px',
            },
        },
    },
    separator: {
        Separator: { flex: '0 0 1px', alignSelf: 'stretch', minWidth: 1, minHeight: 1, backgroundColor: line },
    },
    listBox: {
        ListBox: {
            ...labelOnBorder,
            '&:label-left': { alignItems: 'start' },
            '& > control > frame': {
                alignItems: 'stretch', border: `1px solid ${line}`, borderRadius: 3, backgroundColor: field,
            },
            // Keeps the label from covering the first option's text
            '&:label-border > control > frame': { paddingTop: 3, paddingBottom: 3 },
            '&:focus > control > frame': { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` },
            '&:invalid > control > frame': { borderColor: error },
            '& list': {
                flex: '1 1 auto', minWidth: 0, maxHeight: '16em', overflowY: 'auto', overflowAnchor: 'none',
                outline: 'none',
            },
            '& option': { padding: '2px 8px', cursor: 'default', userSelect: 'none' },
            '& option:hover': { backgroundColor: 'rgb(0 0 0 / 0.06)' },
            '& option:selected': { backgroundColor: accent, color: accentText },
            '&:focus option:cursor': { outline: '1px dotted currentColor', outlineOffset: -2 },
            '&:read-only option:selected, &:disabled option:selected': { backgroundColor: line, color: text },
            '& placeholder': { padding: '2px 8px', color: muted },
        },
    },
    comboBox: {
        ComboBox: {
            '& arrow': {
                alignSelf: 'stretch', padding: '0 6px', border: 'none', background: 'transparent', color: muted,
                font: 'inherit', fontSize: '0.8em', cursor: 'pointer',
            },
        },
    },
    selectPicker: {
        // The button of a DropDownSelect
        'Select picker': {
            display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px', appearance: 'none', textAlign: 'left',
            cursor: 'pointer', minHeight: '1.9em',
        },
        'Select picker text': { flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
        'Select picker arrow': { color: muted, fontSize: '0.8em' },
    },
    dropDown: {
        // The Popup of a DropDownSelect or a ComboBox. Its ListBox shrinks to fit the popup's
        // `maxHeight`, scrolling its rows.
        DropDown: {
            display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden',
            '& > *': { flexShrink: 0 },
            '& > ListBox': {
                display: 'flex', flexDirection: 'column', alignItems: 'stretch', flex: '0 1 auto', minHeight: 0,
            },
            '& > ListBox > control': { flex: '0 1 auto', minHeight: 0, alignItems: 'stretch' },
            '& > ListBox > control > frame': { minHeight: 0, border: 'none', boxShadow: 'none' },
            '& > ListBox list': { maxHeight: 'none' },
            '& none, & unlisted': { fontStyle: 'italic' },
            '& empty': { padding: '2px 8px', color: muted },
        },
    },
} satisfies Record<string, StyleSheet>;
