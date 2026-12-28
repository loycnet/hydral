import { getTriangleStyle, type StyleSheet } from '@loyc/hydral/css';
import {
    blockTagSheet, getButtonColorProperties, getRaisedStyle, headingSheet, iconSheet, spanTagSheet,
} from '@loyc/hydral/impl';
import { Platform } from 'react-native';

// The look of the React Native head: the HTML head's colors and plain style, with controls at
// least 44 pixels tall, the smallest comfortable touch target on iOS and Android. Colors come
// from custom properties, so a theme can change them all: --h-text, --h-muted, --h-line,
// --h-field, --h-accent, --h-accent-text, --h-error, --h-warning, --h-background (the color
// behind the widgets), --h-label-width (the width of the label column). Buttons, steppers and
// scroll bar arrows take the colors of a button color set (see `getButtonColorProperties`):
// --h-btn-<set> and --h-btn-<set>-text, where <set> is default, primary, secondary, error,
// warning, info, success or a theme's own.
//
// An editor's root is its Field frame, which counts as both a `Field` and the editor's type (as
// if it had `extends: ['Field']`). The parts of a Field are `line` (the label and the control,
// side by side when the label is on the left), `label`, `control`, `frame`, `adornment` and
// `message`.

const text = 'var(--h-text, #1f2328)';
const muted = 'var(--h-muted, #656d76)';
const line = 'var(--h-line, #afb8c1)';
const field = 'var(--h-field, #ffffff)';
const accent = 'var(--h-accent, #0b63c5)';
const accentText = 'var(--h-accent-text, #ffffff)';
const error = 'var(--h-error, #c4221b)';
const warning = 'var(--h-warning, #9a6700)';
const background = 'var(--h-background, #ffffff)';
/** The minimum width or height of a comfortable touch target, in pixels. */
export const TouchSize = 44;
/** The thickness of HScrollBar and VScrollBar, and the size of their arrows. */
export const ScrollBarThickness = 20;
// With `labelPlacement="border"`, on editors whose control sits in a bordered frame, the frame
// moves up under the label by half the label's height (see Field), and the label's background
// hides the border behind it. Text editors use --h-background for read-only and disabled labels
// to match their transparent frames.
const labelOnBorder = {
    '&:label-border label': { marginLeft: 8, paddingLeft: 3, paddingRight: 3, zIndex: 1, backgroundColor: field },
} as const;

