import type { StyleProperties, StyleSheet } from '@loyc/hydral/css';
import { blockTagSheet, getButtonColorProperties, headingSheet, spanTagSheet } from '@loyc/hydral/impl';

import { makeLayoutSheet } from './layoutSheet.js';
import { makeOverlaySheet } from './overlaySheet.js';

// The look of the terminal head. Lengths are layout pixels: one cell is 10px wide and 20px tall,
// and the quantizer rounds runs of edges to whole cells (docs/design/tui-head.md, S4), so 10px of
// horizontal padding is one column, and a FlexCol's 8px gap is no row at all, which makes forms one
// row per field with labels on the left. Colors come from the same custom properties as the other
// heads' (--h-text, --h-muted, --h-line, --h-field, --h-accent, --h-accent-text, --h-error,
// --h-warning, --h-label-width), plus --h-bright (bold text and headings), --h-field-focus,
// --h-popup (popups' and dialogs' background) and --h-selection (selected text). Normal text is not
// full brightness, so that bold text and headings stand out. The terminal's own background shows
// behind the page; the head picks the dark or light palette from it. Focus has one look everywhere
// (see `SharedLooks`): a shifted background and underlined text, without dimming it; a Button
// instead has a thin frame, a `tight` outline in eighth blocks around it, dim until it has the focus
// and then brighter than its face.
//
// An editor's root is its Field frame, which counts as both a `Field` and the editor's type. The
// parts of a Field are `line` (the label and the control, side by side when the label is on the
// left), `label`, `control`, `frame`, `adornment` and `message`.

/** The colors of a palette. */
export interface Palette {
    text: string;
    bright: string;
    muted: string;
    line: string;
    field: string;
    fieldFocus: string;
    accent: string;
    accentText: string;
    error: string;
    warning: string;
    popup: string;
    button: string;
    buttonText: string;
    selection: string;
    italic: string;
    code: string;
    codeText: string;
}

export const DarkPalette: Palette = {
    text: '#c3c7cf', bright: '#ffffff', muted: '#8a919e', line: '#5d6573', field: '#232830', fieldFocus: '#2f4160',
    accent: '#4aa3ff', accentText: '#0b1320', error: '#f0706a', warning: '#e5c07b', popup: '#262b35',
    button: '#3a404c', buttonText: '#f2f4f8', selection: '#3d5a80', italic: '#b9c7e0', code: '#2a2e37',
    codeText: '#e5c07b',
};

export const LightPalette: Palette = {
    text: '#3b4049', bright: '#000000', muted: '#6b7280', line: '#9aa3b0', field: '#eef0f4', fieldFocus: '#cfe0f9',
    accent: '#0b63c5', accentText: '#ffffff', error: '#c4221b', warning: '#9a6700', popup: '#ffffff',
    button: '#dde1e8', buttonText: '#1a1d22', selection: '#b5d3ff', italic: '#3d4f74', code: '#eceef2',
    codeText: '#9a3d00',
};

const sheets = new Map<boolean, StyleSheet>();

/** Gets the head's style sheet for a dark or light terminal background. */
export function getDefaultSheet(isDark: boolean): StyleSheet {
    let sheet = sheets.get(isDark);
    if (!sheet)
        sheets.set(isDark, sheet = makeDefaultSheet(isDark ? DarkPalette : LightPalette));
    return sheet;
}

/** Looks that the widgets of several style sheets share. */
export interface SharedLooks {
    /** The focus background (--h-field-focus) with bright, underlined text, for an element without
     *  a background of its own (a check box, a link). */
    focused: StyleProperties;
    /** Gets the look of a focused element whose own background is `background` (a button, a
     *  chosen segment): that background shifted toward --h-bright, and underlined text. Keeps the
     *  text's existing color for contrast with that background. */
    getFocusedOver(background: string): StyleProperties;
    /** A chosen item, and the focused item of a menu or a tab strip: in the accent color. */
    highlight: StyleProperties;
    /** The color of a focused button's frame (a `tight` outline) and of lines that belong to it,
     *  such as the one before a button in a ButtonBar: its face mixed toward --h-bright. */
    buttonFocusRing: string;
}