/** Defines the native widgets' colors, parts and touch sizes. Themes override these rules. */
export const defaultSheet: StyleSheet = {
    ...spanTagSheet,
    ...headingSheet,
    ...blockTagSheet,
    ...iconSheet,
    // iOS has no font named `monospace`
    ...Platform.OS === 'ios' ? { 'Span.code': { fontFamily: 'Menlo' } } : {},
    'FlexRow, FlexCol': { gap: 8, color: text, fontSize: 16 },
    Div: { display: 'block', color: text, fontSize: 16 },
    Grid: { display: 'grid', color: text, fontSize: 16 },
    FlexRow: { flexDirection: 'row', alignItems: 'center' },

    Field: {
        color: text, fontSize: 16, rowGap: 2,
        '& > line': { columnGap: 8, rowGap: 2 },
        '&:label-left > line': { flexDirection: 'row', alignItems: 'center' },
        '&:label-left > line > label': { width: 'var(--h-label-width, 7.5em)' },
        '& label': { color: muted },
        '& control': { flexDirection: 'row', alignItems: 'center', columnGap: 4 },
        // Beside a label, the control takes the rest of the row. Bases are `auto`, not 0, which
        // would give a field that shares a FlexRow or another field's frame no width for its content
        '&:label-left > line > control': { flex: '1 1 auto' },
        '& frame': { flexDirection: 'row', alignItems: 'center', flex: '1 1 auto', minHeight: TouchSize },
        '& adornment': { flexDirection: 'row', alignItems: 'center', color: muted, paddingLeft: 6, paddingRight: 6 },
        // With `labelPlacement="border"`, the label is above the frame (see the editors with a
        // bordered frame, below)
        '&:label-border outline': { flex: '1 1 0' },
        '&:label-border label': { alignSelf: 'flex-start', fontSize: '0.88em', color: text },
        '&:label-border frame': { flex: '0 0 auto' },
        // A label with a value at the end of its line (see `FieldEditorFrameProps.shownValue`)
        '& labelLine': { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
        '& labelLine > label': { flexShrink: 1 },
        '&:label-border labelLine > label': { alignSelf: 'center' },
        '& > message': { fontSize: 13, color: error },
        '&:warning > message': { color: warning },
    },

    // Editors whose control sits in a bordered frame
    'TextBox, TextArea, NumberBox, Select': {
        '& frame': { border: `1px solid ${line}`, borderRadius: 6, backgroundColor: field },
        '& unit': { paddingRight: 8, color: muted },
        '&:focus frame': { borderColor: accent },
        '&:invalid frame': { borderColor: error },
        // An editor in another one's frame, such as a unit picker
        '& adornment Field frame': { borderColor: 'transparent' },
        // Yoga gives a box all the room there is, rather than its content's size, if anything in it grows
        '& adornment Field frame, & adornment Field input, & adornment Field value': { flexGrow: 0 },
        '&:read-only frame, &:disabled frame': { backgroundColor: 'transparent' },
        ...labelOnBorder,
        '&:read-only:label-border label, &:disabled:label-border label': { backgroundColor: background },
        // On the web, an <input> without a minimum width does not shrink to fit a narrow field
        '& input': { flex: '1 1 0', minWidth: 1, padding: '8px 10px', color: text, fontSize: 16 },
        '& placeholder': { color: muted },
    },
    NumberBox: {
        '& input': { textAlign: 'right' },
        // The stepper stretches to the frame's height, and follows its rounded corners
        '& frame': { overflow: 'hidden' },
        '& frame StepperButtons': { alignSelf: 'stretch', height: 'auto', borderLeft: `1px solid ${line}` },
    },
    // Square, as tall as a touch target
    StepperButtons: {
        ...getButtonColorProperties(), width: TouchSize, height: TouchSize,
        '& > Svg': { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
        '& face': { color: 'var(--h-btn-face)' },
        '& highlight, & up:pressed shadow, & down:pressed shadow': { color: 'var(--h-btn-light)' },
        '& shadow, & up:pressed highlight, & down:pressed highlight': { color: 'var(--h-btn-dark)' },
        '& glyph': { color: 'var(--h-btn-text)' },
        '& up:pressed glyph, & down:pressed glyph': { color: accent },
        // Not editable: flat, with a faint glyph
        '& up:disabled, & down:disabled': {
            '& face, & highlight, & shadow': { color: 'transparent' }, '& glyph': { color: line },
        },
    },
    Stepper: {
        '& StepperButtons': { border: `1px solid ${line}`, borderRadius: 6, overflow: 'hidden' },
        '& .value': { paddingLeft: 8 },
    },
    Select: {
        '& input': { flex: '1 1 auto', flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
        '& value': { flex: '1 1 auto', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },
        '& arrow': { paddingLeft: 6, color: muted },
        '& .search': { margin: 4 },
    },

    'CheckBox, Switch': {
        '& check': { flexDirection: 'row', alignItems: 'center', columnGap: 10, minHeight: TouchSize },
    },
    // Matches the HTML switch's shape, with its height increased to match the native CheckBox's box
    Switch: {
        '& track': {
            flexDirection: 'row', width: 40, height: 22, padding: 2, borderRadius: 11, backgroundColor: line,
            transition: 'background-color .15s',
        },
        // This grows to push the thumb to the other end, whatever the sizes and the text direction
        '& space': { flexGrow: 0, transition: 'flex-grow .15s' },
        '& thumb': { width: 18, height: 18, borderRadius: 9, backgroundColor: field },
        '&:checked track': { backgroundColor: accent },
        '&:checked space': { flexGrow: 1 },
        '&:disabled track': { opacity: 0.5 },
    },
    CheckBox: {
        '& box': {
            width: 22, height: 22, border: `2px solid ${line}`, borderRadius: 4, alignItems: 'center',
            justifyContent: 'center', transition: 'background-color .15s, border-color .15s',
        },
        '&:checked box': { backgroundColor: accent, borderColor: accent },
        '& mark': { color: accentText, fontSize: 14, fontWeight: 700 },
        '&:disabled box': { opacity: 0.5 },
    },

    Button: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: TouchSize,
        extends: [getRaisedStyle('pressed', [1, 16])], borderRadius: 6, fontSize: 16,
        '&:disabled': { opacity: 0.5 },
    },
    // The button of a password box that shows and hides its text (see `usePasswordReveal`): its
    // face alone, in the adornment's color, on a square touch target
    'Button.reveal': {
        minWidth: TouchSize, padding: 0, borderColor: 'transparent', backgroundColor: 'transparent', color: 'inherit',
        '&:pressed': { padding: 0, borderColor: 'transparent', boxShadow: 'none', opacity: 0.5 },
    },
    // See `getClearing`. The margins let a touch target share a line with a label
    'Button.clear': { margin: '-12px 0', '&:disabled': { opacity: 0 } },

    // A bar as wide as its container, whose part `fill` is as wide as the part of the task done
    ProgressBar: {
        width: '100%', flexShrink: 1, height: 10, overflow: 'hidden', border: `1px solid ${line}`, borderRadius: 5,
        backgroundColor: field,
        '& fill': { height: '100%', backgroundColor: accent },
    },
    Link: { color: accent, textDecorationLine: 'underline', '&:pressed': { opacity: 0.6 } },

    Popup: {
        backgroundColor: field, border: `1px solid ${line}`, borderRadius: 8, padding: 4, color: text, fontSize: 16,
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
    },
    InfoTip: {
        width: 22, height: 22, borderRadius: 11, border: `1px solid ${muted}`, alignItems: 'center',
        justifyContent: 'center', color: muted, fontSize: 13,
        '& bubble': { maxWidth: 280, padding: 8 },
    },

    // ---- Choices and containers ----
    // An option of a RadioGroup, SegmentedControl, CheckBoxGroup or ToggleButtons is a part
    // `option` (in the part `options`) with the states `checked` and `pressed`, and with
    // `first-child`, `last-child` and `only-child`, which the head gives to options and to a
    // ButtonBar's children since React Native does not track them.
    'RadioGroup, CheckBoxGroup': {
        '& options': { flex: '1 1 0', flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
        '& options:arranged': { flexDirection: 'column', flexWrap: 'nowrap' },
        '& option': { flexDirection: 'row', alignItems: 'center', columnGap: 10, minHeight: TouchSize },
    },
    RadioGroup: {
        '& radio': {
            width: 22, height: 22, borderRadius: 11, border: `2px solid ${line}`, alignItems: 'center',
            justifyContent: 'center',
        },
        '& option:checked radio': { borderColor: accent },
        '& dot': { width: 10, height: 10, borderRadius: 5, backgroundColor: accent },
        '&:disabled radio': { opacity: 0.5 },
    },
    // Its boxes look like a CheckBox's
    CheckBoxGroup: { extends: ['CheckBox'], '& option:checked box': { backgroundColor: accent, borderColor: accent } },
    SegmentedControl: {
        // Options that do not fit in a row go to the next one
        '& options': {
            flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, border: `1px solid ${line}`, borderRadius: 6,
            overflow: 'hidden',
        },
        '& option': {
            minHeight: TouchSize, minWidth: TouchSize, flexShrink: 1, alignItems: 'center', justifyContent: 'center',
            padding: '0 8px', backgroundColor: field,
        },
        '& option:not(:first-child)': { borderLeft: `1px solid ${line}` },
        '& option:pressed': { backgroundColor: line },
        '& option:checked': { backgroundColor: accent, color: accentText },
        '&:disabled options': { opacity: 0.5 },
        // Separate buttons, wherever `render` puts them
        '& options:arranged': {
            flex: '1 1 0', flexDirection: 'column', flexWrap: 'nowrap', border: 'none', overflow: 'visible',
        },
        '& options:arranged option': { border: `1px solid ${line}`, borderRadius: 6 },
    },
    ToggleButtons: { extends: ['SegmentedControl'] },

    ButtonBar: {
        flexDirection: 'row',
        '&:vertical': { flexDirection: 'column' },
        // Neighbors overlap by their 1px borders; the pressed one is drawn on top
        '& > Button': { borderRadius: 0 },
        '& > Button:pressed': { zIndex: 1 },
        '& > Button:not(:first-child)': { marginLeft: -1 },
        '&:vertical > Button:not(:first-child)': { marginLeft: 0, marginTop: -1 },
        '& > Button:first-child': { borderRadius: '6px 0 0 6px' },
        '& > Button:last-child': { borderRadius: '0 6px 6px 0' },
        '&:vertical > Button:first-child': { borderRadius: '6px 6px 0 0' },
        '&:vertical > Button:last-child': { borderRadius: '0 0 6px 6px' },
        '& > Button:only-child, &:vertical > Button:only-child': { borderRadius: 6 },
    },
    // The title sits on the top border: its line is 20 pixels tall, and it starts 11 pixels above
    // the padding (half its line plus the border). Its background, --h-background (the color
    // behind the GroupBox), hides the border behind it.
    GroupBox: {
        flexDirection: 'column', rowGap: 8, marginTop: 10, padding: '14px 10px 10px', border: `1px solid ${line}`,
        borderRadius: 6, color: text, fontSize: 16,
        '& > title': {
            position: 'absolute', top: -11, left: 6, padding: '0 4px', lineHeight: '20px', color: muted, fontSize: 14,
            backgroundColor: background,
        },
    },
    Expander: {
        flexDirection: 'column', color: text, fontSize: 16,
        '& > header': { flexDirection: 'row', alignItems: 'center', columnGap: 4, minHeight: TouchSize },
        '& > header:pressed': { opacity: 0.6 },
        '& > header > icon': { width: 20, alignItems: 'center', color: muted, fontSize: 22 },
        '&:open > header > icon': { transform: 'rotate(90deg)' },
        '& > content': { flexDirection: 'column', rowGap: 8, paddingLeft: 24, paddingBottom: 4 },
    },
    Separator: { flex: '0 0 1px', alignSelf: 'stretch', minWidth: 1, minHeight: 1, backgroundColor: line },
    // Menus, modals and tabs
    Menu: {
        minWidth: 180,
        '& item': {
            flexDirection: 'row', alignItems: 'center', columnGap: 10, minHeight: TouchSize, padding: '0 12px',
            borderRadius: 4,
        },
        '& item:focus, & item:expanded': { backgroundColor: 'rgba(11, 99, 197, 0.12)' },
        '& item:pressed': { backgroundColor: line },
        '& item:disabled': { opacity: 0.5 },
        '& check, & icon': { width: 18, alignItems: 'center', textAlign: 'center' },
        '& text': { flex: '1 1 auto' },
        '& shortcut': { paddingLeft: 16, color: muted },
        '& arrow': { color: muted, fontSize: 20 },
        '& separator': { height: 1, margin: '4px 6px', backgroundColor: line },
    },
    MenuButton: { '& arrow': { marginLeft: 6, fontSize: 12 } },

    // The backdrop fills the screen and centers the dialog, the root
    Modal: {
        width: '100%', maxWidth: 560, maxHeight: '100%', borderRadius: 8, backgroundColor: field, color: text,
        fontSize: 16, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
        '& backdrop': {
            flex: '1 1 0', alignItems: 'center', justifyContent: 'center', padding: 16,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
        },
        '& title': { padding: '16px 16px 0', fontSize: 18, fontWeight: 600 },
        '& content': { padding: '12px 16px' },
        '& buttons': {
            flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, padding: '4px 16px 16px',
        },
    },

    Tabs: { '&:vertical': { flexDirection: 'row' } },
    TabStrip: {
        flexDirection: 'row', borderBottom: `1px solid ${line}`,
        '&:vertical': { flexDirection: 'column', borderBottomWidth: 0, borderRight: `1px solid ${line}` },
        '& > adornment': { flexDirection: 'row', alignItems: 'center', columnGap: 8, padding: '0 8px' },
        '& > adornment:end': { flex: '1 0 auto', justifyContent: 'flex-end' },
        '&:vertical > adornment': { flexDirection: 'column', alignItems: 'stretch', rowGap: 8, padding: '8px 16px' },
        '& tab': {
            flexDirection: 'row', alignItems: 'center', columnGap: 6, minHeight: TouchSize, padding: '0 16px',
            borderBottom: '2px solid transparent', color: muted,
        },
        '&:vertical tab': { borderBottomWidth: 0, borderRight: '2px solid transparent' },
        '& tab:selected': { color: accent, borderBottomColor: accent, borderRightColor: accent },
        '& tab:pressed, & tab:focus': { backgroundColor: 'rgba(11, 99, 197, 0.12)' },
        // A touch target as tall as the tab, reaching close to its end
        '& close': {
            width: TouchSize, alignSelf: 'stretch', marginRight: -12, alignItems: 'center', justifyContent: 'center',
            fontSize: 20,
        },
        '& close:pressed': { backgroundColor: line },
    },
    TabPanels: { flex: '1 1 auto', '& panel': { flex: '1 1 auto', padding: 8 } },
    // ---- Lists, combo boxes and drop-downs ----

    ListBox: {
        '&:label-left > line': { alignItems: 'flex-start' },
        '& control, & frame': { alignItems: 'stretch' },
        '& frame': { border: `1px solid ${line}`, borderRadius: 6, backgroundColor: field },
        '&:invalid frame': { borderColor: error },
        ...labelOnBorder,
        '& list': { flex: '1 1 0', maxHeight: '16em' },
        '& option': { padding: '10px 12px', minHeight: TouchSize, justifyContent: 'center' },
        '& option:selected': { backgroundColor: accent, color: accentText },
        '&:read-only option:selected, &:disabled option:selected': { backgroundColor: line, color: text },
        '& option:pressed': { backgroundColor: line },
        '& placeholder': { padding: '10px 12px', color: muted },
    },
    ComboBox: {
        extends: ['TextBox'],
        '& arrow': {
            width: TouchSize, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', color: muted,
        },
        '& arrow:pressed': { backgroundColor: line },
        '& arrow:disabled': { color: line },
    },
    // The Popup of a Select. Its ListBox shrinks to fit the popup's `maxHeight`,
    // scrolling its rows.
    DropDown: {
        '& > ListBox, & > ListBox line, & > ListBox control': { flexShrink: 1 },
        '& > ListBox frame': { border: 'none', minHeight: 0 },
        '& > ListBox list': { maxHeight: 'none' },
        '& none, & unlisted': { fontStyle: 'italic' },
        '& empty': { padding: '10px 12px', color: muted },
    },
    // Layout widgets and the Slider. They look thin, but take touches across at least 24 pixels
    // (separators) or 44 (the others).
    Slider: {
        '& input': { flex: '1 1 0', alignSelf: 'stretch', justifyContent: 'center', margin: '0 12px' },
        '& track': { height: 4, borderRadius: 2, backgroundColor: line, overflow: 'hidden' },
        '& fill': { height: '100%', backgroundColor: accent },
        '& thumb': {
            position: 'absolute', top: '50%', marginTop: -12, width: 24, height: 24, borderRadius: 12,
            backgroundColor: accent, border: `2px solid ${field}`, boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
        },
        '& thumb:dragging': { transform: 'scale(1.2)' },
        '&:read-only input, &:disabled input': { opacity: 0.5 },
        '& value': {
            flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minWidth: 48, color: muted,
        },
        '&:label-border value': { fontSize: '0.88em' },
    },
    // SplitPane's separator: a strip 24 pixels thick that overlaps the panes' edges, so that it is
    // easy to grab but takes 1px of space, with a thin line in the middle. These rules do not name
    // the SplitPane, which may omit its container (`noContainer`).
    'Draggable.separator': {
        flex: '0 0 auto', alignSelf: 'stretch', zIndex: 3, alignItems: 'center', justifyContent: 'center',
        '&:horizontal': { width: 24, marginLeft: -11.5, marginRight: -11.5 },
        '&:vertical': { height: 24, marginTop: -11.5, marginBottom: -11.5 },
        '& > line': { backgroundColor: line },
        '&:horizontal > line': { width: 1, alignSelf: 'center', flex: '1 1 0' },
        '&:vertical > line': { height: 1, alignSelf: 'stretch' },
        '&:dragging > line': { backgroundColor: accent },
        '&:horizontal:dragging > line': { width: 3 },
        '&:vertical:dragging > line': { height: 3 },
    },
    SplitPane: {
        flex: '1 1 0', overflow: 'hidden',
        '&:horizontal': { flexDirection: 'row' },
        '&:vertical': { flexDirection: 'column' },
        '& > pane': { alignSelf: 'stretch', overflow: 'hidden' },
        '&:overlapping > pane': { backgroundColor: field },
        '&:overlapping > pane:not(:covered)': { boxShadow: '0 0 12px rgba(0, 0, 0, 0.2)' },
    },
    Scroller: {
        overflow: 'hidden',
        '&:fill': { flex: '1 1 0' },
        '&:fit': { flex: '0 1 auto' },
        '& > viewport': { flex: '1 1 auto' },
        // Scroller limits an adornment's size to the room left along its edge, once measured
        '& > adornment': { position: 'absolute', zIndex: 1, maxWidth: '100%', maxHeight: '100%' },
    },
    // Their lengths are inline styles, from computeScrollBarLength plus the arrows, and they
    // shrink to fit, which shrinks the track. The arrows respond to touches as squares as thick
    // as the bar (and more), but draw only their glyphs.
    'HScrollBar, VScrollBar': {
        flexShrink: 1,
        '& > track': { flex: '1 1 0', backgroundColor: field, border: `1px solid ${line}`, borderRadius: 4 },
        '& > track > .thumb': { position: 'absolute', backgroundColor: line, borderRadius: 3 },
        '& > track > .thumb:dragging': { backgroundColor: muted },
        '&:disabled > track > .thumb': { display: 'none' },
        '& > start-arrow, & > end-arrow': {
            extends: [getRaisedStyle('pressed', [1, 1])], width: ScrollBarThickness, height: ScrollBarThickness,
            alignItems: 'center',
            justifyContent: 'center',
        },
        '&:disabled > start-arrow, &:disabled > end-arrow': { opacity: 0.4 },
    },
    HScrollBar: {
        flexDirection: 'row', height: ScrollBarThickness, '& > track > .thumb': { top: 1, bottom: 1 },
        '& > start-arrow': { borderRadius: '4px 0 0 4px' }, '& > end-arrow': { borderRadius: '0 4px 4px 0' },
        '& > start-arrow > glyph': getTriangleStyle('left', muted),
        '& > end-arrow > glyph': getTriangleStyle('right', muted),
    },
    VScrollBar: {
        width: ScrollBarThickness, '& > track > .thumb': { left: 1, right: 1 },
        '& > start-arrow': { borderRadius: '4px 4px 0 0' }, '& > end-arrow': { borderRadius: '0 0 4px 4px' },
        '& > start-arrow > glyph': getTriangleStyle('up', muted),
        '& > end-arrow > glyph': getTriangleStyle('down', muted),
    },
};