/** Makes the head's style sheet from a palette. */
export function makeDefaultSheet(palette: Palette): StyleSheet {
    const c = Object.fromEntries(Object.entries(palette).map(([name, value]) =>
        [name, `var(--h-${name.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())}, ${value})`])) as Record<keyof Palette, string>;
    const text = `var(--h-text, ${palette.text})`;
    const underline = { textDecorationLine: 'underline' };
    const looks: SharedLooks = {
        focused: { backgroundColor: c.fieldFocus, color: c.bright, ...underline },
        getFocusedOver: background => ({ backgroundColor: `color-mix(in srgb, ${background}, ${c.bright} 25%)`,
                                         ...underline }),
        highlight: { backgroundColor: c.accent, color: c.accentText },
        buttonFocusRing: `color-mix(in srgb, var(--h-btn-face), ${c.bright} 50%)`,
    };
    return {
        ...spanTagSheet,
        ...headingSheet,
        ...blockTagSheet,
        'Span.b, Span.strong': { color: c.bright },
        'Span.i, Span.em': { color: c.italic },
        'Span.code': { backgroundColor: c.code, color: c.codeText },
        // Headings are bold and bright; h1 to h3 have lines instead of bigger letters. A 28px margin
        // is one blank row after text (1.4 rows), and after a heading's line of 2px or more (30px or
        // more: the line's row and a blank one). Lines under 3px are light (─)
        Heading: { color: c.bright },
        'Heading.h2, Heading.h3, Heading.h4, Heading.h5, Heading.h6': { margin: '28px 0 0' },
        'Heading.h1': { margin: '28px 0', borderTop: `3px double ${c.accent}`, borderBottom: `3px double ${c.accent}` },
        'Heading.h2': { borderBottom: `5px solid ${c.accent}` },
        'Heading.h3': { borderBottom: `2px solid ${c.accent}` },
        'Heading.h5': { color: c.accent },
        'Heading.h6': { color: c.muted },

        'FlexRow, FlexCol': { gap: 8, color: text },
        Div: { display: 'block', color: text },
        Grid: { display: 'grid', color: text },
        FlexRow: { flexDirection: 'row', alignItems: 'center' },

        Field: {
            color: text,
            '& > line': { columnGap: 10 },
            '&:label-left > line': { flexDirection: 'row', alignItems: 'flex-start' },
            '&:label-left > line > label': { width: 'var(--h-label-width, 9em)', flexShrink: 0 },
            '& label': { color: c.muted },
            '& control': { flexDirection: 'row', alignItems: 'flex-start', columnGap: 10 },
            // Beside a label, the control takes the rest of the row. Bases are `auto`, not 0: Yoga
            // lets a flex item shrink below its content (browsers do not), so a basis of 0 would
            // make a field in a FlexRow as narrow as its label
            '&:label-left > line > control': { flex: '1 1 auto' },
            '& frame': { flexDirection: 'row', flex: '1 1 auto' },
            '& adornment': { flexDirection: 'row', color: c.muted },
            '& > message': { color: c.error },
            '&:warning > message': { color: c.warning },
            // A label with a value at the end of its line (see `FieldEditorFrameProps.shownValue`)
            '& labelLine': { flexDirection: 'row', justifyContent: 'space-between', columnGap: 10 },
            '& labelLine > label': { flexShrink: 1 },
            '& labelLine > value': { flexShrink: 0, minWidth: 0 },
            // Labels above: a row for the label, one for the control, and a blank one after
            '&:label-top': { marginBottom: 12 },
            // Labels in the border: the frame is a box whose top border holds the label, and the
            // borders of fields one after another join (the 8px gap lets them share a row)
            '&:label-border frame': { border: `2px solid ${c.line}` },
            '&:label-border label': { position: 'absolute', top: -20, left: 0, marginLeft: 10, color: c.text },
            '&:label-border labelLine': { position: 'absolute', top: -20, left: 0, right: 0, margin: '0 10px' },
            '&:label-border labelLine > label': {
                position: 'relative', top: 0, marginLeft: 0, whiteSpace: 'nowrap', textOverflow: 'ellipsis',
            },
            '&:label-border:focus frame, &:label-border:focus label': { borderColor: c.accent, color: c.bright },
        },

        // Editors whose control is a field of text. While a part of the field (a unit picker, a
        // stepper, a password's Show button) has the focus, the field keeps its unfocused look, so
        // that the part's focus look stands out
        'TextBox, TextArea, NumberBox, Select, ComboBox': {
            '& frame': { backgroundColor: c.field },
            '& input': { flex: '1 1 auto', color: text, padding: '0 10px' },
            '& placeholder': { color: c.muted },
            '& selection': { backgroundColor: c.selection },
            '& unit': { color: c.muted, paddingRight: 10 },
            '&:focus:not(:part-focus) frame': { backgroundColor: c.fieldFocus },
            '&:focus:not(:part-focus) input': { color: c.bright },
            '&:invalid frame': { backgroundColor: `color-mix(in srgb, ${c.field}, ${c.error} 25%)` },
            '&:read-only frame, &:disabled frame': { backgroundColor: 'transparent' },
            '&:read-only input': { paddingLeft: 0 },
            '&:disabled input': { color: c.muted },
        },
        'TextArea input': { height: 60 },

        Button: {
            ...getButtonColorProperties(),
            '--h-btn-default': palette.button, '--h-btn-default-text': palette.buttonText,
            '--h-btn-primary-text': palette.accentText,
            backgroundColor: 'var(--h-btn-face)', color: 'var(--h-btn-text)', fontWeight: 'bold',
            padding: '0 10px', flexDirection: 'row', justifyContent: 'center', alignSelf: 'flex-start',
            // A thin frame (a tight outline) where there is room: in the face's color mixed halfway
            // with what is behind, and when focused, mixed toward --h-bright instead, so that it
            // stands out more than the neighbors' frames where it shares cells with them (S4.2)
            outline: '2.5px tight color-mix(in srgb, var(--h-btn-face), transparent 50%)',
            '&:hover': { backgroundColor: 'color-mix(in srgb, var(--h-btn-face), white 15%)' },
            '&:focus': { ...underline, outlineColor: looks.buttonFocusRing },
            '&:pressed': { backgroundColor: 'var(--h-btn-dark)' },
            '&:disabled': { color: c.muted, fontWeight: 'normal' },
            // A button that does not take the focus is a part of something else that does, such as a
            // day of a calendar or a preset of a color editor, and is framed by that
            '&:unfocusable': { outline: 'none' },
        },

        // A button inside a field, such as the one of a password box that shows and hides its text
        // (see `usePasswordReveal`) or a date box's calendar: text in the accent color, highlighted when
        // focused, since the field around it has the focus background
        'Button.reveal': {
            // (No outline: the rows around it belong to other fields)
            backgroundColor: 'transparent', color: c.accent, fontWeight: 'normal', outline: 'none',
            '&:hover, &:pressed': { backgroundColor: 'transparent', color: c.bright },
            '&:focus': { ...looks.highlight, outline: 'none' },
        },
        // See `getClearing`
        'Button.clear': { padding: 0, '&:disabled': { opacity: 0 } },
        // A row of blocks (the part `fill`) on the field color, as wide as its container
        ProgressBar: {
            width: '100%', flexShrink: 1, height: 20, backgroundColor: c.field, '& fill': { color: c.accent },
        },
        // The alt text of a picture, cut off at the size given to the picture, as a browser does
        Image: { overflow: 'hidden', '& alt': { color: c.muted, whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
        Link: { color: c.accent, textDecorationLine: 'underline', '&:hover': { color: c.bright }, '&:focus': looks.focused },

        // A NumberBox's stepper: ▴ (up) and ▾ (down) on the button color
        StepperButtons: {
            ...getButtonColorProperties(),
            '--h-btn-default': palette.button, '--h-btn-default-text': palette.buttonText,
            flexDirection: 'row', backgroundColor: 'var(--h-btn-face)', color: 'var(--h-btn-text)',
            '&:focus': looks.getFocusedOver('var(--h-btn-face)'),
            '& up:pressed, & down:pressed': { backgroundColor: 'var(--h-btn-dark)' },
            '&:focus up, &:focus down': underline,
            '&:disabled': { color: c.muted },
        },
        // The value after the stepper
        'Stepper frame': { columnGap: 10 },

        // Separate buttons, wherever `render` puts them
        'SegmentedControl:arranged frame, ToggleButtons:arranged frame': {
            flexDirection: 'column', backgroundColor: 'transparent',
        },
        'SegmentedControl:arranged option, ToggleButtons:arranged option': {
            backgroundColor: c.field, alignSelf: 'flex-start',
        },
        // The focusable parts (`input`, `option`) of the choice editors take the focus look; a
        // switch's track and a chosen segment shift their own backgrounds
        'CheckBox, Switch, RadioGroup, SegmentedControl, ToggleButtons, CheckBoxGroup': {
            '& option': { whiteSpace: 'nowrap' },
            '& mark': { color: c.muted },
            '&:checked mark, & option:checked mark': { color: c.bright },
            '& input:focus, & option:focus': looks.focused,
        },
        'CheckBox input, Switch input': { flexDirection: 'row', columnGap: 10 },
        'Switch track': {
            backgroundColor: c.field, color: c.muted, width: 30, flexDirection: 'row',
            transition: 'background-color .2s, color .2s',
        },
        'Switch:checked track': { backgroundColor: c.accent, color: c.accentText, justifyContent: 'flex-end' },
        'Switch input:focus track': { backgroundColor: c.fieldFocus },
        'Switch:checked input:focus track': looks.getFocusedOver(c.accent),
        'RadioGroup frame, CheckBoxGroup frame': { flexDirection: 'column' },
        'RadioGroup option, CheckBoxGroup option': { flexDirection: 'row', columnGap: 10, alignSelf: 'flex-start' },
        'SegmentedControl frame, ToggleButtons frame': { flexDirection: 'row', backgroundColor: c.field },
        'SegmentedControl option, ToggleButtons option': { padding: '0 10px' },
        'SegmentedControl option:checked, ToggleButtons option:checked': looks.highlight,
        'SegmentedControl option:checked:focus, ToggleButtons option:checked:focus': looks.getFocusedOver(c.accent),

        Slider: {
            '& frame': { columnGap: 10 },
            '& input': { flex: '1 1 auto' },
            '& fill': { color: c.accent },
            '& thumb': { color: c.bright },
            '& track': { color: c.line },
            '& input:focus': looks.focused,
            '& input:focus fill, & input:focus thumb, & input:focus track': underline,
            '& value': { flexDirection: 'row', columnGap: 10, minWidth: 40 },
        },
        // A row of colored cells, one of which holds the thumb
        'ColorBar input': { flex: '1 1 auto', flexDirection: 'row', minWidth: 200 },
        // Presets are radio buttons in their colors, side by side: no frames, and focus shifts the color
        'PresetColors Button': { outline: 'none' },
        'PresetColors Button:focus': looks.getFocusedOver('var(--h-btn-face)'),

        InfoTip: { color: c.accent },
        'InfoTip bubble': { backgroundColor: c.popup, color: text, border: `2px solid ${c.line}`, maxWidth: 400,
                           padding: '0 10px' },
        Popup: { backgroundColor: c.popup, color: text, border: `2px solid ${c.line}` },
        ...makeOverlaySheet(c, looks),
        ...makeLayoutSheet(c, looks),
    };
}
